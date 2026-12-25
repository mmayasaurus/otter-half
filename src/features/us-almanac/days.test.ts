import { describe, expect, it } from 'vitest';
import { addDays, addMonths, addYears, diff, isRealDay, ord, weekday } from './days';

describe('local days', () => {
  it('counts from the epoch and back', () => {
    expect(ord('1970-01-01')).toBe(0);
    expect(ord('2026-12-25')).toBe(20812);
    expect(addDays('2026-12-25', 10)).toBe('2027-01-04');
    expect(addDays('2024-03-01', -1)).toBe('2024-02-29');
  });

  it('is exact across both daylight-saving changes', () => {
    expect(diff('2026-03-07', '2026-03-09')).toBe(2);
    expect(diff('2026-03-28', '2026-03-30')).toBe(2);
    expect(diff('2026-10-24', '2026-11-02')).toBe(9);
    expect(diff('2026-11-02', '2026-10-24')).toBe(-9);
  });

  it('clamps months to the last day, always from the original date', () => {
    expect(addMonths('2024-01-31', 1)).toBe('2024-02-29');
    expect(addMonths('2024-01-31', 2)).toBe('2024-03-31');
    expect(addMonths('2023-08-31', 6)).toBe('2024-02-29');
    expect(addMonths('2026-12-15', 1)).toBe('2027-01-15');
    expect(addMonths('2026-01-31', -2)).toBe('2025-11-30');
  });

  it('folds 29 February onto the 28th in ordinary years', () => {
    expect(addYears('2020-02-29', 1)).toBe('2021-02-28');
    expect(addYears('2020-02-29', 4)).toBe('2024-02-29');
  });

  it('knows the weekday', () => {
    expect(weekday('1970-01-01')).toBe(4);
    expect(weekday('1969-12-31')).toBe(3);
    expect(weekday('2021-03-12')).toBe(5);
    expect(weekday('2026-12-20')).toBe(0);
  });

  it('recognises real days', () => {
    expect(isRealDay('2024-02-29')).toBe(true);
    for (const bad of ['2023-02-29', '2026-06-31', '2026-13-01', '', '2026-1-1', '0000-00-00', '0001-01-01']) expect(isRealDay(bad)).toBe(false);
  });
});
