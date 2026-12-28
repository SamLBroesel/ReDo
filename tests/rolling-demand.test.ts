import { describe, expect, it } from 'vitest';
import { rollingAverage, weeklyDemand } from '../src/domain/statistics';
import { createEmptyData } from '../src/domain/types';
import { makeTask } from './helpers';

describe('Wochenstatistik', () => {
  it('rechnet Wochenbedarf je Rhythmus um', () => {
    const budget = { weekly: [30, 30, 30, 30, 30, 30, 30], exceptions: {} };
    const tasks = [
      makeTask({ durationMinutes: 10, recurrence: { kind: 'weekdays', days: [1, 4] } }),
      makeTask({ durationMinutes: 60, recurrence: { kind: 'interval', every: 6, unit: 'month' } }),
      makeTask({ durationMinutes: 99, recurrence: { kind: 'once' } }),
    ];
    const d = weeklyDemand(tasks, [], budget);
    expect(d.minutesPerWeek).toBeCloseTo(20 + 60 / 26.07, 1);
    expect(d.budgetPerWeek).toBe(210);
    expect(d.enough).toBe(true);
    expect(d.units).toBe(2);
  });

  it('meldet unzureichendes Budget', () => {
    const budget = { weekly: [0, 0, 0, 0, 0, 0, 5], exceptions: {} };
    const t = makeTask({
      durationMinutes: 10,
      recurrence: { kind: 'interval', every: 1, unit: 'day' },
    });
    expect(weeklyDemand([t], [], budget).enough).toBe(false);
  });

  it('bildet den 7-Tage-Durchschnitt gegen Soll', () => {
    const data = createEmptyData();
    data.budget.weekly = [10, 10, 10, 10, 10, 10, 10];
    const r = rollingAverage([], data.budget, '2026-12-28', 7);
    expect(r.average).toBe(0);
    expect(r.targetAverage).toBe(10);
    expect(r.difference).toBe(-10);
  });
});
