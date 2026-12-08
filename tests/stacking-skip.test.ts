import { describe, expect, it } from 'vitest';
import { consumedMinutes } from '../src/domain/budget';
import {
  DomainError,
  completeTask,
  createTask,
  skipTask,
  undoCompletion,
  validateTaskInput,
  type TaskInput,
} from '../src/domain/operations';
import {
  buildPreview,
  planDay,
  planToday,
  type PlannedItem,
  type PlannedTask,
} from '../src/domain/planner';
import { openIterationDueDates, openIterations } from '../src/domain/stacking';
import { dailyStatistics } from '../src/domain/statistics';
import type { AppData, Recurrence, Task, WorkPackage } from '../src/domain/types';
import { createBackup, parseBackup, serializeBackup } from '../src/storage/backup';
import { FRIDAY, TUESDAY, WEDNESDAY, deepFreeze, makeData, makeTask, testContext } from './helpers';

const TUESDAYS: Recurrence = { kind: 'weekdays', days: [2] };
const LAST_TUESDAY = '2026-12-01';

function laundry(overrides: Partial<Task> = {}): Task {
  return makeTask({
    id: 'waesche',
    name: 'Wäsche waschen',
    durationMinutes: 60,
    recurrence: TUESDAYS,
    dueDate: LAST_TUESDAY,
    stacking: true,
    ...overrides,
  });
}

const ofTask = (items: PlannedItem[], id: string) =>
  items.filter((item): item is PlannedTask => item.kind === 'task' && item.task.id === id);
const taskOf = (data: AppData, id: string) => data.tasks.find((task) => task.id === id)!;

