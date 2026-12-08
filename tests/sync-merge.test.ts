import { describe, expect, it } from 'vitest';
import { completeTask, createPackage, skipTask } from '../src/domain/operations';
import type { AppData, Completion } from '../src/domain/types';
import { createBackup, parseBackup, serializeBackup } from '../src/storage/backup';
import { mergeData, sameData } from '../src/sync/merge';
import { TUESDAY, WEDNESDAY, makeData, makeTask, testContext } from './helpers';

const T0 = '2026-12-08T08:00:00.000Z';
const T1 = '2026-12-08T09:00:00.000Z';
const T2 = '2026-12-08T10:00:00.000Z';

function merge(base: AppData, local: AppData, remote: AppData, localAt = T1, remoteAt = T2) {
  return mergeData({
    base,
    local: { data: local, changedAt: localAt },
    remote: { data: remote, changedAt: remoteAt },
    today: TUESDAY,
    now: '2026-12-08T12:00:00.000Z',
  });
}

function isValid(data: AppData): boolean {
  return parseBackup(serializeBackup(createBackup(data, T0))).ok;
}

describe('Abgleich: Zusammenführen je Feld', () => {
  const task = makeTask({ id: 'a', name: 'Bad putzen', durationMinutes: 20 });
  const base = makeData({ tasks: [task] });

  it('übernimmt Änderungen verschiedener Felder von beiden Seiten', () => {
    const local = { ...base, tasks: [{ ...task, name: 'Bad gründlich', updatedAt: T1 }] };
    const remote = { ...base, tasks: [{ ...task, durationMinutes: 30, updatedAt: T2 }] };
    const merged = merge(base, local, remote);
    expect(merged.tasks[0]).toMatchObject({
      name: 'Bad gründlich',
      durationMinutes: 30,
      updatedAt: T2,
    });
  });

  it('bei demselben Feld gewinnt die spätere Änderung', () => {
    const local = { ...base, tasks: [{ ...task, name: 'Lokal', updatedAt: T2 }] };
    const remote = { ...base, tasks: [{ ...task, name: 'Dropbox', updatedAt: T1 }] };
    expect(merge(base, local, remote).tasks[0]!.name).toBe('Lokal');
    const remoteLater = { ...base, tasks: [{ ...task, name: 'Dropbox', updatedAt: T2 }] };
    const localEarlier = { ...base, tasks: [{ ...task, name: 'Lokal', updatedAt: T1 }] };
    expect(merge(base, localEarlier, remoteLater).tasks[0]!.name).toBe('Dropbox');
  });

  it('Löschen gewinnt gegen Bearbeiten', () => {
    const local = { ...base, tasks: [] };
    const remote = { ...base, tasks: [{ ...task, name: 'Bearbeitet', updatedAt: T2 }] };
    expect(merge(base, local, remote).tasks).toEqual([]);
    expect(merge(base, remote, local).tasks).toEqual([]);
  });

  it('neue Datensätze beider Seiten bleiben erhalten', () => {
    const local = { ...base, tasks: [task, makeTask({ id: 'b' })] };
    const remote = { ...base, tasks: [task, makeTask({ id: 'c' })] };
    expect(
      merge(base, local, remote)
        .tasks.map((t) => t.id)
        .sort(),
    ).toEqual(['a', 'b', 'c']);
  });

  it('führt Budget je Tagesausnahme und Wochenprofil als Ganzes zusammen', () => {
    const b = makeData({}, 60);
    b.budget.exceptions = { '2026-12-24': 0 };
    const local: AppData = {
      ...b,
      budget: {
        weekly: [30, 30, 30, 30, 30, 30, 30],
        exceptions: { '2026-12-24': 0, '2026-12-31': 15 },
      },
    };
    const remote: AppData = { ...b, budget: { weekly: b.budget.weekly, exceptions: {} } };
    const merged = merge(b, local, remote);
    expect(merged.budget.weekly).toEqual([30, 30, 30, 30, 30, 30, 30]);
    expect(merged.budget.exceptions).toEqual({ '2026-12-31': 15 });
  });

  it('Einstellungen je Feld; bei Konflikt gilt die spätere Seite', () => {
    const local: AppData = { ...base, settings: { ...base.settings, assumeCompletion: false } };
    const remote: AppData = {
      ...base,
      settings: { ...base.settings, pulledForward: { day: TUESDAY, ids: ['a'] } },
    };
    expect(merge(base, local, remote).settings).toEqual({
      assumeCompletion: false,
      pulledForward: { day: TUESDAY, ids: ['a'] },
    });
  });

  it('ist bei unveränderten Seiten stabil (mehrfache Zusammenführung ändert nichts)', () => {
    const merged = merge(base, base, base);
    expect(sameData(merged, base)).toBe(true);
    expect(sameData(merge(merged, merged, merged), base)).toBe(true);
  });
});

