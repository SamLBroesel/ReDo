import { IDBFactory } from 'fake-indexeddb';
import { describe, expect, it } from 'vitest';
import { consumedMinutes } from '../src/domain/budget';
import {
  DomainError,
  completeTask,
  createPackage,
  createTask,
  deletePackage,
  deleteTask,
  undoCompletion,
  updateTask,
  validateTaskInput,
  type OperationResult,
} from '../src/domain/operations';
import {
  buildPreview,
  itemName,
  itemTaskCount,
  planDay,
  planToday,
  type PlannedItem,
} from '../src/domain/planner';
import type { AppData, Recurrence, WorkPackage } from '../src/domain/types';
import { createBackup, parseBackup, serializeBackup } from '../src/storage/backup';
import { openRepository } from '../src/storage/repository';
import {
  FRIDAY,
  THURSDAY,
  TUESDAY,
  WEDNESDAY,
  deepFreeze,
  makeData,
  makeTask,
  testContext,
} from './helpers';

const names = (items: PlannedItem[]) => items.map(itemName);

function makePackage(overrides: Partial<WorkPackage> = {}): WorkPackage {
  return {
    id: 'pkg-1',
    name: 'Fenster',
    importance: 'normal',
    recurrence: { kind: 'interval', every: 7, unit: 'day' },
    dueDate: TUESDAY,
    done: false,
    // Bisheriges Verhalten als Ausgangspunkt: einmalige Pakete ohne Budget.
    countsTowardBudget: overrides.recurrence?.kind !== 'once',
    createdAt: '2026-12-01T00:00:00.000Z',
    updatedAt: '2026-12-01T00:00:00.000Z',
    ...overrides,
  };
}

/** Paket „Fenster“ mit drei Aufgaben (20 + 15 + 10 Minuten). */
function windowData(pkg: Partial<WorkPackage> = {}, budgetPerDay = 60): AppData {
  const workPackage = makePackage(pkg);
  const member = (id: string, name: string, durationMinutes: number, second: number) =>
    makeTask({
      id,
      name,
      durationMinutes,
      packageId: workPackage.id,
      createdAt: `2026-12-01T00:00:0${second}.000Z`,
    });
  return makeData(
    {
      packages: [workPackage],
      tasks: [
        member('fenster', 'Fenster putzen', 20, 1),
        member('brett', 'Fensterbrett abwischen', 15, 2),
        member('rahmen', 'Fensterrahmen putzen', 10, 3),
      ],
    },
    budgetPerDay,
  );
}

const pkgOf = (data: AppData) => data.packages[0]!;
const taskOf = (data: AppData, id: string) => data.tasks.find((task) => task.id === id)!;

describe('Arbeitspakete in der Tagesplanung', () => {
  it('plant ein Paket als Einheit mit der Summe der offenen Aufgaben', () => {
    const data = windowData();
    const plan = planToday(data, TUESDAY);
    expect(plan.budgeted).toHaveLength(1);
    const item = plan.budgeted[0]!;
    expect(item.kind).toBe('package');
    expect(item.durationMinutes).toBe(45);
    expect(itemTaskCount(item)).toBe(3);
    if (item.kind === 'package') {
      expect(item.members.map((m) => m.name)).toEqual([
        'Fenster putzen',
        'Fensterbrett abwischen',
        'Fensterrahmen putzen',
      ]);
    }
    expect(plan.budgetedMinutes).toBe(45);
  });

  it('ganz oder gar nicht: passt das Paket nicht, wird eine kürzere Aufgabe gewählt', () => {
    const base = windowData({ importance: 'very-important' });
    const single = makeTask({ name: 'Müll', durationMinutes: 30 });
    const plan = planDay({
      tasks: [...base.tasks, single],
      packages: base.packages,
      day: TUESDAY,
      budgetMinutes: 40,
      consumedMinutes: 0,
    });
    expect(names(plan.budgeted)).toEqual(['Müll']);
    expect(names(plan.furtherDue)).toEqual(['Fenster']);
    expect(plan.freeMinutes).toBe(10);
  });

  it('Priorität und Fälligkeit kommen vom Paket', () => {
    const base = windowData({ importance: 'important', dueDate: '2026-12-06' });
    const single = makeTask({ name: 'Einzeln', importance: 'important', dueDate: TUESDAY });
    const plan = planDay({
      tasks: [...base.tasks, single],
      packages: base.packages,
      day: TUESDAY,
      budgetMinutes: 120,
      consumedMinutes: 0,
    });
    expect(names(plan.budgeted)).toEqual(['Fenster', 'Einzeln']);
    expect(plan.budgeted[0]!.priority).toBe(22);
    expect(plan.budgeted[0]!.overdue).toBe(true);
  });

  it('noch nicht fällige und leere Pakete werden nicht geplant', () => {
    const future = windowData({ dueDate: FRIDAY });
    expect(planToday(future, TUESDAY).budgeted).toEqual([]);
    const empty = makeData({ packages: [makePackage()] });
    const plan = planToday(empty, TUESDAY);
    expect([...plan.budgeted, ...plan.furtherDue, ...plan.oneTime]).toEqual([]);
  });

  it('einmaliges Paket erscheint zusätzlich und verbraucht kein Budget', () => {
    const data = windowData({ recurrence: { kind: 'once' } }, 0);
    const plan = planToday(data, TUESDAY);
    expect(plan.budgeted).toEqual([]);
    expect(names(plan.oneTime)).toEqual(['Fenster']);
    expect(plan.oneTimeMinutes).toBe(45);
  });
});

