import { describe, expect, it } from 'vitest';
import { budgetForDay, consumedMinutes } from '../src/domain/budget';
import { completeTask, setBudgetException } from '../src/domain/operations';
import {
  buildPreview,
  itemName,
  planDay,
  planToday,
  type PlannedItem,
} from '../src/domain/planner';
import { computePriority } from '../src/domain/priority';
import type { Recurrence } from '../src/domain/types';
import {
  FRIDAY,
  SATURDAY,
  THURSDAY,
  TUESDAY,
  WEDNESDAY,
  deepFreeze,
  makeData,
  makeTask,
  testContext,
} from './helpers';

const names = (items: PlannedItem[]) => items.map(itemName);

describe('Tagesauswahl im Zeitbudget', () => {
  it('Prüffall 8: 40/30/15 Minuten bei 60 Minuten → 40 + 15', () => {
    const tasks = [
      makeTask({ name: 'A40', durationMinutes: 40, importance: 'very-important' }),
      makeTask({ name: 'B30', durationMinutes: 30, importance: 'important' }),
      makeTask({ name: 'C15', durationMinutes: 15, importance: 'normal' }),
    ];
    const plan = planDay({ tasks, day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(names(plan.budgeted)).toEqual(['A40', 'C15']);
    expect(names(plan.furtherDue)).toEqual(['B30']);
    expect(plan.budgetedMinutes).toBe(55);
    expect(plan.freeMinutes).toBe(5);
  });

  it('Prüffall 10: einmalige Aufgabe zusätzlich, budgetiertes Volumen bleibt 60', () => {
    const tasks = [
      makeTask({ name: 'R60', durationMinutes: 60 }),
      makeTask({ name: 'E30', durationMinutes: 30, recurrence: { kind: 'once' } }),
    ];
    const plan = planDay({ tasks, day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(names(plan.budgeted)).toEqual(['R60']);
    expect(plan.budgetedMinutes).toBe(60);
    expect(names(plan.oneTime)).toEqual(['E30']);
    expect(plan.oneTimeMinutes).toBe(30);
  });

  it('Prüffall 11: bei null Budget bleibt fällige einmalige Aufgabe sichtbar, künftige nicht', () => {
    const tasks = [
      makeTask({ name: 'jetzt', recurrence: { kind: 'once' } }),
      makeTask({ name: 'später', recurrence: { kind: 'once' }, dueDate: FRIDAY }),
      makeTask({ name: 'Routine' }),
    ];
    const plan = planDay({ tasks, day: TUESDAY, budgetMinutes: 0, consumedMinutes: 0 });
    expect(names(plan.oneTime)).toEqual(['jetzt']);
    expect(plan.budgeted).toEqual([]);
    expect(names(plan.furtherDue)).toEqual(['Routine']);
  });

  it('Prüffall 3/14: zukünftige Aufgaben werden nicht vorgezogen', () => {
    const tasks = [makeTask({ name: 'Freitag', dueDate: FRIDAY })];
    const plan = planDay({ tasks, day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(plan.budgeted).toEqual([]);
    expect(plan.furtherDue).toEqual([]);
  });

  it('Prüffall 4/12: unerledigte fällige Aufgabe bleibt am Folgetag verfügbar', () => {
    const tasks = [makeTask({ name: 'gestern', dueDate: '2026-12-07' })];
    const plan = planDay({ tasks, day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(names(plan.budgeted)).toEqual(['gestern']);
    expect(plan.budgeted[0]?.overdue).toBe(true);
  });

  it('Aufgabe länger als das gesamte Budget erscheint unter „Weitere fällige Aufgaben“', () => {
    const tasks = [makeTask({ name: 'lang', durationMinutes: 75 })];
    const plan = planDay({ tasks, day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(names(plan.furtherDue)).toEqual(['lang']);
  });

  it('erledigte einmalige Aufgaben erscheinen nicht', () => {
    const tasks = [makeTask({ recurrence: { kind: 'once' }, done: true })];
    expect(planDay({ tasks, day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 }).oneTime).toEqual(
      [],
    );
  });
});

describe('Budget, Verbrauch und Überschreitung', () => {
  it('Prüffall 18: Tagesausnahme hat Vorrang, Wochenprofil bleibt', () => {
    let data = makeData({}, 0);
    data.budget.weekly[5] = 90; // Samstag
    data = setBudgetException(data, SATURDAY, 30).data;
    expect(budgetForDay(data.budget, SATURDAY)).toBe(30);
    expect(budgetForDay(data.budget, '2026-12-19')).toBe(90);
    expect(data.budget.weekly[5]).toBe(90);
  });

  it('Prüffall 19: 20 erledigte Minuten → 40 verbleiben, auch bei mehrfacher Neuberechnung', () => {
    const ctx = testContext();
    const routine = makeTask({ name: 'R20', durationMinutes: 20 });
    const candidates = [30, 15, 10].map((minutes) =>
      makeTask({ name: `K${minutes}`, durationMinutes: minutes }),
    );
    const data = completeTask(
      makeData({ tasks: [routine, ...candidates] }),
      routine.id,
      TUESDAY,
      ctx,
    ).data;
    for (let round = 0; round < 3; round += 1) {
      const plan = planToday(data, TUESDAY);
      expect(plan.budget.consumed).toBe(20);
      expect(plan.budget.available).toBe(40);
      expect(plan.budgetedMinutes).toBeLessThanOrEqual(40);
    }
  });

  it('Prüffall 24: manuelle Erledigung über Budget → 70 verbraucht, 10 Überschreitung', () => {
    const ctx = testContext();
    const done50 = makeTask({ name: 'R50', durationMinutes: 50 });
    const extra = makeTask({ name: 'R20', durationMinutes: 20 });
    const another = makeTask({ name: 'R5', durationMinutes: 5 });
    let data = makeData({ tasks: [done50, extra, another] });
    data = completeTask(data, done50.id, TUESDAY, ctx).data;
    data = completeTask(data, extra.id, TUESDAY, ctx).data;
    const plan = planToday(data, TUESDAY);
    expect(plan.budget.consumed).toBe(70);
    expect(plan.budget.overrun).toBe(10);
    expect(plan.budget.available).toBe(0);
    expect(plan.budgeted).toEqual([]);
    expect(names(plan.furtherDue)).toEqual(['R5']);
  });

  it('Prüffall 31: 75-Minuten-Aufgabe manuell erledigt → 15 Minuten Überschreitung', () => {
    const task = makeTask({ durationMinutes: 75 });
    const data = completeTask(makeData({ tasks: [task] }), task.id, TUESDAY, testContext()).data;
    expect(planToday(data, TUESDAY).budget.overrun).toBe(15);
  });

  it('einmalige Erledigungen verbrauchen kein Budget (Prüffall 25)', () => {
    const ctx = testContext();
    const routine = makeTask({ durationMinutes: 20 });
    const once = makeTask({ durationMinutes: 15, recurrence: { kind: 'once' } });
    let data = makeData({ tasks: [routine, once] });
    data = completeTask(data, routine.id, TUESDAY, ctx).data;
    data = completeTask(data, once.id, TUESDAY, ctx).data;
    expect(consumedMinutes(data.completions, TUESDAY)).toBe(20);
  });
});

describe('Dynamische Priorität (bestätigte Formel)', () => {
  const friday: Recurrence = { kind: 'weekdays', days: [5] };

  it('ist deterministisch für gleichen Datenstand und Tag', () => {
    const task = makeTask({ dueDate: '2026-11-20', recurrence: friday });
    const first = computePriority(task, task.dueDate, TUESDAY);
    expect(computePriority(task, task.dueDate, TUESDAY)).toBe(first);
  });

  it('Prüffall 13: Freitagsaufgabe nach zwei verpassten Freitagen bleibt eine Aufgabe mit höherer Priorität', () => {
    const task = makeTask({ name: 'Bad', dueDate: '2026-11-27', recurrence: friday });
    const atFirstMiss = computePriority(task, task.dueDate, '2026-12-04');
    const atSecondMiss = computePriority(task, task.dueDate, FRIDAY);
    expect(atSecondMiss).toBeGreaterThan(atFirstMiss);
    const plan = planDay({ tasks: [task], day: FRIDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(plan.budgeted.length + plan.furtherDue.length).toBe(1);
  });

  it('Basis-Wichtigkeit ordnet frisch fällige Aufgaben', () => {
    const tasks = [
      makeTask({ name: 'normal', importance: 'normal' }),
      makeTask({ name: 'sehr', importance: 'very-important' }),
      makeTask({ name: 'wichtig', importance: 'important' }),
    ];
    const plan = planDay({ tasks, day: TUESDAY, budgetMinutes: 60, consumedMinutes: 0 });
    expect(names(plan.budgeted)).toEqual(['sehr', 'wichtig', 'normal']);
  });

  it('lange liegende normale Aufgabe überholt frisch fällige sehr wichtige', () => {
    const old = makeTask({ name: 'alt', importance: 'normal', dueDate: '2026-11-17' });
    const fresh = makeTask({ name: 'neu', importance: 'very-important' });
    const plan = planDay({
      tasks: [fresh, old],
      day: TUESDAY,
      budgetMinutes: 60,
      consumedMinutes: 0,
    });
    expect(names(plan.budgeted)).toEqual(['alt', 'neu']);
  });

  it('Prüffall 17: Erledigung setzt den Überfälligkeitsbonus zurück, Wichtigkeit bleibt', () => {
    const task = makeTask({ importance: 'important', dueDate: '2026-11-27', recurrence: friday });
    const before = computePriority(task, task.dueDate, TUESDAY);
    const data = completeTask(makeData({ tasks: [task] }), task.id, TUESDAY, testContext()).data;
    const updated = data.tasks[0]!;
    expect(updated.importance).toBe('important');
    expect(computePriority(updated, updated.dueDate, TUESDAY)).toBe(20);
    expect(before).toBeGreaterThan(20);
    // erneuter Rückstand für die neue Fälligkeit erzeugt wieder einen Bonus
    expect(computePriority(updated, updated.dueDate, '2026-12-14')).toBeGreaterThan(20);
  });
});

describe('14-Tage-Vorschau', () => {
  it('umfasst heute plus 13 weitere Tage', () => {
    const preview = buildPreview({ data: makeData(), today: TUESDAY, assumeCompletion: true });
    expect(preview).toHaveLength(14);
    expect(preview[0]?.day).toBe(TUESDAY);
    expect(preview[13]?.day).toBe('2026-12-21');
  });

  it('Prüffall 9: Modus A – heute eingeplante Wochenaufgabe fehlt morgen', () => {
    const task = makeTask({
      name: 'Woche',
      recurrence: { kind: 'interval', every: 1, unit: 'week' },
    });
    const data = makeData({ tasks: [task] });
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(names(preview[0]!.budgeted)).toEqual(['Woche']);
    expect(names(preview[1]!.budgeted)).toEqual([]);
    expect(names(preview[7]!.budgeted)).toEqual(['Woche']); // simulierte nächste Fälligkeit
  });

  it('Prüffall 9: Modus B – dieselbe offene Aufgabe bleibt verfügbar, höchstens einmal je Tag', () => {
    const task = makeTask({
      name: 'Woche',
      recurrence: { kind: 'interval', every: 1, unit: 'week' },
    });
    const preview = buildPreview({
      data: makeData({ tasks: [task] }),
      today: TUESDAY,
      assumeCompletion: false,
    });
    for (const day of preview) {
      const all = [...day.budgeted, ...day.furtherDue, ...day.oneTime].filter(
        (p) => p.id === task.id,
      );
      expect(all).toHaveLength(1);
    }
  });

  it('Prüffall 14: einmalige Aufgabe – Modus A nur am ersten Tag, Modus B an jedem Tag', () => {
    const once = makeTask({ name: 'Einmal', recurrence: { kind: 'once' }, durationMinutes: 30 });
    const data = makeData({ tasks: [once] }, 0);
    const a = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    const b = buildPreview({ data, today: TUESDAY, assumeCompletion: false });
    expect(a.map((day) => day.oneTime.length)).toEqual([1, ...Array(13).fill(0)]);
    expect(b.map((day) => day.oneTime.length)).toEqual(Array(14).fill(1));
    expect(
      [...a, ...b].every((day) => day.budget.consumed === 0 && day.budgetedMinutes === 0),
    ).toBe(true);
  });

  it('Modus A: „Weitere fällige Aufgaben“ gelten nicht als erledigt', () => {
    const big = makeTask({ name: 'groß', durationMinutes: 50, importance: 'very-important' });
    const fits = makeTask({ name: 'klein', durationMinutes: 30 });
    const data = makeData({ tasks: [big, fits] }, 40);
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(names(preview[0]!.budgeted)).toEqual(['klein']);
    expect(names(preview[0]!.furtherDue)).toEqual(['groß']);
    expect(names(preview[1]!.furtherDue)).toEqual(['groß']);
  });

  it('Modus A: Budget je Vorschautag aus Wochenprofil bzw. Ausnahme', () => {
    const tasks = [
      makeTask({ name: 'täglich', recurrence: { kind: 'interval', every: 1, unit: 'day' } }),
    ];
    let data = makeData({ tasks }, 30);
    data = setBudgetException(data, WEDNESDAY, 0).data;
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(names(preview[0]!.budgeted)).toEqual(['täglich']);
    expect(preview[1]!.budget.budget).toBe(0);
    expect(names(preview[1]!.furtherDue)).toEqual(['täglich']);
    expect(names(preview[2]!.budgeted)).toEqual(['täglich']);
  });

  it('Prüffall 15: Vorschau und Umschalten verändern keine echten Daten', () => {
    const tasks = [
      makeTask({ recurrence: { kind: 'once' } }),
      makeTask({ recurrence: { kind: 'weekdays', days: [2, 5] }, dueDate: '2026-11-24' }),
      makeTask({ durationMinutes: 45 }),
    ];
    const data = deepFreeze(makeData({ tasks }));
    const snapshot = JSON.stringify(data);
    buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    buildPreview({ data, today: TUESDAY, assumeCompletion: false });
    buildPreview({ data, today: TUESDAY, assumeCompletion: true });
    expect(JSON.stringify(data)).toBe(snapshot);
    expect(data.completions).toHaveLength(0);
  });

  it('Modus A: Simulation setzt den Bonus im simulierten Stand zurück', () => {
    const overdue = makeTask({
      name: 'überfällig',
      importance: 'normal',
      dueDate: '2026-11-20',
      recurrence: { kind: 'interval', every: 3, unit: 'day' },
    });
    const preview = buildPreview({
      data: makeData({ tasks: [overdue] }),
      today: TUESDAY,
      assumeCompletion: true,
    });
    expect(preview[0]!.budgeted[0]!.priority).toBeGreaterThan(10);
    expect(preview[3]!.budgeted[0]!.priority).toBe(10); // neu fällig, kein alter Bonus
  });

  it('Prüffall 20: für morgen angezeigte Aufgabe heute erledigt → zählt heute', () => {
    const task = makeTask({ name: 'morgen', durationMinutes: 15, dueDate: WEDNESDAY });
    const data = completeTask(makeData({ tasks: [task] }), task.id, TUESDAY, testContext()).data;
    for (const assumeCompletion of [true, false]) {
      const preview = buildPreview({ data, today: TUESDAY, assumeCompletion });
      expect(preview[0]!.budget.consumed).toBe(15);
      expect(preview[1]!.budget.consumed).toBe(0);
      expect(names(preview[1]!.budgeted)).toEqual([]);
    }
    expect(data.tasks[0]!.dueDate).toBe('2026-12-15'); // Intervall beginnt heute
  });

  it('Prüffall 20: Kalenderaufgabe vorzeitig erledigt → vorgezogener Termin erfüllt', () => {
    const task = makeTask({ recurrence: { kind: 'weekdays', days: [5] }, dueDate: FRIDAY });
    const data = completeTask(makeData({ tasks: [task] }), task.id, THURSDAY, testContext()).data;
    expect(data.tasks[0]!.dueDate).toBe('2026-12-18');
  });

  it('Prüffall 21: einmalige Aufgabe für morgen heute erledigt → verschwindet in beiden Modi', () => {
    const once = makeTask({
      recurrence: { kind: 'once' },
      dueDate: WEDNESDAY,
      durationMinutes: 25,
    });
    const data = completeTask(makeData({ tasks: [once] }), once.id, TUESDAY, testContext()).data;
    for (const assumeCompletion of [true, false]) {
      const preview = buildPreview({ data, today: TUESDAY, assumeCompletion });
      expect(preview.every((day) => day.oneTime.length === 0)).toBe(true);
      expect(preview[0]!.budget.consumed).toBe(0);
    }
  });

  it('Prüffall 2: Raumaufgaben sind unabhängig', () => {
    const wohn = makeTask({ name: 'Staub wischen Wohnzimmer', areaId: 'wohn' });
    const bad = makeTask({ name: 'Staub wischen Bad', areaId: 'bad', durationMinutes: 5 });
    const data = completeTask(
      makeData({ tasks: [wohn, bad] }),
      wohn.id,
      TUESDAY,
      testContext(),
    ).data;
    expect(data.tasks.find((t) => t.id === bad.id)!.dueDate).toBe(TUESDAY);
    expect(names(planToday(data, TUESDAY).budgeted)).toEqual(['Staub wischen Bad']);
  });
});
