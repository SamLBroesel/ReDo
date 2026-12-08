import { describe, expect, it } from 'vitest';
import { consumedMinutes } from '../src/domain/budget';
import {
  DomainError,
  completeTask,
  createArea,
  createTask,
  deleteArea,
  deleteTask,
  undoCompletion,
  updateTask,
  validateTaskInput,
  type TaskInput,
} from '../src/domain/operations';
import { planToday } from '../src/domain/planner';
import { computePriority } from '../src/domain/priority';
import { dailyStatistics } from '../src/domain/statistics';
import { FRIDAY, TUESDAY, WEDNESDAY, makeData, makeTask, testContext } from './helpers';

const baseInput: TaskInput = {
  name: 'Müll rausbringen',
  areaId: null,
  packageId: null,
  stacking: false,
  stackMax: null,
  countsTowardBudget: false,
  durationMinutes: 5,
  importance: 'normal',
  recurrence: { kind: 'weekdays', days: [4, 1] },
  dueDate: TUESDAY,
};

describe('Aufgaben und Bereiche', () => {
  it('Prüffall 1/26: Aufgabe mit Dauer, mit oder ohne Rhythmus, ohne Bereich', () => {
    const ctx = testContext();
    let data = createTask(makeData(), baseInput, ctx).data;
    data = createTask(
      data,
      { ...baseInput, name: 'Versicherung prüfen', recurrence: { kind: 'once' } },
      ctx,
    ).data;
    expect(data.tasks).toHaveLength(2);
    expect(data.tasks[0]!.recurrence).toEqual({ kind: 'weekdays', days: [1, 4] });
    expect(data.tasks.every((task) => task.areaId === null && !task.done)).toBe(true);
  });

  it('validiert Eingaben', () => {
    expect(validateTaskInput({ ...baseInput, name: ' ' }, [])).not.toEqual([]);
    expect(validateTaskInput({ ...baseInput, durationMinutes: 0 }, [])).not.toEqual([]);
    expect(validateTaskInput({ ...baseInput, durationMinutes: 2.5 }, [])).not.toEqual([]);
    expect(
      validateTaskInput({ ...baseInput, recurrence: { kind: 'weekdays', days: [] } }, []),
    ).not.toEqual([]);
    expect(validateTaskInput({ ...baseInput, dueDate: '2026-13-01' }, [])).not.toEqual([]);
    expect(validateTaskInput({ ...baseInput, areaId: 'fehlt' }, [])).not.toEqual([]);
    expect(validateTaskInput(baseInput, [])).toEqual([]);
  });

  it('Prüffall 27/32: eigener Bereich; Löschen erhält Aufgaben ohne Zuordnung', () => {
    const ctx = testContext();
    const { data: withArea, area } = createArea(makeData(), 'Bad', ctx);
    const created = createTask(
      withArea,
      { ...baseInput, areaId: area.id, durationMinutes: 12 },
      ctx,
    ).data;
    const before = created.tasks[0]!;
    const after = deleteArea(created, area.id, ctx).data;
    const task = after.tasks[0]!;
    expect(after.areas).toEqual([]);
    expect(task.areaId).toBeNull();
    expect({ ...task, areaId: before.areaId, updatedAt: before.updatedAt }).toEqual(before);
  });

  it('verhindert doppelte Bereichsnamen', () => {
    const ctx = testContext();
    const data = createArea(makeData(), 'Küche', ctx).data;
    expect(() => createArea(data, 'küche', ctx)).toThrow(DomainError);
  });
});

