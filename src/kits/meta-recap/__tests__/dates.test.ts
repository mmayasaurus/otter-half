import { describe, expect, it } from 'vitest';
import {
  addDays, dayDiff, daysInMonth, isoWeekOf, latestRaftDay, nextDueReport, previousRaftDay, rangeLabel, weekdayName, weekdayOf,
} from '../logic/dates';
import { bestBy, hash32, pickFrom } from '../logic/hash';

describe('hash32', () => {
  it('matches the FNV-1a vectors', () => {
    expect(hash32('')).toBe(2166136261);
    expect(hash32('a')).toBe(3826002220);
  });
  it('ranks by score, then by seed, whatever the order', () => {
    const items = ['a', 'b', 'c', 'd'];
    const pick = (list: string[]) => bestBy(list, () => 1, (x) => x, 'seed');
    expect(pick([...items].reverse())).toBe(pick(items));
    expect(bestBy(items, (x) => (x === 'c' ? 2 : 1), (x) => x, 'seed')).toBe('c');
    expect(bestBy([], () => 1, String, 's')).toBeUndefined();
    expect(items).toContain(pickFrom(items, 's', 'slot'));
  });
});

describe('calendar', () => {
  it('knows weekdays, month ends and leap years', () => {
    expect(weekdayOf('2026-12-27')).toBe(0);
    expect(weekdayName('2026-12-24')).toBe('Thursday');
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2028-02-28', 1)).toBe('2028-02-29');
    expect(dayDiff('2027-03-01', '2027-02-28')).toBe(1);
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(daysInMonth(2027, 2)).toBe(28);
  });
  it('labels ISO weeks at the turn of the year', () => {
    expect(isoWeekOf('2026-12-28')).toBe('2026-W53');
    expect(isoWeekOf('2027-01-03')).toBe('2026-W53');
    expect(isoWeekOf('2027-01-04')).toBe('2027-W01');
    expect(isoWeekOf('2024-12-30')).toBe('2025-W01');
  });
  it('writes ranges in words', () => {
    expect(rangeLabel('2026-12-20', '2026-12-26')).toBe('20 to 26 December');
    expect(rangeLabel('2026-12-28', '2027-01-03')).toBe('28 December to 3 January');
    expect(rangeLabel('2026-12-28', '2027-01-03', true)).toBe('28 December to 3 January 2027');
  });
});

describe('nextDueReport', () => {
  const base = { dow: 0, weekly: true, createdDay: '2026-12-01', lastReportDay: null };
  it('waits for a full window', () => {
    // Created on Tuesday 1 December: Sunday 6 is 5 days in, Sunday 13 is the first full one.
    expect(nextDueReport({ ...base, today: '2026-12-06' })).toBeNull();
    expect(nextDueReport({ ...base, today: '2026-12-12' })).toBeNull();
    expect(nextDueReport({ ...base, today: '2026-12-13' })).toEqual({
      reportDay: '2026-12-13', week: '2026-W50',
      days: ['2026-12-06', '2026-12-07', '2026-12-08', '2026-12-09', '2026-12-10', '2026-12-11', '2026-12-12'],
    });
  });
  it('names the same report on all seven days', () => {
    const days = [0, 1, 2, 3, 4, 5, 6].map((n) => nextDueReport({ ...base, today: addDays('2026-12-13', n) })?.reportDay);
    expect(new Set(days)).toEqual(new Set(['2026-12-13']));
  });
  it('is quiet when switched off', () => {
    expect(nextDueReport({ ...base, weekly: false, today: '2026-12-20' })).toBeNull();
  });
  it('keeps seven days between reports after a weekday change', () => {
    const moved = { ...base, dow: 3, lastReportDay: '2026-12-13' };
    expect(nextDueReport({ ...moved, today: '2026-12-16' })).toBeNull();
    expect(nextDueReport({ ...moved, today: '2026-12-22' })).toBeNull();
    expect(nextDueReport({ ...moved, today: '2026-12-23' })?.reportDay).toBe('2026-12-23');
  });
  it('never repeats a week id over three years of weekday changes', () => {
    let last: string | null = null;
    const weeks: string[] = [];
    for (let i = 0; i < 1100; i++) {
      const today = addDays('2026-12-01', i);
      const due = nextDueReport({ ...base, today, dow: Math.floor(i / 11) % 7, lastReportDay: last });
      if (!due || due.reportDay === last) continue;
      if (last) expect(dayDiff(due.reportDay, last)).toBeGreaterThanOrEqual(7);
      last = due.reportDay;
      weeks.push(due.week);
    }
    expect(weeks.length).toBeGreaterThan(90);
    expect(new Set(weeks).size).toBe(weeks.length);
  });
});

describe('latestRaftDay', () => {
  it('uses the last day of short months', () => {
    expect(latestRaftDay('2027-03-01', '2027-01-31')).toEqual({ day: '2027-02-28', month: '2027-02', n: 1 });
    expect(latestRaftDay('2028-02-29', '2027-01-31')?.day).toBe('2028-02-29');
    expect(latestRaftDay('2027-04-30', '2027-01-31')).toEqual({ day: '2027-04-30', month: '2027-04', n: 3 });
  });
  it('has none in the pairing month, and counts twelve on the first anniversary', () => {
    expect(latestRaftDay('2026-12-31', '2026-12-05')).toBeNull();
    expect(latestRaftDay('2027-01-04', '2026-12-05')).toBeNull();
    expect(latestRaftDay('2027-01-05', '2026-12-05')).toEqual({ day: '2027-01-05', month: '2027-01', n: 1 });
    expect(latestRaftDay('2027-12-05', '2026-12-05')?.n).toBe(12);
  });
  it('finds the one before', () => {
    expect(previousRaftDay('2027-02-28', '2026-12-31')).toBe('2027-01-31');
    expect(previousRaftDay('2027-01-05', '2026-12-05')).toBe('2026-12-05');
  });
});
