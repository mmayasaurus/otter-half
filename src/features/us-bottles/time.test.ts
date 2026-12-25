import { describe, expect, it } from 'vitest';
import { addDays, clockIn, dayDiff, dayWords, inDaysWords, isDay, isTime, nextMonth, quickTimes, tzOffsetMs, zonedInstant } from './time';

const NY = 'America/New_York';

describe('zonedInstant', () => {
  it.each([
    ['2026-07-01', '09:00', NY, Date.UTC(2026, 6, 1, 13, 0)],
    ['2026-01-15', '09:00', NY, Date.UTC(2026, 0, 15, 14, 0)],
    ['2026-03-08', '02:30', NY, Date.UTC(2026, 2, 8, 6, 30)],
    ['2026-11-01', '01:30', NY, Date.UTC(2026, 10, 1, 5, 30)],
    ['2026-02-14', '09:00', 'Asia/Kolkata', Date.UTC(2026, 1, 14, 3, 30)],
    ['2026-02-14', '09:00', 'UTC', Date.UTC(2026, 1, 14, 9, 0)],
  ])('%s %s in %s', (day, time, tz, at) => expect(zonedInstant(day, time, tz)).toBe(at));

  it('round-trips through the wall clock', () => {
    const at = zonedInstant('2026-10-09', '18:45', 'Australia/Adelaide');
    expect(clockIn(at, 'Australia/Adelaide')).toEqual({ day: '2026-10-09', minute: 18 * 60 + 45 });
  });
  it('knows the offset on both sides of a clock change, with milliseconds in the instant', () => {
    expect(tzOffsetMs(Date.UTC(2026, 0, 1) + 123, NY)).toBe(-5 * 3_600_000);
    expect(tzOffsetMs(Date.UTC(2026, 6, 1) + 999, NY)).toBe(-4 * 3_600_000);
  });
});

describe('quickTimes', () => {
  const at = (iso: string): number => Date.parse(`${iso}Z`);
  const pick = (iso: string, id: string) => quickTimes(at(iso), 'UTC').find((q) => q.id === id);
  it('offers tonight only before 20:30', () => {
    expect(pick('2026-04-07T20:29:59', 'tonight')).toMatchObject({ day: '2026-04-07', time: '21:00' });
    expect(pick('2026-04-07T20:30:00', 'tonight')).toBeUndefined();
  });
  it('always offers tomorrow, a week and a month', () => {
    expect(pick('2026-04-07T23:00:00', 'tomorrow')).toMatchObject({ day: '2026-04-08', time: '08:00' });
    expect(pick('2026-04-07T23:00:00', 'week')).toMatchObject({ day: '2026-04-14', time: '09:00' });
    expect(pick('2026-04-07T23:00:00', 'month')).toMatchObject({ day: '2026-05-07', time: '09:00' });
  });
  it('means today on a Saturday before 09:30 and next week after', () => {
    expect(pick('2026-04-07T12:00:00', 'saturday')?.day).toBe('2026-04-11');
    expect(pick('2026-04-11T09:29:00', 'saturday')?.day).toBe('2026-04-11');
    expect(pick('2026-04-11T09:30:00', 'saturday')?.day).toBe('2026-04-18');
  });
  it('clamps a month ahead to the last day', () => {
    expect(nextMonth('2026-01-31')).toBe('2026-02-28');
    expect(nextMonth('2028-01-31')).toBe('2028-02-29');
    expect(nextMonth('2026-12-31')).toBe('2027-01-31');
  });
  it("uses the day on the chosen zone's clock", () => {
    expect(quickTimes(at('2026-04-07T23:00:00'), 'Asia/Tokyo')[0]).toMatchObject({ id: 'tonight', day: '2026-04-08' });
  });
});

describe('days', () => {
  it('adds and compares', () => {
    expect(addDays('2026-02-27', 2)).toBe('2026-03-01');
    expect(dayDiff('2026-02-27', '2026-03-01')).toBe(2);
  });
  it('checks what a field gives back', () => {
    expect(isDay('2026-02-29')).toBe(false);
    expect(isDay('2028-02-29')).toBe(true);
    expect(isDay('')).toBe(false);
    expect(isTime('24:00')).toBe(false);
    expect(isTime('09:05')).toBe(true);
  });
  it('speaks a day', () => {
    expect(dayWords('2026-02-14', '2026-01-01')).toBe('Sat 14 Feb');
    expect(dayWords('2027-02-14', '2026-01-01')).toBe('Sun 14 Feb 2027');
    expect([0, 1, 12].map(inDaysWords)).toEqual(['today', 'tomorrow', 'in 12 days']);
  });
});
