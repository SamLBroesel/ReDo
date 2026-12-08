import { budgetForDay } from './budget';
import { addDays, dayRange } from './dates';
import type { BudgetSettings, Completion, IsoDate } from './types';

export interface DayStatistic {
  day: IsoDate;
  count: number;
  /** Summe der beim Abhaken festgehaltenen geschätzten Minuten. */
  minutes: number;
  /** Davon budgetrelevant (wiederkehrende und einmalige mit Budget). */
  budgetMinutes: number;
  /** Davon außerhalb des Budgets (einmalige ohne Budget). */
  extraMinutes: number;
}

/**
 * Tagesstatistik aus tatsächlichen Erledigungen, gruppiert nach tatsächlichem
 * Erledigungstag, neueste zuerst. Simulierte Erledigungen existieren nicht als
 * Datensätze und können daher nicht mitgezählt werden. Weggeklickte Termine
 * („nicht nötig“) sind keine Erledigungen und zählen nicht.
 */
export function dailyStatistics(completions: readonly Completion[]): DayStatistic[] {
  const byDay = new Map<IsoDate, DayStatistic>();
  for (const completion of completions) {
    if (completion.skipped) continue;
    const entry = byDay.get(completion.day) ?? {
      day: completion.day,
      count: 0,
      minutes: 0,
      budgetMinutes: 0,
      extraMinutes: 0,
    };
    entry.count += 1;
    entry.minutes += completion.minutes;
    if (completion.countsTowardBudget) entry.budgetMinutes += completion.minutes;
    else entry.extraMinutes += completion.minutes;
    byDay.set(completion.day, entry);
  }
  return [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}

export interface ChartDay {
  day: IsoDate;
  count: number;
  /** Gesamtzeit: alle beim Abhaken festgehaltenen Minuten des Tages. */
  minutes: number;
  /** Sollzeit: Tagesbudget nach heutigem Wochenprofil bzw. Tagesausnahme. */
  target: number;
  /** Sollzeit erreicht oder überschritten (mindestens eine Erledigung vorausgesetzt). */
  reached: boolean;
}

/**
 * Werte für das Statistik-Diagramm: die letzten `days` Tage bis einschließlich
 * `today`, älteste zuerst. Tage ohne Erledigung haben 0 Minuten.
 */
export function chartDays(
  completions: readonly Completion[],
  budget: BudgetSettings,
  today: IsoDate,
  days: number,
): ChartDay[] {
  const byDay = new Map(dailyStatistics(completions).map((stat) => [stat.day, stat]));
  return dayRange(addDays(today, -(days - 1)), days).map((day) => {
    const stat = byDay.get(day);
    const minutes = stat?.minutes ?? 0;
    const target = budgetForDay(budget, day);
    return {
      day,
      count: stat?.count ?? 0,
      minutes,
      target,
      reached: minutes > 0 && minutes >= target,
    };
  });
}