describe('Arbeitspakete abhaken', () => {
  it('einzelnes Abhaken lässt die übrigen Aufgaben offen und verbraucht Budget', () => {
    const ctx = testContext();
    const data = deepFreeze(windowData());
    const done = completeTask(data, 'fenster', TUESDAY, ctx);
    const after = done.data;
    expect(taskOf(after, 'fenster').done).toBe(true);
    expect(pkgOf(after).dueDate).toBe(TUESDAY);
    expect(done.completion.countsTowardBudget).toBe(true);
    expect(done.completion.completedPackageRound).toBe(false);
    expect(consumedMinutes(after.completions, TUESDAY)).toBe(20);

    const plan = planToday(after, TUESDAY);
    const [item] = plan.budgeted;
    expect(item!.durationMinutes).toBe(25);
    expect(itemTaskCount(item!)).toBe(2);
    expect(plan.budget.consumed).toBe(20);
    expect(plan.freeMinutes).toBe(15);
  });

  it('neue Runde erst, wenn alle Aufgaben erledigt sind (Intervall ab letzter Erledigung)', () => {
    const ctx = testContext();
    let data = windowData({ recurrence: { kind: 'interval', every: 3, unit: 'day' } });
    data = completeTask(data, 'fenster', TUESDAY, ctx).data;
    data = completeTask(data, 'brett', WEDNESDAY, ctx).data;
    expect(pkgOf(data).dueDate).toBe(TUESDAY);
    const last = completeTask(data, 'rahmen', THURSDAY, ctx);
    expect(last.completion.completedPackageRound).toBe(true);
    data = last.data;
    expect(pkgOf(data).dueDate).toBe('2026-12-13');
    expect(data.tasks.every((task) => !task.done)).toBe(true);
    expect(data.completions).toHaveLength(3);
  });

  it('Wochentagspaket: vorzeitig erledigt erfüllt den vorgezogenen Termin', () => {
    const ctx = testContext();
    const fridays: Recurrence = { kind: 'weekdays', days: [5] };
    let data = windowData({ recurrence: fridays, dueDate: FRIDAY });
    for (const id of ['fenster', 'brett', 'rahmen']) {
      data = completeTask(data, id, THURSDAY, ctx).data;
    }
    expect(pkgOf(data).dueDate).toBe('2026-12-18');
  });

  it('Rückgängig der rundenabschließenden Aufgabe stellt Paketstand wieder her', () => {
    const ctx = testContext();
    let data = windowData();
    data = completeTask(data, 'fenster', TUESDAY, ctx).data;
    const second = completeTask(data, 'brett', TUESDAY, ctx);
    data = second.data;
    const last = completeTask(data, 'rahmen', TUESDAY, ctx);
    data = last.data;
    expect(pkgOf(data).dueDate).toBe('2026-12-15');

    // Ältere Erledigungen im Paket sind nicht mehr rücknehmbar.
    expect(() => undoCompletion(data, second.completion.id, ctx)).toThrow(DomainError);

    data = undoCompletion(data, last.completion.id, ctx).data;
    expect(pkgOf(data).dueDate).toBe(TUESDAY);
    expect(taskOf(data, 'fenster').done).toBe(true);
    expect(taskOf(data, 'brett').done).toBe(true);
    expect(taskOf(data, 'rahmen').done).toBe(false);
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(35);

    data = undoCompletion(data, second.completion.id, ctx).data;
    expect(taskOf(data, 'brett').done).toBe(false);
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(20);
  });

  it('einmaliges Paket ist abgeschlossen, wenn alle Aufgaben erledigt sind', () => {
    const ctx = testContext();
    let data = windowData({ recurrence: { kind: 'once' } });
    data = completeTask(data, 'fenster', TUESDAY, ctx).data;
    data = completeTask(data, 'brett', TUESDAY, ctx).data;
    expect(pkgOf(data).done).toBe(false);
    data = completeTask(data, 'rahmen', TUESDAY, ctx).data;
    expect(pkgOf(data).done).toBe(true);
    expect(data.tasks.every((task) => task.done)).toBe(true);
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(0);
    expect(data.completions.map((c) => c.minutes)).toEqual([20, 15, 10]);
    const plan = planToday(data, TUESDAY);
    expect([...plan.budgeted, ...plan.furtherDue, ...plan.oneTime]).toEqual([]);
    expect(() => completeTask(data, 'rahmen', TUESDAY, ctx)).toThrow(DomainError);
  });
});

