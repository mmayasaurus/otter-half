import { describe, expect, it } from 'vitest';
import { calendarDayDiff, formatClock, formatCount, formatDate, formatDay, formatDuration, formatRelative, formatTime } from './format';

const at = (y: number, m: number, d: number, h = 12, min = 0) => new Date(y, m - 1, d, h, min).getTime();
const MIN = 60_000;
const HOUR = 60 * MIN;
const now = at(2026, 3, 11, 12); // a Wednesday

describe('formatRelative', () => {
  it.each([
    [now - 10_000, 'just now'],
    [now + 10_000, 'just now'],
    [now - 46_000, '1 min ago'],
    [now - 5 * MIN, '5 min ago'],
    [now + 5 * MIN, 'in 5 min'],
    [now - HOUR, '1 hour ago'],
    [now - 59.6 * MIN, '1 hour ago'],
    [now + 2 * HOUR, 'in 2 hours'],
    [now - 20 * HOUR, 'yesterday'],
    [now + 24 * HOUR, 'tomorrow'],
    [now - 72 * HOUR, '3 days ago'],
    [at(2026, 2, 4), 'Feb 4'],
    [at(2025, 2, 4), 'Feb 4, 2025'],
  ])('%d reads %s', (ts, text) => expect(formatRelative(ts, now)).toBe(text));

  it('keeps hours just after midnight instead of jumping to yesterday', () => {
    const late = at(2026, 3, 11, 1);
    expect(formatRelative(late - 2 * HOUR, late)).toBe('2 hours ago');
  });

  it('says nothing for a bad time', () => expect(formatRelative(Number.NaN, now)).toBe(''));
});

describe('days', () => {
  it.each([
    [now, 'Today'],
    [at(2026, 3, 10, 23, 59), 'Yesterday'],
    [at(2026, 3, 12, 0), 'Tomorrow'],
    [at(2026, 3, 9), 'Monday'],
    [at(2026, 3, 4), 'Wed, Mar 4'],
    [at(2025, 3, 4), 'Mar 4, 2025'],
  ])('labels %d as %s', (ts, text) => expect(formatDay(ts, now)).toBe(text));

  it('reads day keys as local days, never shifted by the time zone', () => {
    expect(formatDay('2026-03-11', now)).toBe('Today');
    expect(formatDate('2025-12-31', now)).toBe('Dec 31, 2025');
    expect(formatDay('nonsense', now)).toBe('');
  });

  it('counts calendar days, not 24-hour blocks', () => {
    expect(calendarDayDiff(at(2026, 3, 11, 0, 1), at(2026, 3, 10, 23, 59))).toBe(1);
    expect(calendarDayDiff(at(2026, 3, 1), at(2026, 4, 1))).toBe(-31); // spans a daylight-saving change in many zones
  });
});

describe('durations and clocks', () => {
  it('writes the three styles', () => {
    expect(formatDuration(7_000)).toBe('0:07');
    expect(formatDuration(245_000)).toBe('4:05');
    expect(formatDuration(3_723_000)).toBe('1:02:03');
    expect(formatDuration(245_000, 'short')).toBe('4m 5s');
    expect(formatDuration(51 * HOUR, 'long')).toBe('2 days 3 hours');
    expect(formatDuration(MIN, 'long')).toBe('1 minute');
  });
  it('rounds up for countdowns and never goes negative', () => {
    expect(formatDuration(400, 'clock', 'ceil')).toBe('0:01');
    expect(formatDuration(400)).toBe('0:00');
    expect(formatDuration(-5_000)).toBe('0:00');
  });
  it('tells a time of day from a timer', () => {
    expect(formatClock(245_000)).toBe('4:05');
    expect(formatClock(now)).toBe(formatTime(now));
  });
});

it('formatCount compacts without silly boundaries', () => {
  expect([950, 1234, 12_345, 123_456, 999_499, 999_960, 1_250_000, -1234, Number.NaN].map(formatCount)).toEqual([
    '950', '1,234', '12.3k', '123k', '999k', '1M', '1.3M', '-1,234', '0',
  ]);
});
