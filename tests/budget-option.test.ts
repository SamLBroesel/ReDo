import { describe, expect, it } from 'vitest';
import { consumedMinutes } from '../src/domain/budget';
import {
  completeTask,
  createTask,
  deletePackage,
  setBudgetException,
  type TaskInput,
} from '../src/domain/operations';
import { buildPreview, itemName, planDay, planToday } from '../src/domain/planner';
import { dailyStatistics } from '../src/domain/statistics';
import type { Task, WorkPackage } from '../src/domain/types';
import { createBackup, parseBackup, serializeBackup } from '../src/storage/backup';
import { normalizeTask } from '../src/storage/repository';
import { THURSDAY, TUESDAY, WEDNESDAY, makeData, makeTask, testContext } from './helpers';

const insurance: TaskInput = {
  name: 'Versicherung prüfen',
  areaId: null,
  durationMinutes: 30,
  importance: 'normal',
  recurrence: { kind: 'once' },
  dueDate: TUESDAY,
  packageId: null,
  stacking: false,
  stackMax: null,
  countsTowardBudget: true,
};

const created = (input: TaskInput) => createTask(makeData(), input, testContext()).data.tasks[0]!;

describe('Einmalige Aufgaben mit Zeitbudget', () => {
  it('Standard: zählt zum Budget und wird wie wiederkehrende eingeplant', () => {
    const task = created(insurance);
    expect(task.countsTowardBudget).toBe(true);
    const plan = planDay({ tasks: [task], day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(plan.budgeted.map(itemName)).toEqual(['Versicherung prüfen']);
    expect(plan.oneTime).toEqual([]);
    expect(plan.freeMinutes).toBe(30);
  });

  it('passt sie nicht ins Budget, steht sie unter „Weitere fällige Aufgaben“', () => {
    const task = created(insurance);
    const plan = planDay({ tasks: [task], day: TUESDAY, budgetMinutes: 20, consumedMinutes: 0 });
    expect(plan.budgeted).toEqual([]);
    expect(plan.furtherDue.map(itemName)).toEqual(['Versicherung prüfen']);
  });

  it('Abhaken verbraucht Budget und zählt in der Statistik als „im Budget“', () => {
    const ctx = testContext();
    let data = createTask(makeData(), insurance, ctx).data;
    const done = completeTask(data, data.tasks[0]!.id, TUESDAY, ctx);
    data = done.data;
    expect(done.completion.countsTowardBudget).toBe(true);
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(30);
    expect(dailyStatistics(data.completions)[0]).toMatchObject({
      budgetMinutes: 30,
      extraMinutes: 0,
    });
    expect(data.tasks[0]!.done).toBe(true);
  });

  it('ohne Budget: zusätzlich sichtbar, verbraucht nichts', () => {
    const ctx = testContext();
    let data = createTask(makeData({}, 0), { ...insurance, countsTowardBudget: false }, ctx).data;
    expect(planToday(data, TUESDAY).oneTime.map(itemName)).toEqual(['Versicherung prüfen']);
    data = completeTask(data, data.tasks[0]!.id, TUESDAY, ctx).data;
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(0);
  });

  it('Option gilt nur für einmalige Einzelaufgaben', () => {
    const weekly = created({
      ...insurance,
      recurrence: { kind: 'interval', every: 1, unit: 'week' },
      countsTowardBudget: false,
    });
    expect(weekly.countsTowardBudget).toBe(true);
  });

  it('Vorschau mit Annahme: erst an einem Tag mit genug Budget eingeplant, danach erledigt', () => {
    const ctx = testContext();
    let data = createTask(makeData({}, 60), insurance, ctx).data;
    data = setBudgetException(data, TUESDAY, 20).data;
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(preview[0]!.furtherDue.map(itemName)).toEqual(['Versicherung prüfen']);
    expect(preview[1]!.day).toBe(WEDNESDAY);
    expect(preview[1]!.budgeted.map(itemName)).toEqual(['Versicherung prüfen']);
    expect(preview[2]!.day).toBe(THURSDAY);
    expect([...preview[2]!.budgeted, ...preview[2]!.furtherDue]).toEqual([]);
  });

  it('aufgelöstes einmaliges Paket: Aufgaben verbrauchen weiterhin kein Budget', () => {
    const workPackage: WorkPackage = {
      id: 'pkg',
      name: 'Umzug',
      importance: 'normal',
      recurrence: { kind: 'once' },
      dueDate: TUESDAY,
      done: false,
      countsTowardBudget: false,
      createdAt: '2026-12-01T00:00:00.000Z',
      updatedAt: '2026-12-01T00:00:00.000Z',
    };
    const data = makeData({
      packages: [workPackage],
      tasks: [makeTask({ id: 'a', packageId: 'pkg' })],
    });
    const after = deletePackage(data, 'pkg', testContext()).data;
    expect(after.tasks[0]).toMatchObject({ packageId: null, countsTowardBudget: false });
  });
});

describe('Bestand und Sicherung', () => {
  it('vorhandene einmalige Aufgaben behalten das bisherige Verhalten (kein Budget)', () => {
    const legacy = (task: Task) => {
      const copy: Partial<Task> = { ...task };
      delete copy.countsTowardBudget;
      return normalizeTask(copy as Task);
    };
    expect(legacy(makeTask({ recurrence: { kind: 'once' } })).countsTowardBudget).toBe(false);
    expect(legacy(makeTask()).countsTowardBudget).toBe(true);
    expect(
      legacy(makeTask({ recurrence: { kind: 'once' }, packageId: 'p' })).countsTowardBudget,
    ).toBe(true);
  });

  it('Format 3 wird mit bisherigem Verhalten übernommen', () => {
    const data = makeData({
      tasks: [
        makeTask({ id: 'einmalig', recurrence: { kind: 'once' }, countsTowardBudget: true }),
        makeTask({ id: 'woche' }),
      ],
    });
    const backup = JSON.parse(serializeBackup(createBackup(data, '2026-12-08T10:00:00.000Z')));
    backup.formatVersion = 3;
    for (const task of backup.data.tasks) delete task.countsTowardBudget;
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok).toBe(true);
    if (!parsed.ok) return;
    const byId = new Map(parsed.data.tasks.map((task) => [task.id, task]));
    expect(byId.get('einmalig')!.countsTowardBudget).toBe(false);
    expect(byId.get('woche')!.countsTowardBudget).toBe(true);
  });

  it('Export/Import erhält die Einstellung; wiederkehrend ohne Budget ist ungültig', () => {
    const data = makeData({
      tasks: [makeTask({ id: 'einmalig', recurrence: { kind: 'once' }, countsTowardBudget: true })],
    });
    const valid = createBackup(data, '2026-12-08T10:00:00.000Z');
    const parsed = parseBackup(serializeBackup(valid));
    expect(parsed.ok && parsed.data.tasks[0]!.countsTowardBudget).toBe(true);

    const broken = structuredClone(valid);
    broken.data.tasks[0]!.recurrence = { kind: 'interval', every: 1, unit: 'week' };
    broken.data.tasks[0]!.countsTowardBudget = false;
    expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
  });
});