describe('Arbeitspakete in der Vorschau', () => {
  it('Modus A simuliert die ganze Paketrunde, Modus B zeigt das Paket täglich', () => {
    const data = deepFreeze(windowData());
    const withAssumption = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    const daysWithPackage = withAssumption
      .filter((day) => names(day.budgeted).includes('Fenster'))
      .map((day) => day.day);
    expect(daysWithPackage).toEqual([TUESDAY, '2026-12-15']);

    const without = buildPreview({ data, today: TUESDAY, assumeCompletion: false });
    for (const day of without) {
      const all = [...day.budgeted, ...day.furtherDue, ...day.oneTime];
      expect(all.filter((item) => item.id === 'pkg-1')).toHaveLength(1);
    }
    // Keine echte Änderung
    expect(data.completions).toEqual([]);
  });

  it('teilweise erledigtes Paket: Vorschau rechnet mit den offenen Aufgaben', () => {
    const ctx = testContext();
    const data = completeTask(windowData(), 'fenster', TUESDAY, ctx).data;
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(preview[0]!.budgeted[0]!.durationMinutes).toBe(25);
    // Nach simulierter Runde wieder alle drei Aufgaben
    const nextWeek = preview.find((day) => day.day === '2026-12-15')!;
    expect(nextWeek.budgeted[0]!.durationMinutes).toBe(45);
  });

  it('einmaliges Paket wird in Modus A nur einmal angezeigt', () => {
    const data = windowData({ recurrence: { kind: 'once' } });
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(preview.filter((day) => day.oneTime.length > 0).map((day) => day.day)).toEqual([
      TUESDAY,
    ]);
  });
});

describe('Arbeitspakete verwalten', () => {
  it('Aufgabe kann einem Paket zugeordnet werden; unbekanntes Paket ist ungültig', () => {
    const ctx = testContext();
    let data = makeData();
    const created = createPackage(
      data,
      {
        name: ' Fenster ',
        importance: 'important',
        recurrence: { kind: 'once' },
        dueDate: FRIDAY,
        countsTowardBudget: false,
      },
      ctx,
    );
    data = created.data;
    expect(created.package.name).toBe('Fenster');
    const input = {
      name: 'Fenster putzen',
      areaId: null,
      durationMinutes: 20,
      importance: 'normal' as const,
      recurrence: { kind: 'once' } as Recurrence,
      dueDate: TUESDAY,
      packageId: created.package.id,
      stacking: false,
      stackMax: null,
      countsTowardBudget: false,
    };
    data = createTask(data, input, ctx).data;
    expect(data.tasks[0]!.packageId).toBe(created.package.id);
    expect(
      validateTaskInput({ ...input, packageId: 'fehlt' }, data.areas, data.packages),
    ).not.toEqual([]);
  });

  it('Paket auflösen: Aufgaben bleiben mit Wichtigkeit und Rhythmus des Pakets', () => {
    const ctx = testContext();
    let data = windowData({ importance: 'very-important' });
    data = completeTask(data, 'fenster', TUESDAY, ctx).data;
    data = deletePackage(data, 'pkg-1', ctx).data;
    expect(data.packages).toEqual([]);
    expect(data.tasks.every((task) => task.packageId === null)).toBe(true);
    expect(data.tasks.every((task) => task.importance === 'very-important')).toBe(true);
    expect(taskOf(data, 'fenster')).toMatchObject({ done: false, dueDate: '2026-12-15' });
    expect(taskOf(data, 'brett')).toMatchObject({ done: false, dueDate: TUESDAY });
    // Verlauf bleibt erhalten
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(20);
  });

  it('Löschen der letzten offenen Aufgabe schließt die Runde ab', () => {
    const ctx = testContext();
    let data = windowData();
    data = completeTask(data, 'fenster', TUESDAY, ctx).data;
    data = completeTask(data, 'brett', TUESDAY, ctx).data;
    data = deleteTask(data, 'rahmen', ctx, TUESDAY).data;
    expect(pkgOf(data).dueDate).toBe('2026-12-15');
    expect(data.tasks.every((task) => !task.done)).toBe(true);
  });

  it('Herausnehmen der letzten offenen Aufgabe schließt die Runde ab', () => {
    const ctx = testContext();
    let data = windowData();
    data = completeTask(data, 'fenster', TUESDAY, ctx).data;
    data = completeTask(data, 'brett', TUESDAY, ctx).data;
    const rahmen = taskOf(data, 'rahmen');
    data = updateTask(
      data,
      'rahmen',
      {
        name: rahmen.name,
        areaId: null,
        durationMinutes: rahmen.durationMinutes,
        importance: 'normal',
        recurrence: { kind: 'once' },
        dueDate: TUESDAY,
        packageId: null,
        stacking: false,
        stackMax: null,
        countsTowardBudget: false,
      },
      ctx,
      TUESDAY,
    ).data;
    expect(taskOf(data, 'rahmen').packageId).toBeNull();
    expect(pkgOf(data).dueDate).toBe('2026-12-15');
    expect(taskOf(data, 'fenster').done).toBe(false);
  });
});

