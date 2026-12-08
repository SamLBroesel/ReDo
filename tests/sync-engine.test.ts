import { describe, expect, it, vi } from 'vitest';
import { completeTask, createTask, type TaskInput } from '../src/domain/operations';
import { createEmptyData, type AppData } from '../src/domain/types';
import { SyncController, memoryLock } from '../src/sync/controller';
import { toSyncError } from '../src/sync/dropboxProvider';
import { DropboxError } from '../src/dropbox/api';
import {
  SyncEngine,
  SyncError,
  parseRemote,
  serializeRemote,
  type RemoteFile,
  type SyncBase,
  type SyncProvider,
} from '../src/sync/engine';
import { sameData } from '../src/sync/merge';
import { TUESDAY, makeData, makeTask, testContext } from './helpers';

/** Simulierte Dropbox-Datei mit Revisionen und bedingtem Schreiben. */
class FakeProvider implements SyncProvider {
  file: RemoteFile | null = null;
  private counter = 0;
  writes = 0;
  /** Vor dem nächsten Schreiben ausführen (z. B. Änderung eines anderen Geräts). */
  beforeWrite: (() => void) | null = null;

  async read(): Promise<RemoteFile | null> {
    return this.file ? { ...this.file } : null;
  }

  async write(text: string, expectedRev: string | null): Promise<string> {
    const hook = this.beforeWrite;
    this.beforeWrite = null;
    hook?.();
    const current = this.file?.rev ?? null;
    if (current !== expectedRev) throw new SyncError('conflict', 'veraltet');
    this.writes += 1;
    this.file = { text, rev: `rev-${++this.counter}` };
    return this.file.rev;
  }

  data(): AppData | null {
    return this.file ? parseRemote(this.file).data : null;
  }
}

/** Ein simuliertes Gerät mit eigenem Bestand und Abgleichsstand. */
class Device {
  data: AppData;
  changedAt = '';
  base: SyncBase | undefined;
  readonly engine: SyncEngine;
  private clock: number;

  constructor(
    readonly provider: FakeProvider,
    data: AppData = createEmptyData(),
    start = Date.UTC(2026, 11, 8, 8),
  ) {
    this.data = data;
    this.clock = start;
    this.engine = new SyncEngine({
      provider,
      getLocal: () => this.data,
      getLocalChangedAt: () => this.changedAt,
      updateLocal: async (update) => {
        this.data = update(this.data);
        return this.data;
      },
      loadBase: async () => this.base,
      saveBase: async (base) => {
        this.base = base;
      },
      now: () => this.tick(),
      today: () => TUESDAY,
    });
  }

  tick(): string {
    this.clock += 1000;
    return new Date(this.clock).toISOString();
  }

  change(update: (data: AppData) => AppData): void {
    this.data = update(this.data);
    this.changedAt = this.tick();
  }
}

const input = (name: string): TaskInput => ({
  name,
  areaId: null,
  durationMinutes: 15,
  importance: 'normal',
  recurrence: { kind: 'interval', every: 7, unit: 'day' },
  dueDate: TUESDAY,
  packageId: null,
  stacking: false,
  stackMax: null,
  countsTowardBudget: true,
});

describe('Abgleich: erste Verbindung', () => {
  it('lädt hoch, wenn die Dropbox noch leer ist', async () => {
    const provider = new FakeProvider();
    const device = new Device(provider, makeData({ tasks: [makeTask({ id: 'a' })] }));
    expect(await device.engine.sync()).toEqual({ kind: 'uploaded' });
    expect(provider.data()!.tasks.map((t) => t.id)).toEqual(['a']);
    expect(device.base?.rev).toBe(provider.file!.rev);
  });

  it('übernimmt die Dropbox, wenn das Gerät leer ist', async () => {
    const provider = new FakeProvider();
    await new Device(provider, makeData({ tasks: [makeTask({ id: 'a' })] })).engine.sync();
    const fresh = new Device(provider);
    expect(await fresh.engine.sync()).toEqual({ kind: 'downloaded' });
    expect(fresh.data.tasks.map((t) => t.id)).toEqual(['a']);
  });

  it('fragt nach, wenn beide Seiten unterschiedliche Daten haben – nichts wird geändert', async () => {
    const provider = new FakeProvider();
    await new Device(provider, makeData({ tasks: [makeTask({ id: 'a' })] })).engine.sync();
    const other = new Device(provider, makeData({ tasks: [makeTask({ id: 'b' })] }));
    const before = provider.file!.rev;
    const outcome = await other.engine.sync();
    expect(outcome.kind).toBe('needs-choice');
    expect(provider.file!.rev).toBe(before);
    expect(other.data.tasks.map((t) => t.id)).toEqual(['b']);
    expect(other.base).toBeUndefined();
  });

  it('„Daten aus der Dropbox übernehmen“ ersetzt das Gerät', async () => {
    const provider = new FakeProvider();
    await new Device(provider, makeData({ tasks: [makeTask({ id: 'a' })] })).engine.sync();
    const other = new Device(provider, makeData({ tasks: [makeTask({ id: 'b' })] }));
    await other.engine.sync();
    expect(await other.engine.resolveFirstLink('use-remote')).toEqual({ kind: 'downloaded' });
    expect(other.data.tasks.map((t) => t.id)).toEqual(['a']);
    expect(await other.engine.sync()).toEqual({ kind: 'up-to-date' });
  });

  it('„Dieses Gerät hochladen“ ersetzt die Dropbox', async () => {
    const provider = new FakeProvider();
    await new Device(provider, makeData({ tasks: [makeTask({ id: 'a' })] })).engine.sync();
    const other = new Device(provider, makeData({ tasks: [makeTask({ id: 'b' })] }));
    await other.engine.sync();
    expect(await other.engine.resolveFirstLink('use-local')).toEqual({ kind: 'uploaded' });
    expect(provider.data()!.tasks.map((t) => t.id)).toEqual(['b']);
  });

  it('gleiche Daten auf beiden Seiten verbinden ohne Rückfrage', async () => {
    const provider = new FakeProvider();
    const data = makeData({ tasks: [makeTask({ id: 'a' })] });
    await new Device(provider, data).engine.sync();
    expect(await new Device(provider, structuredClone(data)).engine.sync()).toEqual({
      kind: 'up-to-date',
    });
  });
});

