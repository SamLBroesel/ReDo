import { addInterval, isRecurring, nextDueDate, nextWeekdayOccurrenceAfter } from './recurrence';
import { MAX_STACK, type IsoDate, type Recurrence } from './types';

/**
 * Stapelnde Aufgaben (PLANUNGSREGELN.md §14).
 *
 * Eine stapelnde wiederkehrende Aufgabe verfällt nicht: Jeder verpasste
 * Wiederholungstermin bis zum betrachteten Tag ist ein weiterer offener
 * Durchgang. Die Anzahl wird – wie die Priorität – allein aus der offenen
 * Fälligkeit und dem betrachteten Tag berechnet. Es entstehen keine
 * zusätzlichen Aufgabendatensätze.
 *
 * Mit Höchstzahl verfallen die ältesten Durchgänge, die darüber hinausgehen.
 */

export interface StackingUnit {
  recurrence: Recurrence;
  stacking: boolean;
  stackMax: number | null;
}

/** Ob die Aufgabe tatsächlich stapelt (nur wiederkehrende Aufgaben). */
export function stacks(unit: StackingUnit): boolean {
  return unit.stacking && isRecurring(unit.recurrence);
}

/** Termin `index` (0 = offene Fälligkeit) der Wiederholungsfolge ab `dueDate`. */
function occurrences(recurrence: Recurrence, dueDate: IsoDate, until: IsoDate): IsoDate[] {
  const result: IsoDate[] = [dueDate];
  if (recurrence.kind === 'once') return result;
  let current = dueDate;
  for (let index = 1; ; index += 1) {
    const next =
      recurrence.kind === 'weekdays'
        ? nextWeekdayOccurrenceAfter(current, recurrence.days)
        : addInterval(dueDate, recurrence.every * index, recurrence.unit);
    if (next > until) return result;
    result.push(next);
    current = next;
  }
}

/**
 * Fälligkeiten aller am Tag `day` offenen Durchgänge, ältester zuerst.
 * Leer, wenn die Aufgabe an `day` noch nicht fällig ist. Ohne Stapeln höchstens
 * ein Durchgang.
 */
export function openIterationDueDates(
  unit: StackingUnit,
  dueDate: IsoDate,
  day: IsoDate,
): IsoDate[] {
  if (dueDate > day) return [];
  if (!stacks(unit)) return [dueDate];
  const all = occurrences(unit.recurrence, dueDate, day);
  const limit = Math.min(unit.stackMax ?? MAX_STACK, MAX_STACK);
  return all.length > limit ? all.slice(all.length - limit) : all;
}

/** Anzahl der am Tag `day` offenen Durchgänge (0 = noch nicht fällig). */
export function openIterations(unit: StackingUnit, dueDate: IsoDate, day: IsoDate): number {
  return openIterationDueDates(unit, dueDate, day).length;
}

/**
 * Neue Fälligkeit, nachdem am Tag `day` ein Durchgang erledigt oder weggeklickt
 * wurde. Sind mehrere Durchgänge offen, rückt die Fälligkeit auf den nächsten
 * offenen Durchgang; sonst gilt die normale Wiederholungsregel.
 */
export function dueDateAfterIteration(unit: StackingUnit, dueDate: IsoDate, day: IsoDate): IsoDate {
  const open = openIterationDueDates(unit, dueDate, day);
  if (open.length > 1) return open[1]!;
  return nextDueDate(unit.recurrence, open[0] ?? dueDate, day);
}
