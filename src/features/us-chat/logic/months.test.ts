import { describe, expect, it } from 'vitest';
import { addMonths, chatDay, isMonthKey, monthKey, monthLabel, monthsBetween, nextMonth, prevMonth } from './months';

describe('months', () => {
  it('monthKey is the UTC month, whatever the device zone', () => {
    expect(monthKey(Date.UTC(2026, 11, 25))).toBe('2026-12');
    expect(monthKey(Date.UTC(2026, 11, 31, 23, 59, 59, 999))).toBe('2026-12');
    expect(monthKey(Date.UTC(2027, 0, 1, 0, 0, 0, 0))).toBe('2027-01');
    expect(monthKey(Date.UTC(2026, 0, 1))).toBe('2026-01');
  });
  it('steps across year boundaries', () => {
    expect(prevMonth('2027-01')).toBe('2026-12');
    expect(nextMonth('2026-12')).toBe('2027-01');
    expect(addMonths('2026-03', -15)).toBe('2024-12');
    expect(addMonths('2026-11', 14)).toBe('2028-01');
    expect(addMonths('2026-06', 0)).toBe('2026-06');
  });
  it('monthsBetween is inclusive and ascending', () => {
    expect(monthsBetween('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect(monthsBetween('2026-12', '2026-12')).toEqual(['2026-12']);
    expect(monthsBetween('2027-01', '2026-12')).toEqual([]);
  });
  it('validates and labels month keys', () => {
    expect(isMonthKey('2026-12')).toBe(true);
    expect(isMonthKey('2026-13')).toBe(false);
    expect(isMonthKey('26-12')).toBe(false);
    expect(isMonthKey(undefined)).toBe(false);
    expect(monthLabel('2026-12')).toBe('December 2026');
    expect(monthLabel('2027-01')).toBe('January 2027');
  });
  it('chatDay is the UTC date', () => {
    expect(chatDay(Date.UTC(2026, 11, 25, 23, 59, 59))).toBe('2026-12-25');
    expect(chatDay(Date.UTC(2026, 11, 26, 0, 0, 0))).toBe('2026-12-26');
    expect(chatDay(Date.UTC(2026, 1, 3, 5))).toBe('2026-02-03');
  });
});
