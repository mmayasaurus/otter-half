import { describe, expect, it } from 'vitest';
import { defaultSeason, msToNextBoundary, sceneTint, timeOfDayAt } from '../logic';
import type { SeasonId, TimeOfDay } from '../types';

describe('sceneTint', () => {
  it.each([[4, 'night'], [5, 'dawn'], [7, 'dawn'], [8, 'day'], [16, 'day'], [17, 'dusk'], [19, 'dusk'], [20, 'night'], [0, 'night']] as const)(
    'hour %i is %s', (hour, want) => expect(timeOfDayAt(hour)).toBe(want));

  const sky: Record<TimeOfDay, string[]> = {
    dawn: ['#F7D9C4', '#FBEFD9', '#9CCFD0', '#5FA3AE'], day: ['#BFE6F2', '#EAF7F4', '#6FC3C9', '#2F8F9D'],
    dusk: ['#F2B8A0', '#F6DDB5', '#7FA7B8', '#3F6E8C'], night: ['#1E2A4A', '#33456B', '#2B4A66', '#162C44'],
  };
  const wash: Record<SeasonId, unknown[]> = {
    spring: ['#F6C6D8', 0.1, '#6FAF6A', 'petals', 5], summer: ['#FFE39A', 0.1, '#4E9E5E', 'glints', 3],
    autumn: ['#E9A65B', 0.12, '#8C8A3F', 'leaves', 3], winter: ['#DDEBFA', 0.14, '#5E8F86', 'snow', 8],
  };
  const hours: Record<TimeOfDay, number> = { dawn: 6, day: 12, dusk: 18, night: 23 };
  it('returns the table for all sixteen pairs', () => {
    for (const time of Object.keys(sky) as TimeOfDay[]) {
      for (const season of Object.keys(wash) as SeasonId[]) {
        const s = sceneTint(hours[time], season);
        expect([s.skyTop, s.skyLow, s.waterTop, s.waterDeep]).toEqual(sky[time]);
        expect([s.wash, s.washOpacity, s.kelp, s.prop, s.propCount]).toEqual(wash[season]);
      }
    }
  });
  it('is night when tucked, whatever the hour', () => {
    expect(sceneTint(12, 'summer', { tucked: true }).timeOfDay).toBe('night');
  });
});

describe('defaultSeason', () => {
  it('follows northern months and flips in the south', () => {
    expect([0, 2, 4, 5, 7, 8, 10, 11].map((m) => defaultSeason(m))).toEqual(['winter', 'spring', 'spring', 'summer', 'summer', 'autumn', 'autumn', 'winter']);
    expect([0, 3, 6, 9].map((m) => defaultSeason(m, 'south'))).toEqual(['summer', 'autumn', 'winter', 'spring']);
  });
});

describe('msToNextBoundary', () => {
  it.each([[[16, 59, 30, 0], 30_000], [[17, 0, 0, 0], 3 * 3_600_000], [[20, 0, 0, 0], 9 * 3_600_000], [[4, 59, 59, 500], 1000]] as const)(
    '%j', ([h, m, s, ms], want) => expect(msToNextBoundary(new Date(2026, 5, 10, h, m, s, ms))).toBe(want));
});
