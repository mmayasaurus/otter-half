import { describe, expect, it } from 'vitest';
import { addDays, addMonths, addYears, daysInMonth, diff, fromOrdinal, isLeap, isValidDay, nextWeekday, ordinal, parse, weekday } from './days';

describe('days', () => {
  it('parses only real calendar days', () => {
    expect(parse('2026-12-25')).toEqual({ y: 2026, m: 12, d: 25 });
    expect(parse('2024-02-29')).toEqual({ y: 2024, m: 2, d: 29 });
    expect(parse('2025-02-29')).toBeNull();
    expect(parse('2025-13-01')).toBeNull();
    expect(parse('2025-00-10')).toBeNull();
    expect(parse('2025-04-31')).toBeNull();
    expect(parse('25-04-01')).toBeNull();
    expect(parse('2025-4-1')).toBeNull();
    expect(isValidDay('2025-06-30')).toBe(true);
    expect(isValidDay(20250630)).toBe(false);
    expect(isValidDay(undefined)).toBe(false);
  });

  it('knows leap years and month lengths', () => {
    expect([2024, 2000, 2028].every(isLeap)).toBe(true);
    expect([2025, 1900, 2100].some(isLeap)).toBe(false);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2025, 2)).toBe(28);
    expect(daysInMonth(2025, 9)).toBe(30);
    expect(daysInMonth(2025, 12)).toBe(31);
  });

  it('round-trips ordinals and counts calendar days', () => {
    expect(ordinal('1970-01-01')).toBe(0);
    expect(fromOrdinal(ordinal('2026-12-25'))).toBe('2026-12-25');
    expect(diff('2025-03-08', '2025-03-10')).toBe(2); // across a spring-forward weekend
    expect(diff('2025-10-25', '2025-10-27')).toBe(2); // across a fall-back weekend
    expect(diff('2024-02-29', '2025-03-01')).toBe(366);
    expect(diff('2026-12-25', '2026-12-24')).toBe(-1);
    expect(fromOrdinal(ordinal('0020-03-01'))).toBe('0020-03-01'); // the years 0 to 99 are not 19xx
    expect(diff('0099-12-31', '0100-01-01')).toBe(1);
    expect(weekday('0050-01-01')).toBe(weekday('0450-01-01')); // the calendar repeats every 400 years
    expect(Number.isNaN(diff('nope', '2026-12-24'))).toBe(true);
  });

  it('adds days across month, year and leap boundaries', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2024-02-28', 1)).toBe('2024-02-29');
    expect(addDays('2025-02-28', 1)).toBe('2025-03-01');
    expect(addDays('2026-01-01', -1)).toBe('2025-12-31');
    expect(addDays('2024-02-29', 1000)).toBe('2026-11-25');
  });

  it('adds months with clamping to the end of the month', () => {
    expect(addMonths('2023-08-31', 1)).toBe('2023-09-30');
    expect(addMonths('2023-08-31', 6)).toBe('2024-02-29');
    expect(addMonths('2023-08-31', 18)).toBe('2025-02-28');
    expect(addMonths('2024-02-29', 1)).toBe('2024-03-29');
    expect(addMonths('2024-11-15', 3)).toBe('2025-02-15');
    expect(addMonths('2025-01-31', -2)).toBe('2024-11-30');
  });

  it('adds years, moving 29 February to the 28th outside leap years', () => {
    expect(addYears('2024-02-29', 1)).toBe('2025-02-28');
    expect(addYears('2024-02-29', 4)).toBe('2028-02-29');
    expect(addYears('2020-06-15', 10)).toBe('2030-06-15');
  });

  it('finds weekdays', () => {
    expect(weekday('2026-12-25')).toBe(5); // a Friday
    expect(weekday('2024-02-29')).toBe(4);
    expect(nextWeekday('2026-12-25', 5)).toBe('2026-12-25');
    expect(nextWeekday('2026-12-25', 0)).toBe('2026-12-27');
    expect(nextWeekday('2026-12-25', 4)).toBe('2026-12-31');
  });
});