describe('Abgleich: Erledigungen', () => {
  const ctxA = testContext('a');
  const ctxB = testContext('b');
  const weekly = makeTask({ id: 'w', recurrence: { kind: 'interval', every: 7, unit: 'day' } });
  const base = makeData({ tasks: [weekly] });

  it('behält Erledigungen verschiedener Aufgaben beider Geräte', () => {
    const other = makeTask({ id: 'o' });
    const b = makeData({ tasks: [weekly, other] });
    const local = completeTask(b, 'w', TUESDAY, ctxA).data;
    const remote = completeTask(b, 'o', TUESDAY, ctxB).data;
    const merged = merge(b, local, remote);
    expect(merged.completions.map((c) => c.taskId).sort()).toEqual(['o', 'w']);
    expect(isValid(merged)).toBe(true);
  });

  it('dieselbe Aufgabe am selben Tag auf zwei Geräten zählt einmal', () => {
    const local = completeTask(base, 'w', TUESDAY, ctxA).data;
    const remote = completeTask(base, 'w', TUESDAY, ctxB).data;
    const merged = merge(base, local, remote);
    expect(merged.completions).toHaveLength(1);
    expect(merged.tasks[0]!.dueDate).toBe('2026-12-15');
  });

  it('an verschiedenen Tagen bleiben beide Erledigungen', () => {
    const local = completeTask(base, 'w', TUESDAY, ctxA).data;
    const remote = completeTask(base, 'w', WEDNESDAY, ctxB).data;
    const merged = merge(base, local, remote);
    expect(merged.completions).toHaveLength(2);
  });

  it('bei stapelnden Aufgaben bleiben alle Durchgänge erhalten', () => {
    const stacked = makeTask({
      id: 's',
      stacking: true,
      recurrence: { kind: 'interval', every: 1, unit: 'day' },
      dueDate: '2026-12-06',
    });
    const b = makeData({ tasks: [stacked] });
    const local = completeTask(b, 's', TUESDAY, ctxA).data;
    const remote = completeTask(b, 's', TUESDAY, ctxB).data;
    expect(merge(b, local, remote).completions).toHaveLength(2);
  });

  it('Rückgängig auf einem Gerät entfernt die Erledigung auch nach dem Abgleich', () => {
    const done = completeTask(base, 'w', TUESDAY, ctxA).data;
    const undone = { ...done, completions: [] as Completion[], tasks: base.tasks };
    const merged = merge(done, undone, done);
    expect(merged.completions).toEqual([]);
  });

  it('Wegklicken wird wie eine Erledigung zusammengeführt', () => {
    const local = skipTask(base, 'w', TUESDAY, ctxA).data;
    const remote = completeTask(base, 'w', TUESDAY, ctxB).data;
    const merged = merge(base, local, remote);
    expect(merged.completions).toHaveLength(1);
  });
});

describe('Abgleich: fachliche Reparaturen', () => {
  it('entfernt Verweise auf einen auf dem anderen Gerät gelöschten Bereich', () => {
    const area = { id: 'area', name: 'Bad', createdAt: T0 };
    const base = makeData({ areas: [area], tasks: [] });
    const local = { ...base, tasks: [makeTask({ id: 'n', areaId: 'area' })] };
    const remote = { ...base, areas: [] };
    const merged = merge(base, local, remote);
    expect(merged.tasks[0]!.areaId).toBeNull();
    expect(isValid(merged)).toBe(true);
  });

  it('Aufgabe eines gelöschten Pakets wird eigenständig und offen', () => {
    const ctx = testContext('p');
    const created = createPackage(
      makeData(),
      {
        name: 'Fenster',
        importance: 'normal',
        recurrence: { kind: 'once' },
        dueDate: TUESDAY,
        countsTowardBudget: false,
      },
      ctx,
    );
    const pkg = created.package;
    const base = created.data;
    const local = { ...base, tasks: [makeTask({ id: 'm', packageId: pkg.id, done: true })] };
    const remote = { ...base, packages: [] };
    const merged = merge(base, local, remote);
    expect(merged.tasks[0]).toMatchObject({ packageId: null, done: false });
    expect(isValid(merged)).toBe(true);
  });

  it('schließt eine Paketrunde ab, wenn beide Geräte die restlichen Aufgaben erledigt haben', () => {
    const ctx = testContext('p');
    const created = createPackage(
      makeData(),
      {
        name: 'Fenster',
        importance: 'normal',
        recurrence: { kind: 'interval', every: 4, unit: 'week' },
        dueDate: TUESDAY,
        countsTowardBudget: true,
      },
      ctx,
    );
    const pkgId = created.package.id;
    const base: AppData = {
      ...created.data,
      tasks: [makeTask({ id: 'x', packageId: pkgId }), makeTask({ id: 'y', packageId: pkgId })],
    };
    const local = completeTask(base, 'x', TUESDAY, testContext('a')).data;
    const remote = completeTask(base, 'y', TUESDAY, testContext('b')).data;
    const merged = merge(base, local, remote);
    expect(merged.tasks.every((t) => !t.done)).toBe(true);
    expect(merged.packages[0]!.dueDate).toBe('2027-01-05');
    expect(merged.completions).toHaveLength(2);
    expect(isValid(merged)).toBe(true);
  });
});