describe('Erledigen und Verlauf', () => {
  it('jede Aufgabe bleibt höchstens einmal offen (Prüffall 13/30)', () => {
    const ctx = testContext();
    const task = makeTask({
      recurrence: { kind: 'weekdays', days: [1, 4] },
      dueDate: '2026-11-16',
    });
    const data = completeTask(makeData({ tasks: [task] }), task.id, TUESDAY, ctx).data;
    expect(data.tasks).toHaveLength(1);
    expect(data.tasks[0]!.dueDate).toBe('2026-12-10');
  });

  it('einmalige Aufgabe bleibt nach Erledigung erhalten und kehrt nicht wieder', () => {
    const once = makeTask({ recurrence: { kind: 'once' } });
    const data = completeTask(makeData({ tasks: [once] }), once.id, TUESDAY, testContext()).data;
    expect(data.tasks[0]!.done).toBe(true);
    expect(() => completeTask(data, once.id, TUESDAY, testContext())).toThrow(DomainError);
  });

  it('Prüffall 25: Statistik zählt 2 Aufgaben und 35 Minuten, Budget nur 20', () => {
    const ctx = testContext();
    const routine = makeTask({ durationMinutes: 20 });
    const once = makeTask({ durationMinutes: 15, recurrence: { kind: 'once' } });
    let data = makeData({ tasks: [routine, once] });
    data = completeTask(data, routine.id, TUESDAY, ctx).data;
    data = completeTask(data, once.id, TUESDAY, ctx).data;
    expect(dailyStatistics(data.completions)).toEqual([
      { day: TUESDAY, count: 2, minutes: 35, budgetMinutes: 20, extraMinutes: 15 },
    ]);
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(20);
  });

  it('Prüffall 22: vorgezogene Erledigung zählt am tatsächlichen Tag', () => {
    const task = makeTask({ dueDate: FRIDAY });
    const data = completeTask(makeData({ tasks: [task] }), task.id, TUESDAY, testContext()).data;
    expect(dailyStatistics(data.completions).map((entry) => entry.day)).toEqual([TUESDAY]);
  });

  it('Prüffall 33: historische Minuten bleiben bei Änderung der Dauer', () => {
    const ctx = testContext();
    let data = createTask(
      makeData(),
      {
        ...baseInput,
        durationMinutes: 15,
        recurrence: { kind: 'interval', every: 1, unit: 'day' },
      },
      ctx,
    ).data;
    const id = data.tasks[0]!.id;
    data = completeTask(data, id, TUESDAY, ctx).data;
    const task = data.tasks[0]!;
    data = updateTask(
      data,
      id,
      { ...baseInput, durationMinutes: 20, recurrence: task.recurrence, dueDate: task.dueDate },
      ctx,
      TUESDAY,
    ).data;
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(15);
    data = completeTask(data, id, WEDNESDAY, ctx).data;
    expect(consumedMinutes(data.completions, WEDNESDAY)).toBe(20);
    expect(dailyStatistics(data.completions).map((entry) => entry.minutes)).toEqual([20, 15]);
  });

  it('Prüffall 35: gelöschte Aufgabe wird nicht mehr geplant, Verlauf und Budget bleiben', () => {
    const ctx = testContext();
    const task = makeTask({
      durationMinutes: 25,
      recurrence: { kind: 'interval', every: 1, unit: 'day' },
    });
    let data = completeTask(makeData({ tasks: [task] }), task.id, TUESDAY, ctx).data;
    data = deleteTask(data, task.id, ctx, TUESDAY).data;
    expect(data.tasks).toEqual([]);
    expect(data.completions).toHaveLength(1);
    const plan = planToday(data, TUESDAY);
    expect(plan.budget.consumed).toBe(25);
    expect(plan.budgeted).toEqual([]);
    expect(dailyStatistics(data.completions)[0]!.minutes).toBe(25);
  });
});

describe('Rückgängig (Prüffälle 23, 36)', () => {
  it('stellt Fälligkeit, Bonus, Budget und Statistik wieder her', () => {
    const ctx = testContext();
    const task = makeTask({ durationMinutes: 20, importance: 'important', dueDate: '2026-12-01' });
    const original = makeData({ tasks: [task] });
    const priorityBefore = computePriority(task, task.dueDate, TUESDAY);
    const { data: completed, completion } = completeTask(original, task.id, TUESDAY, ctx);
    expect(consumedMinutes(completed.completions, TUESDAY)).toBe(20);

    const undone = undoCompletion(completed, completion.id, ctx).data;
    const restored = undone.tasks[0]!;
    expect(restored.dueDate).toBe('2026-12-01');
    expect(restored.importance).toBe('important');
    expect(computePriority(restored, restored.dueDate, TUESDAY)).toBe(priorityBefore);
    expect(undone.completions).toEqual([]);
    expect(consumedMinutes(undone.completions, TUESDAY)).toBe(0);
    expect(dailyStatistics(undone.completions)).toEqual([]);
    expect(planToday(undone, TUESDAY).budget.consumed).toBe(0);
  });

  it('öffnet einmalige Aufgaben wieder, ohne Budget zu berühren', () => {
    const ctx = testContext();
    const once = makeTask({ recurrence: { kind: 'once' }, durationMinutes: 30 });
    const { data, completion } = completeTask(makeData({ tasks: [once] }), once.id, TUESDAY, ctx);
    const undone = undoCompletion(data, completion.id, ctx).data;
    expect(undone.tasks[0]!.done).toBe(false);
    expect(planToday(undone, TUESDAY).oneTime).toHaveLength(1);
  });

  it('lässt nur die jüngste Erledigung zurücknehmen', () => {
    const ctx = testContext();
    const task = makeTask({ recurrence: { kind: 'interval', every: 1, unit: 'day' } });
    const first = completeTask(makeData({ tasks: [task] }), task.id, TUESDAY, ctx);
    const second = completeTask(first.data, task.id, TUESDAY, ctx);
    expect(() => undoCompletion(second.data, first.completion.id, ctx)).toThrow(DomainError);
    expect(undoCompletion(second.data, second.completion.id, ctx).data.tasks[0]!.dueDate).toBe(
      '2026-12-09',
    );
  });

  it('berührt andere Aufgaben und Erledigungen nicht', () => {
    const ctx = testContext();
    const a = makeTask({ name: 'A', durationMinutes: 10 });
    const b = makeTask({ name: 'B', durationMinutes: 7 });
    let data = makeData({ tasks: [a, b] });
    data = completeTask(data, b.id, TUESDAY, ctx).data;
    const { data: withA, completion } = completeTask(data, a.id, TUESDAY, ctx);
    const undone = undoCompletion(withA, completion.id, ctx).data;
    expect(undone.completions.map((c) => c.taskName)).toEqual(['B']);
    expect(undone.tasks.find((t) => t.id === b.id)!.dueDate).toBe('2026-12-15');
  });
});
