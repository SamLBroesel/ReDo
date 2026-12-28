import { describe, expect, it } from 'vitest';
import { consumedMinutes } from '../src/domain/budget';
import {
  completeTask,
  createPackage,
  deletePackage,
  setBudgetException,
  undoCompletion,
  updatePackage,
  type PackageInput,
} from '../src/domain/operations';
import { buildPreview, itemName, planToday } from '../src/domain/planner';
import { chartDays, chartWeeks } from '../src/domain/statistics';
import type { AppData, WorkPackage } from '../src/domain/types';
import { createBackup, parseBackup, serializeBackup } from '../src/storage/backup';
import { normalizePackage } from '../src/storage/repository';
import { TUESDAY, WEDNESDAY, makeData, makeTask, testContext } from './helpers';

const moving: PackageInput = {
  name: 'Umzugskartons',
  importance: 'normal',
  recurrence: { kind: 'once' },
  dueDate: TUESDAY,
  countsTowardBudget: true,
};

/** Einmaliges Paket mit zwei Aufgaben (20 + 15 Minuten). */
function withPackage(input: PackageInput, budget = 60): { data: AppData; id: string } {
  const created = createPackage(makeData({}, budget), input, testContext('p'));
  const id = created.package.id;
  const data: AppData = {
    ...created.data,
    tasks: [
      makeTask({ id: 'a', name: 'Packen', durationMinutes: 20, packageId: id }),
      makeTask({
        id: 'b',
        name: 'Tragen',
        durationMinutes: 15,
        packageId: id,
        createdAt: '2026-12-02T00:00:00.000Z',
      }),
    ],
  };
  return { data, id };
}

describe('Einmalige Arbeitspakete im Zeitbudget', () => {
  it('neues einmaliges Paket zählt standardmäßig zum Budget und wird eingeplant', () => {
    const { data } = withPackage(moving);
    expect(data.packages[0]!.countsTowardBudget).toBe(true);
    const plan = planToday(data, TUESDAY);
    expect(plan.budgeted.map(itemName)).toEqual(['Umzugskartons']);
    expect(plan.oneTime).toEqual([]);
    expect(plan.budgetedMinutes).toBe(35);
  });

  it('passt das Paket nicht ganz ins Budget, steht es unter „Weitere fällige Aufgaben“', () => {
    const { data } = withPackage(moving, 30);
    const plan = planToday(data, TUESDAY);
    expect(plan.budgeted).toEqual([]);
    expect(plan.furtherDue.map(itemName)).toEqual(['Umzugskartons']);
  });

  it('Abhaken einer Paketaufgabe verbraucht Budget; Rückgängig korrigiert es', () => {
    const { data } = withPackage(moving);
    const ctx = testContext('c');
    const done = completeTask(data, 'a', TUESDAY, ctx);
    expect(done.completion.countsTowardBudget).toBe(true);
    expect(consumedMinutes(done.data.completions, TUESDAY)).toBe(20);
    const undone = undoCompletion(done.data, done.completion.id, ctx).data;
    expect(consumedMinutes(undone.completions, TUESDAY)).toBe(0);
  });

  it('ohne Budget: zusätzlich sichtbar, kein Budgetverbrauch (bisheriges Verhalten)', () => {
    const { data } = withPackage({ ...moving, countsTowardBudget: false }, 0);
    const plan = planToday(data, TUESDAY);
    expect(plan.oneTime.map(itemName)).toEqual(['Umzugskartons']);
    const done = completeTask(data, 'a', TUESDAY, testContext('c'));
    expect(done.completion.countsTowardBudget).toBe(false);
  });

  it('wiederkehrende Pakete zählen immer zum Budget', () => {
    const { data, id } = withPackage({
      ...moving,
      recurrence: { kind: 'interval', every: 1, unit: 'week' },
      countsTowardBudget: false,
    });
    expect(data.packages[0]!.countsTowardBudget).toBe(true);
    const updated = updatePackage(
      data,
      id,
      { ...moving, countsTowardBudget: false },
      testContext(),
    );
    expect(updated.data.packages[0]!.countsTowardBudget).toBe(false);
  });

  it('Vorschau mit Erledigungsannahme: eingeplantes einmaliges Paket gilt danach als erledigt', () => {
    const { data } = withPackage(moving);
    const preview = buildPreview({ data, today: TUESDAY, assumeCompletion: true, days: 2 });
    expect(preview[0]!.budgeted.map(itemName)).toEqual(['Umzugskartons']);
    expect(preview[1]!.budgeted).toEqual([]);
    // Nicht eingeplant (Budget 0 heute) → bleibt für morgen offen.
    const tight = setBudgetException(data, TUESDAY, 0).data;
    const later = buildPreview({ data: tight, today: TUESDAY, assumeCompletion: true, days: 2 });
    expect(later[0]!.furtherDue.map(itemName)).toEqual(['Umzugskartons']);
    expect(later[1]!.day).toBe(WEDNESDAY);
    expect(later[1]!.budgeted.map(itemName)).toEqual(['Umzugskartons']);
  });

  it('Auflösen übernimmt den Budgetbezug des Pakets in die Aufgaben', () => {
    const { data, id } = withPackage(moving);
    const after = deletePackage(data, id, testContext()).data;
    expect(after.tasks.every((task) => task.countsTowardBudget)).toBe(true);
  });

  it('Bestand: einmalige Pakete ohne Feld behalten „kein Budget“', () => {
    const legacy = (workPackage: WorkPackage) => {
      const copy: Partial<WorkPackage> = { ...workPackage };
      delete copy.countsTowardBudget;
      return normalizePackage(copy as WorkPackage);
    };
    const { data } = withPackage(moving);
    const once = data.packages[0]!;
    expect(legacy(once).countsTowardBudget).toBe(false);
    expect(
      legacy({ ...once, recurrence: { kind: 'interval', every: 1, unit: 'week' } })
        .countsTowardBudget,
    ).toBe(true);
  });

  it('Sicherung Format 6 wird mit bisherigem Verhalten übernommen; Fehler werden erkannt', () => {
    const { data } = withPackage(moving);
    const backup = JSON.parse(serializeBackup(createBackup(data, '2026-12-08T10:00:00.000Z')));
    backup.formatVersion = 6;
    delete backup.data.packages[0].countsTowardBudget;
    const parsed = parseBackup(JSON.stringify(backup));
    expect(parsed.ok && parsed.data.packages[0]!.countsTowardBudget).toBe(false);

    const current = createBackup(data, '2026-12-08T10:00:00.000Z');
    const roundTrip = parseBackup(serializeBackup(current));
    expect(roundTrip.ok && roundTrip.data.packages[0]!.countsTowardBudget).toBe(true);

    const broken = structuredClone(current);
    broken.data.packages[0]!.recurrence = { kind: 'interval', every: 1, unit: 'week' };
    broken.data.packages[0]!.countsTowardBudget = false;
    expect(parseBackup(JSON.stringify(broken)).ok).toBe(false);
  });
});

