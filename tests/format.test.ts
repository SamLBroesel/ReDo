import { describe, expect, it } from 'vitest';
import { durationText } from '../src/ui/format';

describe('durationText', () => {
  it('Minuten, Stunden und Tage ausgeschrieben', () => {
    expect(durationText(1)).toBe('1 Minute');
    expect(durationText(45)).toBe('45 Minuten');
    expect(durationText(60)).toBe('1 Stunde');
    expect(durationText(150)).toBe('2 Stunden und 30 Minuten');
    expect(durationText(1440)).toBe('1 Tag');
    expect(durationText(1440 + 125)).toBe('1 Tag, 2 Stunden und 5 Minuten');
    expect(durationText(2 * 1440 + 60)).toBe('2 Tage und 1 Stunde');
    expect(durationText(0)).toBe('0 Minuten');
  });
});
