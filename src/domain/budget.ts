import { weekdayOf } from './dates';
import type { BudgetSettings, Completion, IsoDate } from './types';

/** Budget eines Tages: Tagesausnahme vor Wochenprofil. */
export function budgetForDay(budget: BudgetSettings, day: IsoDate): number {
  const exception = budget.exceptions[day];
  if (exception !== undefined) return exception;
  return budget.weekly[weekdayOf(day) - 1] ?? 0;
}

/**
 * Durch tatsächliche Erledigungen am Tag `day` verbrauchte Minuten. Jede
 * Erledigung zählt genau einmal mit ihren festgehaltenen Minuten; einmalige
 * Aufgaben belasten das Budget nicht. Erledigungen gelöschter Aufgaben zählen weiter.
 */
export function consumedMinutes(completions: readonly Completion[], day: IsoDate): number {
  let sum = 0;
  for (const completion of completions) {
    if (completion.day === day && completion.countsTowardBudget && !completion.skipped) {
      sum += completion.minutes;
    }
  }
  return sum;
}

export interface BudgetStatus {
  budget: number;
  consumed: number;
  /** Für die automatische Auswahl verfügbare Restzeit, nie negativ. */
  available: number;
  /** Überschreitung durch bewusstes manuelles Erledigen. */
  overrun: number;
}

export function budgetStatus(budget: number, consumed: number): BudgetStatus {
  return {
    budget,
    consumed,
    available: Math.max(0, budget - consumed),
    overrun: Math.max(0, consumed - budget),
  };
}
