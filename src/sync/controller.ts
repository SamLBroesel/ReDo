import {
  SyncError,
  type FirstLinkChoice,
  type SyncEngine,
  type SyncErrorKind,
  type SyncOutcome,
} from './engine';

/**
 * Steuert, wann abgeglichen wird: beim Start, wenn die App sichtbar wird oder
 * wieder online ist, einige Sekunden nach jeder Änderung und auf Knopfdruck.
 * Läuft bereits ein Abgleich, wird danach höchstens einmal nachgeholt.
 */

export type SyncStatus =
  /** Kein Dropbox-App-Key im Build. */
  'unavailable' | 'disconnected' | 'idle' | 'syncing' | 'needs-choice' | 'error';

export type ChoiceInfo = Extract<SyncOutcome, { kind: 'needs-choice' }>;

export interface SyncControllerState {
  status: SyncStatus;
  /** Zeitpunkt des letzten erfolgreichen Abgleichs (ISO). */
  lastSyncAt: string | null;
  lastOutcome: SyncOutcome['kind'] | null;
  error: { kind: SyncErrorKind; message: string } | null;
  choice: ChoiceInfo | null;
}

/** Sperre, damit nur ein Fenster gleichzeitig abgleicht. */
export interface SyncLock {
  run<T>(task: () => Promise<T>): Promise<T | typeof busy>;
}

export const busy = Symbol('busy');

export function memoryLock(): SyncLock {
  let held = false;
  return {
    async run(task) {
      if (held) return busy;
      held = true;
      try {
        return await task();
      } finally {
        held = false;
      }
    },
  };
}

export function browserLock(name = 'redo-sync'): SyncLock {
  const locks = typeof navigator !== 'undefined' ? navigator.locks : undefined;
  if (!locks) return memoryLock();
  return {
    run(task) {
      return locks.request(name, { ifAvailable: true }, (lock) => (lock ? task() : busy));
    },
  };
}

export interface ControllerOptions {
  available: boolean;
  lock?: SyncLock;
  /** Verzögerung nach einer lokalen Änderung. */
  debounceMs?: number;
  now?: () => string;
  setTimer?: (callback: () => void, ms: number) => unknown;
  clearTimer?: (handle: unknown) => void;
  /** Gespeicherter Zeitpunkt des letzten Abgleichs. */
  lastSyncAt?: string | null;
  onSynced?: (at: string) => void;
}

const BACKOFF_START_MS = 30_000;
const BACKOFF_MAX_MS = 15 * 60_000;

export class SyncController {
  private state: SyncControllerState;
  private engine: SyncEngine | null = null;
  private readonly listeners = new Set<() => void>();
  private running: Promise<void> | null = null;
  private rerun = false;
  private debounce: unknown = null;
  private retry: unknown = null;
  private backoffMs = BACKOFF_START_MS;
  private readonly lock: SyncLock;
  private readonly debounceMs: number;
  private readonly now: () => string;
  private readonly setTimer: (callback: () => void, ms: number) => unknown;
  private readonly clearTimer: (handle: unknown) => void;

  constructor(private readonly options: ControllerOptions) {
    this.lock = options.lock ?? memoryLock();
    this.debounceMs = options.debounceMs ?? 4000;
    this.now = options.now ?? (() => new Date().toISOString());
    this.setTimer = options.setTimer ?? ((callback, ms) => setTimeout(callback, ms));
    this.clearTimer =
      options.clearTimer ?? ((handle) => clearTimeout(handle as ReturnType<typeof setTimeout>));
    this.state = {
      status: options.available ? 'disconnected' : 'unavailable',
      lastSyncAt: options.lastSyncAt ?? null,
      lastOutcome: null,
      error: null,
      choice: null,
    };
  }

  subscribe = (listener: () => void): (() => void) => {
    this.listeners.add(listener);
    return () => {
      this.listeners.delete(listener);
    };
  };

  getState = (): SyncControllerState => this.state;

  private setState(patch: Partial<SyncControllerState>): void {
    this.state = { ...this.state, ...patch };
    this.listeners.forEach((listener) => listener());
  }

  /** Verbindung hergestellt (`engine`) oder getrennt (`null`). */
  setEngine(engine: SyncEngine | null): void {
    this.engine = engine;
    this.cancelTimers();
    if (!this.options.available) return;
    if (!engine) {
      this.setState({ status: 'disconnected', error: null, choice: null });
      return;
    }
    this.setState({ status: 'idle', error: null, choice: null });
    void this.syncNow();
  }