describe('Stapelnde Aufgaben', () => {
  it('verpasste Wiederholung kommt als weiterer Durchgang hinzu', () => {
    const task = laundry();
    expect(openIterationDueDates(task, task.dueDate, TUESDAY)).toEqual([LAST_TUESDAY, TUESDAY]);
    expect(openIterations({ ...task, stacking: false }, task.dueDate, TUESDAY)).toBe(1);
    expect(openIterations(task, task.dueDate, '2026-12-07')).toBe(1);
    expect(openIterations(task, FRIDAY, TUESDAY)).toBe(0);
  });

  it('Intervall: jedes verstrichene Intervall ist ein Durchgang', () => {
    const task = laundry({ recurrence: { kind: 'interval', every: 3, unit: 'day' } });
    expect(openIterationDueDates(task, LAST_TUESDAY, TUESDAY)).toEqual([
      LAST_TUESDAY,
      '2026-12-04',
      '2026-12-07',
    ]);
  });

  it('jeder Durchgang wird einzeln im Budget eingeplant', () => {
    const tasks = [laundry()];
    const tight = planDay({ tasks, day: TUESDAY, budgetMinutes: 90, consumedMinutes: 0 });
    expect(ofTask(tight.budgeted, 'waesche').map((item) => item.iteration)).toEqual([1]);
    expect(ofTask(tight.furtherDue, 'waesche').map((item) => item.iteration)).toEqual([2]);
    expect(tight.budgetedMinutes).toBe(60);

    const wide = planDay({ tasks, day: TUESDAY, budgetMinutes: 120, consumedMinutes: 0 });
    const both = ofTask(wide.budgeted, 'waesche');
    expect(both.map((item) => item.id)).toEqual(['waesche#1', 'waesche#2']);
    expect(both.map((item) => item.iterations)).toEqual([2, 2]);
  });

  it('älterer Durchgang hat höhere Priorität (eigene Fälligkeit je Durchgang)', () => {
    const plan = planDay({
      tasks: [laundry()],
      day: TUESDAY,
      budgetMinutes: 120,
      consumedMinutes: 0,
    });
    const [older, newer] = ofTask(plan.budgeted, 'waesche');
    expect(older!.priority).toBe(10 + 7 + 5);
    expect(older!.overdue).toBe(true);
    expect(newer!.priority).toBe(10);
    expect(newer!.overdue).toBe(false);
  });

  it('ohne Stapeln bleibt es bei höchstens einer offenen Aufgabe', () => {
    const plan = planToday(makeData({ tasks: [laundry({ stacking: false })] }, 240), TUESDAY);
    expect(ofTask(plan.budgeted, 'waesche')).toHaveLength(1);
  });

  it('Abhaken erledigt einen Durchgang; danach gilt der normale Rhythmus', () => {
    const ctx = testContext();
    let data = deepFreeze(makeData({ tasks: [laundry()] }, 240));
    data = completeTask(data, 'waesche', TUESDAY, ctx).data;
    expect(taskOf(data, 'waesche').dueDate).toBe(TUESDAY);
    expect(ofTask(planToday(data, TUESDAY).budgeted, 'waesche')).toHaveLength(1);
    data = completeTask(data, 'waesche', TUESDAY, ctx).data;
    expect(taskOf(data, 'waesche').dueDate).toBe('2026-12-15');
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(120);
    expect(dailyStatistics(data.completions)[0]!.count).toBe(2);
  });

  it('Intervall: nach dem letzten Durchgang zählt das Intervall ab Erledigung', () => {
    const ctx = testContext();
    const weekly: Recurrence = { kind: 'interval', every: 7, unit: 'day' };
    let data = makeData({ tasks: [laundry({ recurrence: weekly })] });
    data = completeTask(data, 'waesche', WEDNESDAY, ctx).data;
    expect(taskOf(data, 'waesche').dueDate).toBe(TUESDAY);
    data = completeTask(data, 'waesche', WEDNESDAY, ctx).data;
    expect(taskOf(data, 'waesche').dueDate).toBe('2026-12-16');
  });

  it('Höchstzahl: ältere Durchgänge darüber hinaus verfallen', () => {
    const ctx = testContext();
    const task = laundry({ dueDate: '2026-11-17', stackMax: 2 });
    expect(openIterationDueDates(task, task.dueDate, TUESDAY)).toEqual([LAST_TUESDAY, TUESDAY]);
    let data = makeData({ tasks: [task] });
    data = completeTask(data, 'waesche', TUESDAY, ctx).data;
    expect(taskOf(data, 'waesche').dueDate).toBe(TUESDAY);
    expect(openIterations(taskOf(data, 'waesche'), TUESDAY, TUESDAY)).toBe(1);
  });

  it('vorzeitige Erledigung vor Fälligkeit folgt der Kalenderregel', () => {
    const ctx = testContext();
    const task = laundry({ recurrence: { kind: 'weekdays', days: [5] }, dueDate: FRIDAY });
    const data = completeTask(makeData({ tasks: [task] }), 'waesche', TUESDAY, ctx).data;
    expect(taskOf(data, 'waesche').dueDate).toBe('2026-12-18');
  });

  it('Rückgängig stellt den vorherigen Stapel wieder her', () => {
    const ctx = testContext();
    const before = makeData({ tasks: [laundry()] });
    const done = completeTask(before, 'waesche', TUESDAY, ctx);
    const after = undoCompletion(done.data, done.completion.id, ctx).data;
    expect(taskOf(after, 'waesche').dueDate).toBe(LAST_TUESDAY);
    expect(openIterations(taskOf(after, 'waesche'), LAST_TUESDAY, TUESDAY)).toBe(2);
    expect(after.completions).toEqual([]);
  });

  it('Vorschau mit Annahme: nicht eingeplanter Durchgang bleibt für die Folgetage', () => {
    const data = deepFreeze(makeData({ tasks: [laundry()] }, 60));
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    const count = (index: number) => ofTask(preview[index]!.budgeted, 'waesche').length;
    expect(count(0)).toBe(1);
    expect(ofTask(preview[0]!.furtherDue, 'waesche')).toHaveLength(1);
    expect(count(1)).toBe(1); // Mittwoch: der zweite Durchgang
    expect(count(2)).toBe(0);
    expect(count(7)).toBe(1); // nächster Dienstag
    expect(data.completions).toEqual([]);
  });

  it('Vorschau ohne Annahme: der Stapel wächst mit jedem verpassten Termin', () => {
    const data = makeData({ tasks: [laundry()] }, 600);
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: false });
    expect(ofTask(preview[0]!.budgeted, 'waesche')).toHaveLength(2);
    expect(ofTask(preview[7]!.budgeted, 'waesche')).toHaveLength(3);
  });

  it('Stapeln nur für eigenständige wiederkehrende Aufgaben; Höchstzahl 2–99', () => {
    const ctx = testContext();
    const input: TaskInput = {
      name: 'Einmalig',
      areaId: null,
      durationMinutes: 10,
      importance: 'normal',
      recurrence: { kind: 'once' },
      dueDate: TUESDAY,
      packageId: null,
      stacking: true,
      stackMax: 3,
      countsTowardBudget: false,
    };
    const created = createTask(makeData(), input, ctx).data.tasks[0]!;
    expect(created.stacking).toBe(false);
    expect(created.stackMax).toBeNull();
    const recurring = { ...input, recurrence: TUESDAYS };
    expect(createTask(makeData(), recurring, ctx).data.tasks[0]).toMatchObject({
      stacking: true,
      stackMax: 3,
    });
    expect(validateTaskInput({ ...recurring, stackMax: 1 }, [])).not.toEqual([]);
    expect(validateTaskInput({ ...recurring, stackMax: 100 }, [])).not.toEqual([]);
  });
});

