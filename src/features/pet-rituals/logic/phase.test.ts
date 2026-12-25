import { expect, it } from 'vitest';
import { inPhase, phaseDelta, stepStreak, syncStrength } from './phase';
import type { ThumbEvent } from './phase';

const i = (at: number): ThumbEvent => ({ k: 'in', at });
const o = (at: number): ThumbEvent => ({ k: 'out', at });

it('compares two thumbs that turned the same way', () => {
  expect(phaseDelta(i(1000), i(1600), 2000)).toBe(600);
  expect(inPhase(i(1000), i(1600), 2000)).toBe(true);
  expect(syncStrength(600)).toBeCloseTo(0.333, 3);
  expect(phaseDelta(i(1000), i(2000), 2000)).toBe(1000);
  expect(inPhase(i(1000), i(2000), 2000)).toBe(false);
  expect(syncStrength(1000)).toBe(0);
});
it('says nothing about mismatched, missing or stale touches', () => {
  expect(phaseDelta(i(1000), o(1200), 2000)).toBeNull();
  expect(phaseDelta(null, i(1), 2)).toBeNull();
  expect(phaseDelta(i(1000), i(1200), 16_001)).toBeNull();
  expect(phaseDelta(i(1000), i(1200), 16_000)).toBe(200);
  expect(syncStrength(null)).toBe(0);
});
it('counts breaths in step', () => {
  expect(stepStreak(2, 300)).toBe(3);
  expect(stepStreak(3, 950)).toBe(0);
  expect(stepStreak(3, null)).toBe(0);
});
