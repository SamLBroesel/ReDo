import { budgetForDay } from './budget';
import { addDays, dayRange, weekdayOf } from './dates';
import type { BudgetSettings, Completion, IsoDate, Recurrence, Task, WorkPackage } from './types';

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

export interface ChartWeek {
  /** Montag der Kalenderwoche. */
  start: IsoDate;
  /** Sonntag der Kalenderwoche. */
  end: IsoDate;
  count: number;
  minutes: number;
  /** Wochensollzeit: Summe der Tagesbudgets Montag–Sonntag. */
  target: number;
  reached: boolean;
}

/**
 * Werte für das Wochen-Diagramm: die letzten `weeks` Kalenderwochen (Montag–Sonntag)
 * bis einschließlich der Woche von `today`, älteste zuerst. Die laufende Woche
 * ist noch nicht abgeschlossen, ihre Sollzeit gilt für die ganze Woche.
 */
export function chartWeeks(
  completions: readonly Completion[],
  budget: BudgetSettings,
  today: IsoDate,
  weeks: number,
): ChartWeek[] {
  const byDay = new Map(dailyStatistics(completions).map((stat) => [stat.day, stat]));
  const currentMonday = addDays(today, -(weekdayOf(today) - 1));
  return Array.from({ length: weeks }, (_, index) => {
    const start = addDays(currentMonday, -7 * (weeks - 1 - index));
    const days = dayRange(start, 7);
    let count = 0;
    let minutes = 0;
    let target = 0;
    for (const day of days) {
      const stat = byDay.get(day);
      count += stat?.count ?? 0;
      minutes += stat?.minutes ?? 0;
      target += budgetForDay(budget, day);
    }
    return {
      start,
      end: days[6]!,
      count,
      minutes,
      target,
      reached: minutes > 0 && minutes >= target,
    };
  });
}

export interface RollingAverage {
  /** Anzahl Tage im Fenster (normal 7). */
  days: number;
  /** Durchschnitt erledigter Minuten pro Tag. */
  average: number;
  /** Durchschnittliche Sollzeit pro Tag im selben Fenster. */
  targetAverage: number;
  /** average − targetAverage; positiv = über Soll. */
  difference: number;
}

/** Gleitender Durchschnitt der letzten `window` Tage bis einschließlich `today`. */
export function rollingAverage(
  completions: readonly Completion[],
  budget: BudgetSettings,
  today: IsoDate,
  window = 7,
): RollingAverage {
  const days = chartDays(completions, budget, today, window);
  const average = days.reduce((sum, d) => sum + d.minutes, 0) / window;
  const targetAverage = days.reduce((sum, d) => sum + d.target, 0) / window;
  return { days: window, average, targetAverage, difference: average - targetAverage };
}

/** Mittlere Monatslänge in Tagen (365 / 12) für die Wochenumrechnung. */
const DAYS_PER_MONTH = 365 / 12;

/** Wiederholungen pro Woche; einmalige Aufgaben ergeben 0. */
function occurrencesPerWeek(recurrence: Recurrence): number {
  switch (recurrence.kind) {
    case 'once':
      return 0;
    case 'weekdays':
      return recurrence.days.length;
    case 'interval': {
      const unitDays =
        recurrence.unit === 'day' ? 1 : recurrence.unit === 'week' ? 7 : DAYS_PER_MONTH;
      return 7 / (recurrence.every * unitDays);
    }
  }
}

export interface WeeklyDemand {
  /** Durchschnittlich nötige Minuten pro Woche für alle wiederkehrenden Einheiten. */
  minutesPerWeek: number;
  /** Verfügbare Minuten pro Woche laut Wochenprofil. */
  budgetPerWeek: number;
  /** budgetPerWeek − minutesPerWeek; negativ = Budget reicht im Schnitt nicht. */
  surplus: number;
  /** Anzahl berücksichtigter wiederkehrender Aufgaben bzw. Pakete. */
  units: number;
  enough: boolean;
}

/**
 * Durchschnittlicher Wochenbedarf aller wiederkehrenden Aufgaben und Arbeitspakete
 * (Dauer × Wiederholungen pro Woche; z. B. „alle 6 Monate“ ≈ 1/26 je Woche)
 * im Vergleich zum Wochenprofil. Einmalige Aufgaben zählen nicht. Stapelnde
 * Aufgaben werden wie normale gerechnet. Intervalle beginnen real erst nach
 * der Erledigung neu – der Wert ist deshalb eine Untergrenze des Rhythmus.
 */
export function weeklyDemand(
  tasks: readonly Task[],
  packages: readonly WorkPackage[],
  budget: BudgetSettings,
): WeeklyDemand {
  let minutesPerWeek = 0;
  let units = 0;
  for (const task of tasks) {
    if (task.packageId !== null) continue;
    const rate = occurrencesPerWeek(task.recurrence);
    if (rate === 0) continue;
    minutesPerWeek += rate * task.durationMinutes;
    units += 1;
  }
  for (const pkg of packages) {
    const rate = occurrencesPerWeek(pkg.recurrence);
    if (rate === 0) continue;
    const roundMinutes = tasks
      .filter((task) => task.packageId === pkg.id)
      .reduce((sum, task) => sum + task.durationMinutes, 0);
    minutesPerWeek += rate * roundMinutes;
    units += 1;
  }
  const budgetPerWeek = budget.weekly.reduce((sum, m) => sum + m, 0);
  const surplus = budgetPerWeek - minutesPerWeek;
  return { minutesPerWeek, budgetPerWeek, surplus, units, enough: surplus >= 0 };
}