describe('Abgleich: laufender Betrieb', () => {
  async function linkedPair() {
    const provider = new FakeProvider();
    const a = new Device(provider, makeData({ tasks: [makeTask({ id: 'w' })] }));
    await a.engine.sync();
    const b = new Device(provider, undefined, Date.UTC(2026, 11, 8, 9));
    await b.engine.sync();
    return { provider, a, b };
  }

  it('ohne Änderungen wird nichts geschrieben (mehrfacher Abgleich)', async () => {
    const { provider, a } = await linkedPair();
    const writes = provider.writes;
    expect(await a.engine.sync()).toEqual({ kind: 'up-to-date' });
    expect(await a.engine.sync()).toEqual({ kind: 'up-to-date' });
    expect(provider.writes).toBe(writes);
  });

  it('überträgt eine Änderung auf das andere Gerät', async () => {
    const { a, b } = await linkedPair();
    a.change((data) => createTask(data, input('Neu'), testContext('a')).data);
    expect(await a.engine.sync()).toEqual({ kind: 'uploaded' });
    expect(await b.engine.sync()).toEqual({ kind: 'downloaded' });
    expect(b.data.tasks.map((t) => t.name)).toContain('Neu');
  });

  it('führt gleichzeitige Offline-Änderungen beider Geräte zusammen', async () => {
    const { provider, a, b } = await linkedPair();
    a.change((data) => completeTask(data, 'w', TUESDAY, testContext('a')).data);
    b.change((data) => createTask(data, input('Von B'), testContext('b')).data);
    await a.engine.sync();
    expect(await b.engine.sync()).toEqual({ kind: 'merged' });
    expect(await a.engine.sync()).toEqual({ kind: 'downloaded' });
    expect(sameData(a.data, b.data)).toBe(true);
    expect(sameData(a.data, provider.data()!)).toBe(true);
    expect(a.data.completions).toHaveLength(1);
    expect(a.data.tasks.map((t) => t.name)).toContain('Von B');
  });

  it('liest bei einem Schreibkonflikt neu und führt erneut zusammen', async () => {
    const { provider, a, b } = await linkedPair();
    a.change((data) => createTask(data, input('Von A'), testContext('a')).data);
    b.change((data) => createTask(data, input('Von B'), testContext('b')).data);
    // Während A schreibt, kommt B dazwischen.
    provider.beforeWrite = () => {
      void b.engine.sync();
    };
    await Promise.resolve();
    await a.engine.sync();
    await b.engine.sync();
    await a.engine.sync();
    const names = provider.data()!.tasks.map((t) => t.name);
    expect(names).toEqual(expect.arrayContaining(['Von A', 'Von B']));
    expect(sameData(a.data, b.data)).toBe(true);
  });

  it('lädt neu hoch, wenn die Datei in der Dropbox gelöscht wurde', async () => {
    const { provider, a } = await linkedPair();
    provider.file = null;
    expect(await a.engine.sync()).toEqual({ kind: 'uploaded' });
    expect(provider.data()!.tasks).toHaveLength(1);
  });

  it('eine ungültige Datei verändert den lokalen Bestand nicht', async () => {
    const { provider, a } = await linkedPair();
    const before = structuredClone(a.data);
    provider.file = { text: '{"kaputt":', rev: 'x' };
    await expect(a.engine.sync()).rejects.toMatchObject({ kind: 'invalid-remote' });
    expect(a.data).toEqual(before);
  });

  it('eine Datei aus einer neueren ReDo-Version wird abgelehnt', async () => {
    const { provider, a } = await linkedPair();
    const text = serializeRemote(a.data, a.tick(), a.tick()).replace(
      /"formatVersion":\d+/,
      '"formatVersion":999',
    );
    provider.file = { text, rev: 'neu' };
    await expect(a.engine.sync()).rejects.toMatchObject({ kind: 'invalid-remote' });
  });

  it('gibt nach wiederholten Konflikten auf', async () => {
    const provider = new FakeProvider();
    const a = new Device(provider, makeData({ tasks: [makeTask({ id: 'a' })] }));
    provider.write = vi.fn(async () => {
      throw new SyncError('conflict', 'veraltet');
    });
    await expect(a.engine.sync()).rejects.toMatchObject({ kind: 'conflict' });
    expect(provider.write).toHaveBeenCalledTimes(3);
  });
});

