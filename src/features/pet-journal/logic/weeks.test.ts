import { describe, expect, it } from 'vitest';
import { day } from '@/core/services';
import { addDays, addMonths, dayInWeek, daysInMonth, diffDays, isDay, isMonth, isRound, mondayOf, monthsBetween, nextRound, weekOf, weekdayOf } from './weeks';

describe('weeks', () => {
  it('knows the ISO weeks around a year with 53 weeks', () => {
    expect(weekOf('2026-12-25')).toBe('2026-W52');
    expect(weekOf('2026-12-28')).toBe('2026-W53');
    expect(weekOf('2027-01-03')).toBe('2026-W53');
    expect(weekOf('2027-01-04')).toBe('2027-W01');
    expect(weekOf('2024-12-30')).toBe('2025-W01');
    expect(mondayOf('2026-W53')).toBe('2026-12-28');
    expect(mondayOf('2027-W01')).toBe('2027-01-04');
    expect(nextRound('2026-W53')).toBe('2027-W01');
    expect(nextRound('2027-W01', -1)).toBe('2026-W53');
  });
  it('agrees with the platform for four years of days, and round-trips', () => {
    for (let d = '2024-01-01'; d < '2028-01-10'; d = addDays(d, 1)) {
      const w = weekOf(d);
      expect(w).toBe(day.weekKey(d));
      expect(dayInWeek(w, weekdayOf(d))).toBe(d);
      expect(diffDays(mondayOf(w), d)).toBeLessThan(7);
    }
  });
  it('checks keys from an address', () => {
    expect(['2026-W53', '2027-W53', '2026-W00', 'x'].map(isRound)).toEqual([true, false, false, false]);
    expect([isMonth('2026-12'), isMonth('2026-13'), isMonth(null)]).toEqual([true, false, false]);
    expect([isDay('2028-02-29'), isDay('2027-02-29'), isDay('soon')]).toEqual([true, false, false]);
  });
  it('steps through months', () => {
    expect(addMonths('2026-01', -1)).toBe('2025-12');
    expect(addMonths('2026-12', 1)).toBe('2027-01');
    expect(monthsBetween('2026-11', '2027-02')).toEqual(['2026-11', '2026-12', '2027-01', '2027-02']);
    expect([daysInMonth('2028-02'), daysInMonth('2027-02'), daysInMonth('2026-12')]).toEqual([29, 28, 31]);
  });
});
