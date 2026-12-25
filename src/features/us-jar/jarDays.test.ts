import { describe, expect, it } from 'vitest';
import { currentPourDay, isDayLabel, isJarDay, isPourDay, lastJarDay, nextJarDay, weekdayOf } from './jarDays';
import { ME, YOU, piece } from './testPiece';

const WEEK = ['2026-12-27', '2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02'];

describe('jar days', () => {
  it('names every weekday, 0 Sunday', () => {
    expect(WEEK.map(weekdayOf)).toEqual([0, 1, 2, 3, 4, 5, 6]);
    expect(weekdayOf('1969-12-31')).toBe(3);
  });

  it('finds the next and the last jar day for every pair of weekdays, across a year boundary', () => {
    for (const [i, today] of WEEK.entries()) {
      for (let jar = 0; jar < 7; jar++) {
        const next = nextJarDay(today, jar);
        const last = lastJarDay(today, jar);
        expect(weekdayOf(next)).toBe(jar);
        expect(weekdayOf(last)).toBe(jar);
        expect(next >= today && last <= today).toBe(true);
        expect(isJarDay(today, jar)).toBe(i === jar);
        expect(next === last).toBe(i === jar);
      }
    }
    expect(nextJarDay('2026-12-31', 3)).toBe('2027-01-06');
    expect(lastJarDay('2027-01-01', 0)).toBe('2026-12-27');
    expect(nextJarDay('2028-02-28', 2)).toBe('2028-02-29');
  });

  it('knows a real date from a typo', () => {
    expect(isDayLabel('2028-02-29')).toBe(true);
    for (const bad of ['2027-02-29', '2027-13-01', '2027-1-1', 'today', '']) expect(isDayLabel(bad)).toBe(false);
  });

  it('accepts a pour from one day ahead to 35 behind', () => {
    const today = '2027-01-10';
    expect(isPourDay('2027-01-11', today)).toBe(true);
    expect(isPourDay('2027-01-12', today)).toBe(false);
    expect(isPourDay('2026-12-06', today)).toBe(true);
    expect(isPourDay('2026-12-05', today)).toBe(false);
    expect(isPourDay('nope', today)).toBe(false);
  });
});

describe('currentPourDay', () => {
  const held = (openDay: string, over = {}) => piece({ holdForJarDay: true, openDay, ...over });
  it('is today on jar day, whatever is in the jar', () => {
    expect(currentPourDay('2026-12-27', 0, [])).toBe('2026-12-27');
    expect(currentPourDay('2026-12-27', 0, [held('2026-12-20')])).toBe('2026-12-27');
  });
  it('is the latest jar day with a due note left over, for either partner', () => {
    expect(currentPourDay('2026-12-29', 0, [held('2026-12-20'), held('2026-12-27', { from: ME, to: YOU })])).toBe('2026-12-27');
  });
  it('copes with mixed open days after jar day has been changed', () => {
    expect(currentPourDay('2026-12-29', 5, [held('2026-12-27'), held('2027-01-01')])).toBe('2026-12-27');
  });
  it('is null when nothing is due', () => {
    expect(currentPourDay('2026-12-29', 0, [held('2027-01-03'), held('2026-12-27', { openedAt: 5 }), piece(), piece({ kind: 'stamp' })])).toBeNull();
  });
});