describe('Abgleich: Fehlerzuordnung der Dropbox', () => {
  it.each([
    [new DropboxError('conflict', 409, 'path/conflict/'), 'conflict'],
    [new DropboxError('auth', 401, 'expired'), 'auth'],
    [new DropboxError('rate-limit', 429, 'too_many', 30), 'rate-limit'],
    [new DropboxError('server', 503, 'down'), 'server'],
    [new DropboxError('network', 0, 'offline'), 'network'],
  ])('%s → %s', (error, kind) => {
    expect(toSyncError(error).kind).toBe(kind);
  });
});

describe('Abgleich: Steuerung', () => {
  function setup(sync: () => Promise<unknown>) {
    const timers: { callback: () => void; ms: number }[] = [];
    const controller = new SyncController({
      available: true,
      lock: memoryLock(),
      setTimer: (callback, ms) => {
        timers.push({ callback, ms });
        return timers.length - 1;
      },
      clearTimer: (handle) => {
        const timer = timers[handle as number];
        if (timer) timer.callback = () => undefined;
      },
      now: () => '2026-12-08T12:00:00.000Z',
    });
    const engine = {
      sync: vi.fn(sync),
      resolveFirstLink: vi.fn(async () => ({ kind: 'uploaded' })),
    };
    return { controller, engine, timers };
  }

  it('gleicht beim Verbinden ab und merkt den Zeitpunkt', async () => {
    const { controller, engine } = setup(async () => ({ kind: 'uploaded' }));
    controller.setEngine(engine as never);
    await controller.syncNow();
    expect(engine.sync).toHaveBeenCalled();
    expect(controller.getState()).toMatchObject({
      status: 'idle',
      lastSyncAt: '2026-12-08T12:00:00.000Z',
    });
  });

  it('bündelt lokale Änderungen mit Verzögerung', async () => {
    const { controller, engine, timers } = setup(async () => ({ kind: 'uploaded' }));
    controller.setEngine(engine as never);
    await controller.syncNow();
    engine.sync.mockClear();
    controller.noteLocalChange();
    controller.noteLocalChange();
    expect(engine.sync).not.toHaveBeenCalled();
    timers.forEach((timer) => timer.callback());
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(engine.sync).toHaveBeenCalledTimes(1);
  });

  it('zeigt die Auswahl bei der ersten Verbindung und setzt nach der Entscheidung fort', async () => {
    const { controller, engine } = setup(async () => ({
      kind: 'needs-choice',
      remote: { changedAt: '', tasks: 1, completions: 0 },
      local: { tasks: 2, completions: 0 },
    }));
    controller.setEngine(engine as never);
    await controller.syncNow();
    expect(controller.getState().status).toBe('needs-choice');
    engine.sync.mockImplementation(async () => ({ kind: 'up-to-date' }));
    await controller.resolveChoice('use-local');
    expect(engine.resolveFirstLink).toHaveBeenCalledWith('use-local');
    expect(controller.getState().status).not.toBe('needs-choice');
  });

  it('wartet bei Überlastung mit wachsendem Abstand', async () => {
    const { controller, engine, timers } = setup(async () => {
      throw new SyncError('server', 'down');
    });
    controller.setEngine(engine as never);
    await controller.syncNow();
    expect(controller.getState()).toMatchObject({ status: 'error', error: { kind: 'server' } });
    const first = timers.at(-1)!.ms;
    timers.at(-1)!.callback();
    await controller.syncNow();
    expect(timers.at(-1)!.ms).toBeGreaterThan(first);
  });

  it('ohne App-Key ist der Abgleich nicht verfügbar', () => {
    const controller = new SyncController({ available: false });
    expect(controller.getState().status).toBe('unavailable');
  });
});
