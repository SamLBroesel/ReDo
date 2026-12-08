import type { AppData, IsoDate } from '../domain/types';
import { createBackup, parseBackup } from '../storage/backup';
import { mergeData, sameData } from './merge';

/**
 * Abgleich mit einer einzigen Datei im Cloud-Speicher (Dropbox-App-Ordner).
 *
 * Die Datei hat das Format der Datensicherung und zusätzlich `changedAt`. Geschrieben
 * wird nur bedingt (erwartete Revision); ändert ein anderes Gerät die Datei
 * zwischendurch, wird neu gelesen und erneut zusammengeführt.
 */

export interface RemoteFile {
  text: string;
  rev: string;
}

export type SyncErrorKind =
  'conflict' | 'auth' | 'network' | 'rate-limit' | 'server' | 'invalid-remote' | 'other';

export class SyncError extends Error {
  constructor(
    readonly kind: SyncErrorKind,
    message: string,
    readonly retryAfterSeconds: number | null = null,
  ) {
    super(message);
    this.name = 'SyncError';
  }
}

/** Zugriff auf die Abgleichsdatei. */
export interface SyncProvider {
  /** Liest die Datei; `null`, wenn sie nicht existiert. */
  read(): Promise<RemoteFile | null>;
  /**
   * Schreibt die Datei nur, wenn sie noch die Revision `expectedRev` hat
   * (`null` = darf noch nicht existieren). Sonst `SyncError('conflict')`.
   */
  write(text: string, expectedRev: string | null): Promise<string>;
}

/** Zuletzt gemeinsam abgeglichener Stand dieses Geräts. */
export interface SyncBase {
  data: AppData;
  rev: string;
}

export interface SyncDeps {
  provider: SyncProvider;
  /** Aktueller lokaler Stand. */
  getLocal(): AppData;
  /** Zeitpunkt der letzten lokalen Änderung (ISO), leer = unbekannt/alt. */
  getLocalChangedAt(): string;
  /**
   * Ändert den lokalen Stand in der Schreibwarteschlange der App. `update` bekommt
   * den dann aktuellen Stand; das Ergebnis wird gespeichert und zurückgegeben.
   */
  updateLocal(update: (current: AppData) => AppData): Promise<AppData>;
  loadBase(): Promise<SyncBase | undefined>;
  saveBase(base: SyncBase | undefined): Promise<void>;
  now(): string;
  today(): IsoDate;
}

export interface RemoteSummary {
  changedAt: string;
  tasks: number;
  completions: number;
}

export type SyncOutcome =
  | { kind: 'up-to-date' }
  | { kind: 'uploaded' }
  | { kind: 'downloaded' }
  | { kind: 'merged' }
  /** Erste Verbindung: Gerät und Dropbox haben unterschiedliche Daten – Nutzer entscheidet. */
  | { kind: 'needs-choice'; remote: RemoteSummary; local: { tasks: number; completions: number } };

export type FirstLinkChoice = 'use-remote' | 'use-local';

const MAX_ATTEMPTS = 3;

interface ParsedRemote {
  data: AppData;
  changedAt: string;
  rev: string;
}

export function serializeRemote(data: AppData, changedAt: string, now: string): string {
  return JSON.stringify({ ...createBackup(data, now), changedAt });
}

export function parseRemote(file: RemoteFile): ParsedRemote {
  const parsed = parseBackup(file.text);
  if (!parsed.ok) {
    throw new SyncError(
      'invalid-remote',
      `Die Datei in der Dropbox ist ungültig: ${parsed.errors.slice(0, 3).join(' ')}`,
    );
  }
  let changedAt = parsed.summary.exportedAt;
  try {
    const raw = JSON.parse(file.text) as { changedAt?: unknown };
    if (typeof raw.changedAt === 'string' && !Number.isNaN(Date.parse(raw.changedAt))) {
      changedAt = raw.changedAt;
    }
  } catch {
    // bereits durch parseBackup geprüft
  }
  return { data: parsed.data, changedAt, rev: file.rev };
}

/** Kein eigener Bestand: keine Aufgaben, Pakete, Bereiche, Erledigungen und kein Budget. */
export function isEmptyData(data: AppData): boolean {
  return (
    data.tasks.length === 0 &&
    data.packages.length === 0 &&
    data.areas.length === 0 &&
    data.completions.length === 0 &&
    data.budget.weekly.every((minutes) => minutes === 0) &&
    Object.keys(data.budget.exceptions).length === 0
  );
}

export class SyncEngine {
  constructor(private readonly deps: SyncDeps) {}

