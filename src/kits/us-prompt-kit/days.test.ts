import { describe, expect, it } from 'vitest';
import { addDays, dayFromNumber, dayNumber, diffDays, isLocalDay, isoWeekKey, monthOf, sayDay, weekday } from './days';

describe('days', () => {
  it('counts days like the calendar does, over 200 years', () => {
    for (let n = -36500; n < 36500; n += 37) {
      const iso = new Date(n * 86_400_000).toISOString().slice(0, 10);
      expect(dayFromNumber(n)).toBe(iso);
      expect(dayNumber(iso)).toBe(n);
      expect(weekday(iso)).toBe((new Date(n * 86_400_000).getUTCDay() + 6) % 7);
    }
  });

  it('adds and subtracts across months and leap days', () => {
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(addDays('2027-02-28', 1)).toBe('2027-03-01');
    expect(addDays('2027-01-01', -1)).toBe('2026-12-31');
    expect(diffDays('2026-12-25', '2027-01-01')).toBe(7);
  });

  it('knows ISO weeks at the year boundaries', () => {
    expect(isoWeekKey('2026-12-31')).toBe('2026-W53');
    expect(isoWeekKey('2027-01-03')).toBe('2026-W53');
    expect(isoWeekKey('2027-01-04')).toBe('2027-W01');
    expect(isoWeekKey('2024-12-30')).toBe('2025-W01');
    expect(isoWeekKey('2023-01-01')).toBe('2022-W52');
  });

  it('validates, shards and speaks', () => {
    expect(isLocalDay('2026-02-30')).toBe(false);
    expect(isLocalDay('2026-2-3')).toBe(false);
    expect(isLocalDay('2028-02-29')).toBe(true);
    expect(monthOf('2026-12-25')).toBe('2026-12');
    expect(sayDay('2026-03-14')).toBe('14 March');
    expect(sayDay('2025-03-14', '2026-12-25')).toBe('14 March 2025');
    expect(() => dayNumber('soon')).toThrow();
  });
});
