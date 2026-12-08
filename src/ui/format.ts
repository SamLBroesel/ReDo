import { daysBetween, formatRelativeDay, weekdayShort } from '../domain/dates';
import type { Importance, IsoDate, Recurrence } from '../domain/types';

export function minutesLabel(minutes: number): string {
  if (minutes < 60) return `${minutes} Min.`;
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest === 0 ? `${hours} Std.` : `${hours} Std. ${rest} Min.`;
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
