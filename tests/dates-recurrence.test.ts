import { describe, expect, it } from 'vitest';
import {
  addDays,
  addMonths,
  daysBetween,
  isIsoDate,
  localToday,
  weekdayOf,
} from '../src/domain/dates';
import { missedOccurrences, nextDueDate } from '../src/domain/recurrence';
import type { Recurrence } from '../src/domain/types';
import { FRIDAY, SUNDAY, THURSDAY, TUESDAY } from './helpers';

describe('Datumsrechnung ohne Uhrzeit', () => {
  it('erkennt gültige und ungültige Kalendertage', () => {
    expect(isIsoDate('2026-12-08')).toBe(true);
    expect(isIsoDate('2026-02-30')).toBe(false);
    expect(isIsoDate('2026-2-3')).toBe(false);
    expect(isIsoDate(20261208)).toBe(false);
  });

  it('verschiebt bei Sommerzeitwechsel keinen Tag', () => {
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(daysBetween('2026-03-28', '2026-03-30')).toBe(2);
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
  });

  it('liefert den lokalen Kalendertag, nicht den UTC-Tag', () => {
    // 23:30 Ortszeit – unabhängig von der Zeitzone der Testmaschine
    expect(localToday(new Date(2026, 11, 8, 23, 30))).toBe('2026-12-08');
    expect(localToday(new Date(2026, 11, 9, 0, 15))).toBe('2026-12-09');
  });

  it('begrenzt Monatsintervalle auf das Monatsende', () => {
    expect(addMonths('2026-01-31', 1)).toBe('2026-02-28');
    expect(addMonths('2028-01-31', 1)).toBe('2028-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-03-31', 12)).toBe('2027-03-31');
  });

  it('bestimmt ISO-Wochentage', () => {
    expect(weekdayOf(TUESDAY)).toBe(2);
    expect(weekdayOf(FRIDAY)).toBe(5);
    expect(weekdayOf(SUNDAY)).toBe(7);
  });
});

describe('Wiederholung (Prüffälle 5, 20, 30)', () => {
  const friday: Recurrence = { kind: 'weekdays', days: [5] };

  it('Intervall: nächste Fälligkeit ab tatsächlicher Erledigung', () => {
    const weekly: Recurrence = { kind: 'interval', every: 7, unit: 'day' };
    // zwei Tage verspätet erledigt → Rhythmus verschiebt sich
    expect(nextDueDate(weekly, '2026-12-06', TUESDAY)).toBe('2026-12-15');
    // vorzeitig erledigt → Rhythmus beginnt heute
    expect(nextDueDate(weekly, '2026-12-12', TUESDAY)).toBe('2026-12-15');
    expect(nextDueDate({ kind: 'interval', every: 2, unit: 'week' }, TUESDAY, TUESDAY)).toBe(
      '2026-12-22',
    );
    expect(
      nextDueDate({ kind: 'interval', every: 1, unit: 'month' }, '2027-01-31', '2027-01-31'),
    ).toBe('2027-02-28');
  });

  it('Freitagsaufgabe am Donnerstag erledigt → Freitag der Folgewoche', () => {
    expect(nextDueDate(friday, FRIDAY, THURSDAY)).toBe('2026-12-18');
  });

  it('Freitagsaufgabe erst am Sonntag erledigt → nächster regulärer Freitag', () => {
    expect(nextDueDate(friday, FRIDAY, SUNDAY)).toBe('2026-12-18');
  });

  it('Freitagsaufgabe am Freitag erledigt → nächster Freitag', () => {
    expect(nextDueDate(friday, FRIDAY, FRIDAY)).toBe('2026-12-18');
  });

  it('nach mehreren verpassten Freitagen gilt der nächste reguläre Freitag', () => {
    expect(nextDueDate(friday, '2026-11-27', TUESDAY)).toBe(FRIDAY);
  });

  it('Montag und Donnerstag', () => {
    const monThu: Recurrence = { kind: 'weekdays', days: [1, 4] };
    expect(nextDueDate(monThu, '2026-12-07', TUESDAY)).toBe(THURSDAY);
    expect(nextDueDate(monThu, THURSDAY, THURSDAY)).toBe('2026-12-14');
    expect(missedOccurrences(monThu, '2026-11-30', TUESDAY)).toBe(2); // Do 03.12., Mo 07.12.
  });

  it('zählt verpasste Termine, ohne Kopien zu erzeugen', () => {
    expect(missedOccurrences(friday, '2026-11-27', TUESDAY)).toBe(1);
    expect(missedOccurrences(friday, '2026-11-20', TUESDAY)).toBe(2);
    expect(missedOccurrences(friday, TUESDAY, TUESDAY)).toBe(0);
    expect(
      missedOccurrences({ kind: 'interval', every: 3, unit: 'day' }, '2026-12-01', TUESDAY),
    ).toBe(2);
    expect(
      missedOccurrences({ kind: 'interval', every: 1, unit: 'month' }, '2026-10-31', TUESDAY),
    ).toBe(1);
    expect(missedOccurrences({ kind: 'once' }, '2026-11-01', TUESDAY)).toBe(0);
  });
});