describe('Statistik-Diagramm', () => {
  it('liefert 14 Tage mit Gesamtzeit, Sollzeit und Erreichen', () => {
    let data = makeData({
      tasks: [
        makeTask({ id: 'w', durationMinutes: 50 }),
        makeTask({ id: 'e', durationMinutes: 30, recurrence: { kind: 'once' } }),
      ],
    });
    const ctx = testContext('c');
    data = completeTask(data, 'w', TUESDAY, ctx).data;
    data = completeTask(data, 'e', TUESDAY, ctx).data;
    const days = chartDays(data.completions, data.budget, TUESDAY, 14);
    expect(days).toHaveLength(14);
    expect(days[0]!.day).toBe('2026-11-25');
    const today = days[13]!;
    // Gesamtzeit inklusive einmaliger Aufgabe ohne Budget: 50 + 30 > 60.
    expect(today).toMatchObject({ day: TUESDAY, count: 2, minutes: 80, target: 60 });
    expect(today.reached).toBe(true);
    expect(days[12]).toMatchObject({ minutes: 0, reached: false });
  });

  it('genau die Sollzeit gilt als erreicht; darunter nicht; Tagesausnahme gilt als Sollzeit', () => {
    let data = makeData({ tasks: [makeTask({ id: 'w', durationMinutes: 60 })] });
    data = completeTask(data, 'w', TUESDAY, testContext('c')).data;
    expect(chartDays(data.completions, data.budget, TUESDAY, 1)[0]!.reached).toBe(true);
    data = setBudgetException(data, TUESDAY, 75).data;
    expect(chartDays(data.completions, data.budget, TUESDAY, 1)[0]).toMatchObject({
      target: 75,
      reached: false,
    });
  });

  it('ohne Erledigung ist auch Sollzeit 0 nicht erreicht', () => {
    const data = setBudgetException(makeData(), TUESDAY, 0).data;
    expect(chartDays(data.completions, data.budget, TUESDAY, 1)[0]!.reached).toBe(false);
  });
});

describe('Wochen-Diagramm', () => {
  it('liefert Kalenderwochen Montag–Sonntag, älteste zuerst, mit Wochensollzeit', () => {
    const data = makeData();
    const weeks = chartWeeks(data.completions, data.budget, TUESDAY, 3);
    expect(weeks).toHaveLength(3);
    expect(weeks[2]!.start <= TUESDAY && TUESDAY <= weeks[2]!.end).toBe(true);
    expect(weeks[0]!.end < weeks[1]!.start).toBe(true);
    const expected = data.budget.weekly.reduce((sum, m) => sum + m, 0);
    expect(weeks[2]!.target).toBe(expected);
  });
});