  /** Nach einer lokalen Änderung: Abgleich kurz verzögert, damit Serien gebündelt werden. */
  noteLocalChange(): void {
    if (!this.engine || this.state.status === 'needs-choice') return;
    if (this.debounce !== null) this.clearTimer(this.debounce);
    this.debounce = this.setTimer(() => {
      this.debounce = null;
      void this.syncNow();
    }, this.debounceMs);
  }

  /** Sofort abgleichen (Start, sichtbar, online, Knopf). */
  syncNow(): Promise<void> {
    if (!this.engine || this.state.status === 'needs-choice') return Promise.resolve();
    if (this.running) {
      this.rerun = true;
      return this.running;
    }
    this.running = this.loop().finally(() => {
      this.running = null;
    });
    return this.running;
  }

  /** Entscheidung bei der ersten Verbindung. */
  async resolveChoice(choice: FirstLinkChoice): Promise<void> {
    const engine = this.engine;
    if (!engine || this.state.status !== 'needs-choice') return;
    this.setState({ status: 'syncing', choice: null });
    await this.execute(() => engine.resolveFirstLink(choice));
    if (this.getState().status === 'idle') void this.syncNow();
  }

  /** Entscheidung abbrechen: kein Abgleich, bis erneut angestoßen. */
  cancelChoice(): void {
    if (this.state.status !== 'needs-choice') return;
    this.setState({ status: 'idle', choice: null });
  }

  /** Startet die automatischen Auslöser im Browserfenster. */
  attach(target: Window): () => void {
    const onVisible = () => {
      if (target.document.visibilityState === 'visible') void this.syncNow();
    };
    const onOnline = () => void this.syncNow();
    target.document.addEventListener('visibilitychange', onVisible);
    target.addEventListener('online', onOnline);
    return () => {
      target.document.removeEventListener('visibilitychange', onVisible);
      target.removeEventListener('online', onOnline);
    };
  }

  private async loop(): Promise<void> {
    do {
      this.rerun = false;
      const engine = this.engine;
      if (!engine) return;
      this.setState({ status: 'syncing' });
      await this.execute(() => engine.sync());
    } while (this.rerun && this.state.status === 'idle');
  }

  private async execute(task: () => Promise<SyncOutcome>): Promise<void> {
    try {
      const outcome = await this.lock.run(task);
      if (outcome === busy) {
        // Ein anderes Fenster gleicht gerade ab; später erneut versuchen.
        this.setState({ status: 'idle' });
        this.scheduleRetry(5000);
        return;
      }
      if (outcome.kind === 'needs-choice') {
        this.setState({ status: 'needs-choice', choice: outcome, error: null });
        return;
      }
      const at = this.now();
      this.backoffMs = BACKOFF_START_MS;
      this.setState({ status: 'idle', lastSyncAt: at, lastOutcome: outcome.kind, error: null });
      this.options.onSynced?.(at);
    } catch (error) {
      const syncError =
        error instanceof SyncError
          ? error
          : new SyncError('other', error instanceof Error ? error.message : 'Unbekannter Fehler.');
      if (!(error instanceof SyncError)) console.error('ReDo: Abgleich fehlgeschlagen', error);
      this.setState({
        status: 'error',
        error: { kind: syncError.kind, message: syncError.message },
      });
      if (syncError.kind === 'rate-limit' || syncError.kind === 'server') {
        const wait = syncError.retryAfterSeconds
          ? syncError.retryAfterSeconds * 1000
          : this.backoffMs;
        this.backoffMs = Math.min(this.backoffMs * 2, BACKOFF_MAX_MS);
        this.scheduleRetry(wait);
      } else if (syncError.kind === 'conflict') {
        this.scheduleRetry(5000);
      }
      // Netzwerk: nächster Versuch bei „online“, Sichtbarkeit, Änderung oder Knopf.
      // Anmeldung/ungültige Datei: erst nach Eingriff des Nutzers.
    }
  }

  private scheduleRetry(ms: number): void {
    if (this.retry !== null) this.clearTimer(this.retry);
    this.retry = this.setTimer(() => {
      this.retry = null;
      void this.syncNow();
    }, ms);
  }

  private cancelTimers(): void {
    if (this.debounce !== null) this.clearTimer(this.debounce);
    if (this.retry !== null) this.clearTimer(this.retry);
    this.debounce = null;
    this.retry = null;
  }
}
