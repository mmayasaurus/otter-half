import { expect, it } from 'vitest';
import { dayAndMonth, longDay, monthName, shortWeekday, weekday } from './dayWords';

it('spells days from their label, whatever the time zone', () => {
  expect(longDay('2026-12-25')).toBe('Friday 25 December');
  expect(weekday('2024-02-29')).toBe('Thursday');
  expect(shortWeekday('2026-12-29')).toBe('Tue');
  expect(dayAndMonth('2026-01-01')).toBe('1 January');
  expect(monthName('2026-12')).toBe('December 2026');
});
