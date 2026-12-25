import { describe, expect, it } from 'vitest';
import { addDays, addMonths, dayDiff, dayKeyAt, inQuietHours, monthsBetween, nextTimeOfDay, parseClock, wallAt, weekdayName } from '../logic/time';

const NY = 'America/New_York';
const at = (iso: string): number => Date.parse(iso);

describe('dayKeyAt', () => {
  it('turns over at 04:00', () => {
    expect(dayKeyAt(at('2026-06-10T03:59:59Z'), 'UTC')).toBe('2026-06-09');
    expect(dayKeyAt(at('2026-06-10T04:00:00Z'), 'UTC')).toBe('2026-06-10');
    expect(dayKeyAt(at('2026-01-01T03:00:00Z'), 'UTC')).toBe('2025-12-31');
    expect(dayKeyAt(at('2026-06-10T07:59:00Z'), NY)).toBe('2026-06-09');
    expect(dayKeyAt(at('2026-06-10T08:00:00Z'), NY)).toBe('2026-06-10');
  });
  it('falls back to UTC for a zone it does not know', () => {
    expect(dayKeyAt(at('2026-06-10T12:00:00Z'), 'Cove/Raft')).toBe('2026-06-10');
  });
});

describe('inQuietHours', () => {
  const q = (time: string): boolean => inQuietHours(at(`2026-06-10T${time}:00Z`), 'UTC', '21:30', '08:00');
  it('crosses midnight', () => {
    expect([q('23:00'), q('07:59'), q('21:30')]).toEqual([true, true, true]);
    expect([q('08:00'), q('21:29')]).toEqual([false, false]);
  });
  it('handles a plain range, and equal ends mean never', () => {
    expect(inQuietHours(at('2026-06-10T13:00:00Z'), 'UTC', '12:00', '14:00')).toBe(true);
    expect(inQuietHours(at('2026-06-10T14:00:00Z'), 'UTC', '12:00', '14:00')).toBe(false);
    expect(inQuietHours(at('2026-06-10T08:00:00Z'), 'UTC', '08:00', '08:00')).toBe(false);
  });
});

describe('nextTimeOfDay', () => {
  it('is strictly later, today or tomorrow', () => {
    expect(nextTimeOfDay(at('2026-06-10T07:59:30Z'), 'UTC', '08:00')).toBe(at('2026-06-10T08:00:00Z'));
    expect(nextTimeOfDay(at('2026-06-10T08:00:00Z'), 'UTC', '08:00')).toBe(at('2026-06-11T08:00:00Z'));
  });
  it('reads 08:00 on the wall after both daylight-saving nights', () => {
    for (const night of ['2026-03-08T03:00:00Z', '2026-11-01T03:00:00Z']) {
      const next = nextTimeOfDay(at(night), NY, '08:00');
      expect(wallAt(next, NY)).toMatchObject({ h: 8, min: 0 });
      expect(next - at(night)).toBeLessThan(26 * 3_600_000);
    }
  });
});

it('small calendar helpers', () => {
  expect(addDays('2026-02-28', 1)).toBe('2026-03-01');
  expect(dayDiff('2026-02-28', '2026-03-02')).toBe(2);
  expect(parseClock('7:05')).toBe(425);
  expect([parseClock('24:00'), parseClock('soon'), parseClock('')]).toEqual([null, null, null]);
  expect(weekdayName('2026-06-10')).toBe('Wednesday');
  expect(addMonths('2026-01', -1)).toBe('2025-12');
  expect(monthsBetween(at('2025-11-30T00:00:00Z'), at('2026-01-02T00:00:00Z'))).toEqual(['2026-01', '2025-12', '2025-11']);
});