describe('Arbeitspakete speichern und sichern', () => {
  it('Sicherung enthält Pakete und lässt sich wiederherstellen', async () => {
    const ctx = testContext();
    const data = completeTask(windowData(), 'fenster', TUESDAY, ctx).data;
    const parsed = parseBackup(serializeBackup(createBackup(data, '2026-12-08T10:00:00.000Z')));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.packages).toEqual(data.packages);
    expect(parsed.data.tasks).toEqual(data.tasks);
    expect(parsed.data.completions).toEqual(data.completions);
    expect(parsed.summary.packages).toBe(1);

    const repo = await openRepository(new IDBFactory());
    await repo.replaceAll(parsed.data);
    const loaded = await repo.load();
    expect(loaded.packages).toEqual(data.packages);
  });

  it('Sicherungen im Format 1 werden ohne Pakete übernommen', () => {
    const data = makeData({ tasks: [makeTask({ name: 'Alt' })] });
    const backup = JSON.parse(serializeBackup(createBackup(data, '2026-12-08T10:00:00.000Z')));
    backup.formatVersion = 1;
    delete backup.data.packages;
    for (const task of backup.data.tasks) delete task.packageId;
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.packages).toEqual([]);
      expect(parsed.data.tasks[0]!.packageId).toBeNull();
    }
  });

  it('erkennt fehlerhafte Paketdaten', () => {
    const ctx = testContext();
    const data = completeTask(windowData(), 'fenster', TUESDAY, ctx).data;
    const valid = createBackup(data, '2026-12-08T10:00:00.000Z');
    const cases: Array<(file: typeof valid) => void> = [
      (file) => {
        file.data.tasks[0]!.packageId = 'fehlendes-paket';
      },
      (file) => {
        file.data.packages.push({ ...file.data.packages[0]! });
      },
      (file) => {
        file.data.packages[0]!.done = true;
      },
      (file) => {
        file.data.packages[0]!.dueDate = '2026-13-01';
      },
      (file) => {
        (file.data.completions[0] as unknown as Record<string, unknown>).completedPackageRound =
          'nein';
      },
    ];
    for (const mutate of cases) {
      const broken = structuredClone(valid);
      mutate(broken);
      expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
    }
  });

  it('IndexedDB-Migration von Version 1 erhält vorhandene Aufgaben', async () => {
    const factory = new IDBFactory();
    await new Promise<void>((resolve, reject) => {
      const request = factory.open('redo', 1);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('tasks', { keyPath: 'id' });
        db.createObjectStore('areas', { keyPath: 'id' });
        const completions = db.createObjectStore('completions', { keyPath: 'id' });
        completions.createIndex('day', 'day');
        completions.createIndex('taskId', 'taskId');
        db.createObjectStore('meta', { keyPath: 'key' });
        const legacy: Record<string, unknown> = { ...makeTask({ id: 'alt', name: 'Alt' }) };
        delete legacy.packageId;
        request.transaction!.objectStore('tasks').put(legacy);
      };
      request.onsuccess = () => {
        request.result.close();
        resolve();
      };
      request.onerror = () => reject(request.error);
    });

    const repo = await openRepository(factory);
    const loaded = await repo.load();
    expect(loaded.tasks).toHaveLength(1);
    expect(loaded.tasks[0]).toMatchObject({ id: 'alt', name: 'Alt', packageId: null });
    expect(loaded.packages).toEqual([]);

    const ctx = testContext();
    const op: OperationResult = createPackage(
      loaded,
      {
        name: 'Neu',
        importance: 'normal',
        recurrence: { kind: 'once' },
        dueDate: TUESDAY,
        countsTowardBudget: false,
      },
      ctx,
    );
    await repo.apply(op.changes);
    expect((await repo.load()).packages).toHaveLength(1);
  });
});
