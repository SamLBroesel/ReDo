import { daysBetween, formatRelativeDay, weekdayShort } from '../domain/dates';
import type { Importance, IsoDate, Recurrence } from '../domain/types';

export function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} Min.`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} Std.` : `${hours} Std. ${rest} Min.`;
}

/**
 * Ausgeschriebene Dauer, z. B. „2 Stunden und 30 Minuten“ oder
 * „1 Tag, 2 Stunden und 5 Minuten“. Ein Tag zählt hier als 24 Stunden.
 */
export function durationText(minutes: number): string {
  const total = Math.max(0, Math.round(minutes));
  const days = Math.floor(total / 1440);
  const hours = Math.floor((total % 1440) / 60);
  const mins = total % 60;
  const parts: string[] = [];
  if (days > 0) parts.push(days === 1 ? '1 Tag' : `${days} Tage`);
  if (hours > 0) parts.push(hours === 1 ? '1 Stunde' : `${hours} Stunden`);
  if (mins > 0 || parts.length === 0) parts.push(mins === 1 ? '1 Minute' : `${mins} Minuten`);
  if (parts.length === 1) return parts[0] as string;
  return `${parts.slice(0, -1).join(', ')} und ${parts[parts.length - 1]}`;
}

export const IMPORTANCE_LABEL: Record<Importance, string> = {
  normal: 'normal',
  important: 'wichtig',
  'very-important': 'sehr wichtig',
};

const UNIT_LABEL = {
  day: ['Tag', 'Tage'],
  week: ['Woche', 'Wochen'],
  month: ['Monat', 'Monate'],
} as const;

export function recurrenceLabel(recurrence: Recurrence): string {
  switch (recurrence.kind) {
    case 'once':
      return 'Einmalig';
    case 'interval': {
      const [singular, plural] = UNIT_LABEL[recurrence.unit];
      if (recurrence.every === 1) {
        return recurrence.unit === 'week'
          ? 'Wiederholen: jede Woche'
          : `Wiederholen: jeden ${singular === 'Tag' ? 'Tag' : 'Monat'}`;
      }
      return `Wiederholen: alle ${recurrence.every} ${plural}`;
    }
    case 'weekdays':
      return recurrence.days.length === 7
        ? 'Wiederholen: täglich (Mo–So)'
        : `Wiederholen: ${recurrence.days.map(weekdayShort).join(', ')}`;
  }
}

/** Fälligkeitstext relativ zum betrachteten Tag. */
export function dueLabel(dueDate: IsoDate, day: IsoDate): string {
  const diff = daysBetween(dueDate, day);
  if (diff > 1) return `seit ${diff} Tagen fällig`;
  if (diff === 1) return 'seit gestern fällig';
  if (diff === 0) return 'heute fällig';
  return `fällig ${formatRelativeDay(dueDate, day)}`;
}

export function countLabel(count: number, singular: string, plural: string): string {
  return `${count} ${count === 1 ? singular : plural}`;
}