describe('Wegklicken (nicht nötig)', () => {
  const cardboard = () =>
    makeTask({
      id: 'pappe',
      name: 'Pappe wegbringen',
      durationMinutes: 15,
      recurrence: { kind: 'interval', every: 14, unit: 'day' },
      dueDate: '2026-12-07',
    });

  it('Termin rückt weiter wie beim Abhaken, ohne Budget und Statistik', () => {
    const ctx = testContext();
    const result = skipTask(makeData({ tasks: [cardboard()] }), 'pappe', TUESDAY, ctx);
    expect(result.completion.skipped).toBe(true);
    expect(result.completion.countsTowardBudget).toBe(false);
    expect(taskOf(result.data, 'pappe').dueDate).toBe('2026-12-22');
    expect(consumedMinutes(result.data.completions, TUESDAY)).toBe(0);
    expect(dailyStatistics(result.data.completions)).toEqual([]);
    expect(planToday(result.data, TUESDAY).budgeted).toEqual([]);
  });

  it('Kalenderregel: nächster regulärer Termin', () => {
    const ctx = testContext();
    const task = makeTask({
      id: 'pappe',
      recurrence: { kind: 'weekdays', days: [5] },
      dueDate: FRIDAY,
    });
    const data = skipTask(makeData({ tasks: [task] }), 'pappe', TUESDAY, ctx).data;
    expect(taskOf(data, 'pappe').dueDate).toBe('2026-12-18');
  });

  it('einmalige Aufgabe ist danach weg; Rückgängig holt sie zurück', () => {
    const ctx = testContext();
    const task = makeTask({ id: 'pappe', recurrence: { kind: 'once' } });
    const skipped = skipTask(makeData({ tasks: [task] }), 'pappe', TUESDAY, ctx);
    expect(taskOf(skipped.data, 'pappe').done).toBe(true);
    expect(planToday(skipped.data, TUESDAY).oneTime).toEqual([]);
    expect(dailyStatistics(skipped.data.completions)).toEqual([]);
    expect(() => skipTask(skipped.data, 'pappe', TUESDAY, ctx)).toThrow(DomainError);
    const restored = undoCompletion(skipped.data, skipped.completion.id, ctx).data;
    expect(taskOf(restored, 'pappe').done).toBe(false);
    expect(restored.completions).toEqual([]);
  });

  it('gestapelte Aufgabe: ein Klick entfernt einen Durchgang', () => {
    const ctx = testContext();
    const data = skipTask(makeData({ tasks: [laundry()] }), 'waesche', TUESDAY, ctx).data;
    const task = taskOf(data, 'waesche');
    expect(openIterations(task, task.dueDate, TUESDAY)).toBe(1);
  });

  it('Paketaufgabe wegklicken zählt für die Runde, aber nicht fürs Budget', () => {
    const ctx = testContext();
    const workPackage: WorkPackage = {
      id: 'pkg',
      name: 'Fenster',
      importance: 'normal',
      recurrence: { kind: 'interval', every: 7, unit: 'day' },
      dueDate: TUESDAY,
      done: false,
      countsTowardBudget: true,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    let data = makeData({
      packages: [workPackage],
      tasks: [
        makeTask({ id: 'a', durationMinutes: 20, packageId: 'pkg' }),
        makeTask({ id: 'b', durationMinutes: 10, packageId: 'pkg' }),
      ],
    });
    data = completeTask(data, 'a', TUESDAY, ctx).data;
    const last = skipTask(data, 'b', TUESDAY, ctx);
    expect(last.completion.completedPackageRound).toBe(true);
    data = last.data;
    expect(data.packages[0]!.dueDate).toBe('2026-12-15');
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(20);
    expect(dailyStatistics(data.completions)[0]!.count).toBe(1);
  });
});

describe('Sicherung mit Stapeln und Wegklicken', () => {
  function sample(): AppData {
    const ctx = testContext();
    const data = makeData({ tasks: [laundry({ stackMax: 4 })] });
    return skipTask(data, 'waesche', TUESDAY, ctx).data;
  }

  it('bleibt bei Export und Import erhalten', () => {
    const data = sample();
    const parsed = parseBackup(serializeBackup(createBackup(data, '2026-12-08T10:00:00.000Z')));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    expect(parsed.data.tasks).toEqual(data.tasks);
    expect(parsed.data.completions).toEqual(data.completions);
  });

  it('Format 2 wird ohne Stapeln und ohne Wegklicken übernommen', () => {
    const backup = JSON.parse(serializeBackup(createBackup(sample(), '2026-12-08T10:00:00.000Z')));
    backup.formatVersion = 2;
    for (const task of backup.data.tasks) {
      delete task.stacking;
      delete task.stackMax;
    }
    for (const completion of backup.data.completions) delete completion.skipped;
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (parsed.ok) {
      expect(parsed.data.tasks[0]).toMatchObject({ stacking: false, stackMax: null });
      expect(parsed.data.completions[0]!.skipped).toBe(false);
    }
  });

  it('erkennt ungültige Werte', () => {
    const valid = createBackup(sample(), '2026-12-08T10:00:00.000Z');
    const cases: Array<(file: typeof valid) => void> = [
      (file) => {
        file.data.tasks[0]!.stackMax = 1;
      },
      (file) => {
        file.data.tasks[0]!.recurrence = { kind: 'once' };
      },
      (file) => {
        (file.data.completions[0] as unknown as Record<string, unknown>).skipped = 'ja';
      },
    ];
    for (const mutate of cases) {
      const broken = structuredClone(valid);
      mutate(broken);
      expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
    }
  });
});