  /** Ein vollständiger Abgleich. */
  async sync(): Promise<SyncOutcome> {
    for (let attempt = 1; ; attempt++) {
      try {
        return await this.attempt();
      } catch (error) {
        if (error instanceof SyncError && error.kind === 'conflict' && attempt < MAX_ATTEMPTS) {
          continue;
        }
        throw error;
      }
    }
  }

  /** Entscheidung bei der ersten Verbindung, wenn beide Seiten Daten haben. */
  async resolveFirstLink(choice: FirstLinkChoice): Promise<SyncOutcome> {
    const { provider } = this.deps;
    const file = await provider.read();
    const remote = file ? parseRemote(file) : null;
    if (choice === 'use-remote') {
      if (!remote) return this.sync();
      await this.deps.updateLocal(() => remote.data);
      await this.deps.saveBase({ data: remote.data, rev: remote.rev });
      return { kind: 'downloaded' };
    }
    const local = this.deps.getLocal();
    await this.upload(local, remote?.rev ?? null);
    return { kind: 'uploaded' };
  }

  /** Verbindung zur Datei lösen (z. B. beim Abmelden); lokale Daten bleiben. */
  unlink(): Promise<void> {
    return this.deps.saveBase(undefined);
  }

  private async upload(
    data: AppData,
    expectedRev: string | null,
    changedAt: string = this.deps.getLocalChangedAt(),
  ): Promise<void> {
    const text = serializeRemote(data, changedAt || this.deps.now(), this.deps.now());
    const rev = await this.deps.provider.write(text, expectedRev);
    await this.deps.saveBase({ data, rev });
  }

  private async attempt(): Promise<SyncOutcome> {
    const { provider } = this.deps;
    const file = await provider.read();
    const remote = file ? parseRemote(file) : null;
    const base = await this.deps.loadBase();

    if (!base) return this.firstLink(remote);

    if (!remote) {
      // Datei fehlt (z. B. in der Dropbox gelöscht): eigenen Stand neu hochladen.
      await this.upload(this.deps.getLocal(), null);
      return { kind: 'uploaded' };
    }

    if (remote.rev === base.rev) {
      const local = this.deps.getLocal();
      if (sameData(local, base.data)) return { kind: 'up-to-date' };
      await this.upload(local, remote.rev);
      return { kind: 'uploaded' };
    }

    // Die Dropbox hat sich geändert: zusammenführen (in der Schreibwarteschlange der App).
    const localChangedAt = this.deps.getLocalChangedAt();
    let localChanged = false;
    const merged = await this.deps.updateLocal((current) => {
      localChanged = !sameData(current, base.data);
      if (!localChanged) return remote.data;
      return mergeData({
        base: base.data,
        local: { data: current, changedAt: localChangedAt },
        remote: { data: remote.data, changedAt: remote.changedAt },
        today: this.deps.today(),
        now: this.deps.now(),
      });
    });
    if (sameData(merged, remote.data)) {
      await this.deps.saveBase({ data: merged, rev: remote.rev });
      return { kind: 'downloaded' };
    }
    const changedAt = localChangedAt > remote.changedAt ? localChangedAt : remote.changedAt;
    await this.upload(merged, remote.rev, changedAt);
    return { kind: 'merged' };
  }

  private async firstLink(remote: ParsedRemote | null): Promise<SyncOutcome> {
    const local = this.deps.getLocal();
    if (!remote) {
      await this.upload(local, null);
      return { kind: 'uploaded' };
    }
    if (sameData(local, remote.data)) {
      await this.deps.saveBase({ data: remote.data, rev: remote.rev });
      return { kind: 'up-to-date' };
    }
    if (isEmptyData(local)) {
      let replaced = true;
      const result = await this.deps.updateLocal((current) => {
        // Inzwischen lokal etwas angelegt? Dann nicht stillschweigend überschreiben.
        replaced = isEmptyData(current);
        return replaced ? remote.data : current;
      });
      if (!replaced) return this.firstLink(remote);
      await this.deps.saveBase({ data: result, rev: remote.rev });
      return { kind: 'downloaded' };
    }
    if (isEmptyData(remote.data)) {
      await this.upload(local, remote.rev);
      return { kind: 'uploaded' };
    }
    return {
      kind: 'needs-choice',
      remote: {
        changedAt: remote.changedAt,
        tasks: remote.data.tasks.length,
        completions: remote.data.completions.filter((completion) => !completion.skipped).length,
      },
      local: {
        tasks: local.tasks.length,
        completions: local.completions.filter((completion) => !completion.skipped).length,
      },
    };
  }
}
