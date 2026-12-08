import { compareDates, daysBetween } from './dates';
import { missedOccurrences } from './recurrence';
import type { Importance, IsoDate, Task } from './types';

/**
 * Dynamische Priorität.
 *
 * Formel und Gewichte bestätigt am 8. Dezember 2026 (docs/PLANUNGSREGELN.md,
 * Abschnitt 5). Die Gewichte stehen ausschließlich in PRIORITY_WEIGHTS.
 *
 * Priorität = Basiswert + Überfälligkeitstage × perOverdueDay
 *           + verpasste Termine × perMissedOccurrence
 *
 * Der Überfälligkeitsbonus hängt nur von der offenen Fälligkeit ab. Nach einer
 * Erledigung gilt eine neue Fälligkeit, der alte Bonus ist damit automatisch
 * zurückgesetzt; nach Rückgängig gilt wieder die alte Fälligkeit.
 */
export const PRIORITY_WEIGHTS = {
  base: { normal: 10, important: 20, 'very-important': 30 } satisfies Record<Importance, number>,
  perOverdueDay: 1,
  perMissedOccurrence: 5,
} as const;

/** Überfälligkeitsbonus am Tag `day` (0, wenn nicht überfällig). */
export function overdueBonus(
  task: Pick<Task, 'recurrence'>,
  dueDate: IsoDate,
  day: IsoDate,
): number {
  const overdueDays = Math.max(0, daysBetween(dueDate, day));
  if (overdueDays === 0) return 0;
  return (
    overdueDays * PRIORITY_WEIGHTS.perOverdueDay +
    missedOccurrences(task.recurrence, dueDate, day) * PRIORITY_WEIGHTS.perMissedOccurrence
  );
}

/**
 * Berechnete Priorität einer Aufgabe mit (ggf. simulierter) offener Fälligkeit
 * `dueDate` am betrachteten Tag `day`. Rein funktional: gleiche Eingaben ergeben
 * immer dieselbe Priorität, unabhängig von App-Starts oder Neuberechnungen.
 */
export function computePriority(
  task: Pick<Task, 'importance' | 'recurrence'>,
  dueDate: IsoDate,
  day: IsoDate,
): number {
  return PRIORITY_WEIGHTS.base[task.importance] + overdueBonus(task, dueDate, day);
}

export interface RankedTask {
  task: Task;
  dueDate: IsoDate;
  priority: number;
}

/**
 * Stabile Sortierung: höhere Priorität zuerst, dann früher fällig, dann früher
 * angelegt, zuletzt nach ID (deterministisch).
 */
export function compareRanked(a: RankedTask, b: RankedTask): number {
  if (a.priority !== b.priority) return b.priority - a.priority;
  const byDue = compareDates(a.dueDate, b.dueDate);
  if (byDue !== 0) return byDue;
  if (a.task.createdAt !== b.task.createdAt) return a.task.createdAt < b.task.createdAt ? -1 : 1;
  return a.task.id < b.task.id ? -1 : a.task.id > b.task.id ? 1 : 0;
}
