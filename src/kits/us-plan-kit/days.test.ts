import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  addDays, addMonths, clampMonthDay, daysInMonth, diffDays, isLocalDay, localInstant, startOfWeek, weekdayOf,
} from './days';
import { occurrencesBetween } from './repeat';

// The app's tsconfig has no node types; the time-zone cases need only this much of them.
declare const process: { env: Record<string, string | undefined> };

describe('local days', () => {
  it('accepts only real calendar days', () => {
    for (const ok of ['2027-01-13', '2028-02-29', '2000-02-29', '0099-12-31']) expect(isLocalDay(ok)).toBe(true);
    for (const no of ['2027-02-30', '2027-02-29', '1900-02-29', '2027-13-01', '2027-00-10', '2027-1-3', ' 2027-01-13', '2027-01-13T00', '', null, 5]) {
      expect(isLocalDay(no)).toBe(false);
    }
  });
  it('adds and subtracts', () => {
    expect(addDays('2027-12-31', 1)).toBe('2028-01-01');
    expect(addDays('2028-03-01', -1)).toBe('2028-02-29');
    expect(diffDays('2027-03-29', '2027-03-27')).toBe(2);
    expect(diffDays('2027-03-27', '2027-03-29')).toBe(-2);
    expect(addDays('0099-12-31', 1)).toBe('0100-01-01');
  });
  it('knows weekdays and week starts', () => {
    expect(weekdayOf('2027-01-13')).toBe(3);
    expect(startOfWeek('2027-01-17', 1)).toBe('2027-01-11');
    expect(startOfWeek('2027-01-17', 0)).toBe('2027-01-17');
    expect(startOfWeek('2027-01-11', 1)).toBe('2027-01-11');
    expect(startOfWeek('2027-01-11', 0)).toBe('2027-01-10');
  });
  it('clamps months', () => {
    expect(daysInMonth(2028, 2)).toBe(29);
    expect(clampMonthDay(2027, 2, 31)).toBe('2027-02-28');
    expect(clampMonthDay(2028, 2, 'last')).toBe('2028-02-29');
    expect(addMonths('2027-01-31', 1)).toBe('2027-02-28');
    expect(addMonths('2027-11-30', 3)).toBe('2028-02-29');
    expect(addMonths('2027-01-31', -2)).toBe('2026-11-30');
    expect(addMonths('2027-01-31', -13)).toBe('2025-12-31');
  });
  it('throws RangeError on nonsense', () => {
    for (const fn of [
      () => addDays('2027-02-30', 1), () => diffDays('x', '2027-01-01'), () => weekdayOf(''), () => clampMonthDay(2027, 13, 1),
      () => clampMonthDay(2027, 1, 0), () => clampMonthDay(2027, 1, 32), () => daysInMonth(2027, 0), () => addDays('2027-01-01', 0.5),
      () => localInstant('2027-01-01', '9:00'), () => localInstant('2027-01-01', '24:00'), () => startOfWeek('nope', 1),
    ]) expect(fn).toThrow(RangeError);
  });
});

const HOUR = 3_600_000;
describe.each([
  ['America/New_York', '2027-03-14', '2027-11-07', '02:30'],
  ['Europe/Berlin', '2027-03-28', '2027-10-31', '02:30'],
])('zone-proof in %s', (zone, spring, autumn, skipped) => {
  const before = process.env.TZ;
  beforeAll(() => { process.env.TZ = zone; });
  afterAll(() => {
    if (before === undefined) delete process.env.TZ;
    else process.env.TZ = before;
  });

  it('really runs in that zone', () => {
    expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(zone);
  });
  it('never skips or repeats a day', () => {
    for (const change of ['2027-03-14', '2027-03-28', '2027-10-31', '2027-11-07']) {
      const from = addDays(change, -3);
      const want = Array.from({ length: 7 }, (_, i) => addDays(from, i));
      expect(new Set(want).size).toBe(7);
      for (let i = 1; i < want.length; i++) expect(diffDays(want[i], want[i - 1])).toBe(1);
      expect(occurrencesBetween({ mode: 'schedule', every: 1, unit: 'day', anchor: from }, from, addDays(from, 6))).toEqual(want);
    }
    expect(addDays(spring, 1).slice(8)).toBe(String(Number(spring.slice(8)) + 1));
  });
  it('turns 09:00 into instants 23 and 25 hours apart across the changes', () => {
    expect(localInstant(spring, '09:00') - localInstant(addDays(spring, -1), '09:00')).toBe(23 * HOUR);
    expect(localInstant(autumn, '09:00') - localInstant(addDays(autumn, -1), '09:00')).toBe(25 * HOUR);
  });
  it('moves a skipped wall time one hour later and takes the first of a repeated one', () => {
    const d = new Date(localInstant(spring, skipped));
    expect([d.getHours(), d.getMinutes()]).toEqual([3, 30]);
    const repeated = zone === 'Europe/Berlin' ? '02:30' : '01:30';
    const prevHour = zone === 'Europe/Berlin' ? '01:30' : '00:30';
    expect(localInstant(autumn, repeated) - localInstant(autumn, prevHour)).toBe(HOUR);
  });
});
