import { describe, expect, it } from 'vitest';
import { dayNumber, dayParts, diffDays, isDayKey, keyOfDayNumber, monthOf, prevDay } from './dayMath';

describe('isDayKey', () => {
  it('accepts real dates', () => {
    expect(isDayKey('2026-12-25')).toBe(true);
    expect(isDayKey('2028-02-29')).toBe(true);
    expect(isDayKey('1999-01-01')).toBe(true);
  });
  it('rejects malformed and impossible dates', () => {
    for (const bad of ['', '2026-1-5', '2026-13-01', '2026-00-10', '2026-02-30', '2027-02-29', '2026-12-32',
      '2026-12-00', '26-12-25', '2026/12/25', '2026-12-25T00:00', ' 2026-12-25', 'today']) {
      expect(isDayKey(bad), bad).toBe(false);
    }
    expect(isDayKey(20261225)).toBe(false);
    expect(isDayKey(null)).toBe(false);
    expect(isDayKey(undefined)).toBe(false);
  });
});

describe('prevDay', () => {
  it('steps back inside a month', () => {
    expect(prevDay('2026-12-25')).toBe('2026-12-24');
  });
  it('crosses a month boundary', () => {
    expect(prevDay('2026-12-01')).toBe('2026-11-30');
    expect(prevDay('2026-05-01')).toBe('2026-04-30');
  });
  it('crosses a year boundary', () => {
    expect(prevDay('2027-01-01')).toBe('2026-12-31');
  });
  it('handles leap days', () => {
    expect(prevDay('2028-03-01')).toBe('2028-02-29');
    expect(prevDay('2028-02-29')).toBe('2028-02-28');
    expect(prevDay('2027-03-01')).toBe('2027-02-28');
    expect(prevDay('2100-03-01')).toBe('2100-02-28'); // 2100 is not a leap year
  });
});

describe('dayNumber and diffDays', () => {
  it('matches the reference vector shared with the kit', () => {
    expect(dayNumber('2026-12-25')).toBe(20812);
    expect(dayNumber('1970-01-01')).toBe(0);
  });
  it('round-trips', () => {
    for (const key of ['2026-12-25', '2028-02-29', '2027-01-01', '1970-01-01']) {
      expect(keyOfDayNumber(dayNumber(key))).toBe(key);
    }
  });
  it('diffs in whole days, signed', () => {
    expect(diffDays('2026-12-25', '2026-12-25')).toBe(0);
    expect(diffDays('2026-12-25', '2026-12-24')).toBe(1);
    expect(diffDays('2026-12-24', '2026-12-25')).toBe(-1);
    expect(diffDays('2027-01-02', '2026-12-25')).toBe(8);
    expect(diffDays('2028-03-01', '2028-02-28')).toBe(2);
  });
});

describe('monthOf and dayParts', () => {
  it('returns the month label', () => {
    expect(monthOf('2026-12-25')).toBe('2026-12');
    expect(monthOf('2027-01-03')).toBe('2027-01');
  });
  it('splits a key into calendar parts', () => {
    expect(dayParts('2026-12-05')).toEqual({ year: 2026, month: 12, day: 5 });
    expect(dayParts('nope')).toEqual({ year: 1970, month: 1, day: 1 });
  });
});
