import { addDays, addMonths, daysBetween, maxDate, weekdayOf } from './dates';
import type { IsoDate, Recurrence, Weekday } from './types';

/**
 * Wiederholungsregeln.
 *
 * - Intervall: nächster Termin = tatsächlicher Erledigungstag + Intervall.
 * - Wochentage: nächster regulärer Termin strikt nach dem späteren Datum von
 *   Erledigungstag und offener Fälligkeit. Damit erfüllt eine vorzeitige
 *   Erledigung den anvisierten Termin (Do erledigt → Freitag der Folgewoche),
 *   und nach verspäteter Erledigung gilt der nächste reguläre Termin
 *   (So erledigt → nächster Freitag).
 */

export function isRecurring(recurrence: Recurrence): boolean {
  return recurrence.kind !== 'once';
}

/** Erster Termin der Wochentagsregel strikt nach `after`. */
export function nextWeekdayOccurrenceAfter(after: IsoDate, days: readonly Weekday[]): IsoDate {
  if (days.length === 0) throw new Error('Wochentagsregel ohne Wochentage');
  for (let offset = 1; offset <= 7; offset += 1) {
    const candidate = addDays(after, offset);
    if (days.includes(weekdayOf(candidate))) return candidate;
  }
  throw new Error('Kein Wochentag gefunden');
}

/** Addiert ein Intervall zu einem Datum. */
export function addInterval(day: IsoDate, every: number, unit: 'day' | 'week' | 'month'): IsoDate {
  switch (unit) {
    case 'day':
      return addDays(day, every);
    case 'week':
      return addDays(day, every * 7);
    case 'month':
      return addMonths(day, every);
  }
}

/**
 * Nächste Fälligkeit einer wiederkehrenden Aufgabe nach tatsächlicher (oder in
 * der Vorschau simulierter) Erledigung am Tag `completionDay`.
 */
export function nextDueDate(
  recurrence: Recurrence,
  currentDueDate: IsoDate,
  completionDay: IsoDate,
): IsoDate {
  switch (recurrence.kind) {
    case 'once':
      throw new Error('Einmalige Aufgaben haben keine nächste Fälligkeit');
    case 'interval':
      return addInterval(completionDay, recurrence.every, recurrence.unit);
    case 'weekdays':
      return nextWeekdayOccurrenceAfter(maxDate(completionDay, currentDueDate), recurrence.days);
  }
}

/**
 * Anzahl verpasster Wiederholungszeitpunkte seit der offenen Fälligkeit bis
 * einschließlich `day` – ohne die offene Fälligkeit selbst. Grundlage für die
 * Prioritätsalterung; erzeugt keine zusätzlichen offenen Aufgaben.
 *
 * - Wochentage: reguläre Termine im Zeitraum (dueDate, day].
 * - Intervall: Anzahl vollständig verstrichener Intervalle seit dueDate.
 * - Einmalig: 0 (die Liegezeit wird über die Überfälligkeitstage bewertet).
 */
export function missedOccurrences(recurrence: Recurrence, dueDate: IsoDate, day: IsoDate): number {
  if (day <= dueDate) return 0;
  switch (recurrence.kind) {
    case 'once':
      return 0;
    case 'weekdays': {
      const span = daysBetween(dueDate, day);
      const fullWeeks = Math.floor(span / 7);
      let count = fullWeeks * recurrence.days.length;
      for (let offset = fullWeeks * 7 + 1; offset <= span; offset += 1) {
        if (recurrence.days.includes(weekdayOf(addDays(dueDate, offset)))) count += 1;
      }
      return count;
    }
    case 'interval': {
      if (recurrence.unit !== 'month') {
        const lengthDays = recurrence.every * (recurrence.unit === 'week' ? 7 : 1);
        return Math.floor(daysBetween(dueDate, day) / lengthDays);
      }
      let count = 0;
      let next = addInterval(dueDate, recurrence.every, recurrence.unit);
      while (next <= day) {
        count += 1;
        next = addInterval(dueDate, recurrence.every * (count + 1), recurrence.unit);
      }
      return count;
    }
  }
}
