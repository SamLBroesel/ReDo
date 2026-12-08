import type { Completion, IsoDate } from './types';

export interface DayStatistic {
  day: IsoDate;
  count: number;
  /** Summe der beim Abhaken festgehaltenen geschätzten Minuten. */
  minutes: number;
  /** Davon wiederkehrende Aufgaben (budgetrelevant). */
  routineMinutes: number;
  /** Davon einmalige Aufgaben (nicht budgetrelevant). */
  oneTimeMinutes: number;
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
      routineMinutes: 0,
      oneTimeMinutes: 0,
    };
    entry.count += 1;
    entry.minutes += completion.minutes;
    if (completion.countsTowardBudget) entry.routineMinutes += completion.minutes;
    else entry.oneTimeMinutes += completion.minutes;
    byDay.set(completion.day, entry);
  }
  return [...byDay.values()].sort((a, b) => (a.day < b.day ? 1 : a.day > b.day ? -1 : 0));
}
