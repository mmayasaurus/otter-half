import { describe, expect, it } from 'vitest';
import {
  addDays, dayRange, diffDays, formatLong, formatShort, isLocalDay, mondayOf, nextWeekday, weekdayName, weekdayOf,
} from './dates';

describe('addDays', () => {
  it('steps forward and back', () => {
    expect(addDays('2026-12-25', 1)).toBe('2026-12-26');
    expect(addDays('2026-12-25', -1)).toBe('2026-12-24');
    expect(addDays('2026-12-25', 0)).toBe('2026-12-25');
  });

  it('crosses a month end, a year end and a leap day', () => {
    expect(addDays('2026-01-31', 1)).toBe('2026-02-01');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2026-03-01', -1)).toBe('2026-02-28');
  });

  it('is not disturbed by a daylight-saving change in any zone', () => {
    // European and North American clock changes in 2026: every step is still exactly one calendar day.
    expect(addDays('2026-03-28', 1)).toBe('2026-03-29');
    expect(addDays('2026-03-29', 1)).toBe('2026-03-30');
    expect(addDays('2026-10-24', 2)).toBe('2026-10-26');
    expect(addDays('2026-03-07', 2)).toBe('2026-03-09');
    expect(addDays('2026-11-01', 1)).toBe('2026-11-02');
    expect(diffDays('2026-03-28', '2026-03-30')).toBe(2);
  });

  it('handles long spans', () => {
    expect(addDays('2026-01-01', 365)).toBe('2027-01-01');
    expect(addDays('2026-06-15', -55)).toBe('2026-04-21');
  });
});

describe('diffDays', () => {
  it('counts calendar days, signed', () => {
    expect(diffDays('2026-12-24', '2026-12-25')).toBe(1);
    expect(diffDays('2026-12-25', '2026-12-24')).toBe(-1);
    expect(diffDays('2026-01-01', '2026-12-31')).toBe(364);
  });
});

describe('weekdays', () => {
  it('uses JavaScript day numbers', () => {
    expect(weekdayOf('2026-12-25')).toBe(5); // a Friday
    expect(weekdayOf('2026-12-27')).toBe(0);
    expect(weekdayName('2026-12-28')).toBe('Monday');
  });

  it('finds the next scheduled weekday strictly after the day', () => {
    expect(nextWeekday('2026-12-25', [1, 3, 5])).toBe('2026-12-28');
    expect(nextWeekday('2026-12-25', [5])).toBe('2027-01-01');
    expect(nextWeekday('2026-12-25', [6])).toBe('2026-12-26');
    expect(nextWeekday('2026-12-25', [])).toBeNull();
    expect(nextWeekday('2026-12-25', [9, -1])).toBeNull();
  });

  it('finds the Monday of a week', () => {
    expect(mondayOf('2026-12-25')).toBe('2026-12-21');
    expect(mondayOf('2026-12-21')).toBe('2026-12-21');
    expect(mondayOf('2026-12-27')).toBe('2026-12-21');
  });
});

describe('formatting and validation', () => {
  it('formats long and short', () => {
    expect(formatLong('2027-01-14')).toBe('Thursday 14 January');
    expect(formatShort('2027-01-14')).toBe('14 Jan');
    expect(formatShort('2027-01-14', '2027-12-26')).toBe('14 Jan');
    expect(formatShort('2027-12-01', '2026-12-26')).toBe('1 Dec 2027');
    expect(formatShort('2026-02-02')).toBe('2 Feb');
  });

  it('accepts only real dates', () => {
    expect(isLocalDay('2026-12-25')).toBe(true);
    expect(isLocalDay('2026-02-30')).toBe(false);
    expect(isLocalDay('2026-1-5')).toBe(false);
    expect(isLocalDay(20261225)).toBe(false);
    expect(isLocalDay('')).toBe(false);
  });

  it('lists a range', () => {
    expect(dayRange('2026-12-30', '2027-01-02')).toEqual(['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']);
    expect(dayRange('2026-12-30', '2026-12-29')).toEqual([]);
  });
});
