import type { IsoDate, Weekday } from './types';

/**
 * Datumsrechnung ohne Uhrzeit.
 *
 * Intern wird jeder Kalendertag als UTC-Mitternacht dargestellt. Dadurch
 * verschieben Sommerzeitwechsel oder die Zeitzone des Geräts keine Tage.
 * Nur `localToday` liest die lokale Uhr des Geräts – der „heutige“ Tag ist
 * der lokale Kalendertag.
 */

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

export function isIsoDate(value: unknown): value is IsoDate {
  if (typeof value !== 'string') return false;
  const match = ISO_DATE.exec(value);
  if (!match) return false;
  const [, y, m, d] = match;
  const date = new Date(Date.UTC(Number(y), Number(m) - 1, Number(d)));
  return (
    date.getUTCFullYear() === Number(y) &&
    date.getUTCMonth() === Number(m) - 1 &&
    date.getUTCDate() === Number(d)
  );
}

function toUtc(day: IsoDate): Date {
  const match = ISO_DATE.exec(day);
  if (!match) throw new Error(`Ungültiges Datum: ${day}`);
  return new Date(Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])));
}

function fromUtc(date: Date): IsoDate {
  const y = String(date.getUTCFullYear()).padStart(4, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  const d = String(date.getUTCDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

/** Lokaler Kalendertag des Geräts für den angegebenen Zeitpunkt. */
export function localToday(now: Date = new Date()): IsoDate {
  const y = String(now.getFullYear()).padStart(4, '0');
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function addDays(day: IsoDate, days: number): IsoDate {
  const date = toUtc(day);
  date.setUTCDate(date.getUTCDate() + days);
  return fromUtc(date);
}

/**
 * Addiert Monate. Existiert der Tag im Zielmonat nicht, gilt der letzte Tag
 * des Zielmonats (31.01. + 1 Monat = 28./29.02.). Annahme, siehe IMPLEMENTIERUNGSANNAHMEN.md.
 */
export function addMonths(day: IsoDate, months: number): IsoDate {
  const date = toUtc(day);
  const targetMonthIndex = date.getUTCMonth() + months;
  const year = date.getUTCFullYear() + Math.floor(targetMonthIndex / 12);
  const month = ((targetMonthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(year, month + 1, 0)).getUTCDate();
  return fromUtc(new Date(Date.UTC(year, month, Math.min(date.getUTCDate(), lastDay))));
}

/** Anzahl Kalendertage von `from` bis `to` (negativ, wenn `to` früher liegt). */
export function daysBetween(from: IsoDate, to: IsoDate): number {
  return Math.round((toUtc(to).getTime() - toUtc(from).getTime()) / MS_PER_DAY);
}

export function compareDates(a: IsoDate, b: IsoDate): number {
  return a < b ? -1 : a > b ? 1 : 0;
}

export function maxDate(a: IsoDate, b: IsoDate): IsoDate {
  return a >= b ? a : b;
}

/** ISO-Wochentag (1 = Montag … 7 = Sonntag). */
export function weekdayOf(day: IsoDate): Weekday {
  const jsDay = toUtc(day).getUTCDay(); // 0 = Sonntag
  return (jsDay === 0 ? 7 : jsDay) as Weekday;
}

/** Fortlaufende Liste von `count` Tagen ab `start`. */
export function dayRange(start: IsoDate, count: number): IsoDate[] {
  return Array.from({ length: count }, (_, index) => addDays(start, index));
}

const WEEKDAY_NAMES = [
  'Montag',
  'Dienstag',
  'Mittwoch',
  'Donnerstag',
  'Freitag',
  'Samstag',
  'Sonntag',
];
const WEEKDAY_SHORT = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
const MONTH_SHORT = [
  'Jan.',
  'Feb.',
  'März',
  'Apr.',
  'Mai',
  'Juni',
  'Juli',
  'Aug.',
  'Sept.',
  'Okt.',
  'Nov.',
  'Dez.',
];

export function weekdayName(weekday: Weekday): string {
  return WEEKDAY_NAMES[weekday - 1] ?? '';
}

export function weekdayShort(weekday: Weekday): string {
  return WEEKDAY_SHORT[weekday - 1] ?? '';
}

/** „Fr., 11. Dez.“ */
export function formatShortDate(day: IsoDate): string {
  const date = toUtc(day);
  return `${weekdayShort(weekdayOf(day))}., ${date.getUTCDate()}. ${MONTH_SHORT[date.getUTCMonth()]}`;
}

/** „Freitag, 11.12.2026“ */
export function formatLongDate(day: IsoDate): string {
  const date = toUtc(day);
  const d = String(date.getUTCDate()).padStart(2, '0');
  const m = String(date.getUTCMonth() + 1).padStart(2, '0');
  return `${weekdayName(weekdayOf(day))}, ${d}.${m}.${date.getUTCFullYear()}`;
}

/** Relative Bezeichnung: heute, morgen, gestern oder Kurzdatum. */
export function formatRelativeDay(day: IsoDate, today: IsoDate): string {
  const diff = daysBetween(today, day);
  if (diff === 0) return 'heute';
  if (diff === 1) return 'morgen';
  if (diff === -1) return 'gestern';
  return formatShortDate(day);
}
