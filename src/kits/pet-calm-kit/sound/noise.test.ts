import { describe, expect, it } from 'vitest';
import { rng } from '@/core/gamekit';
import { makeNoise, seamReport, type NoiseColour } from './noise';

describe('makeNoise', () => {
  for (const colour of ['white', 'pink', 'brown'] as NoiseColour[]) {
    it(`${colour}: finite, within -1..1, audible and repeatable`, () => {
      const make = () => {
        const r = rng(`noise-${colour}`);
        return makeNoise(colour, 22_050, () => r.next());
      };
      const buf = make();
      expect(buf.length).toBe(88_200);
      let peak = 0;
      let bad = 0;
      let energy = 0;
      for (const v of buf) {
        if (!Number.isFinite(v)) bad++;
        peak = Math.max(peak, Math.abs(v));
        energy += v * v;
      }
      expect(bad).toBe(0);
      expect(peak).toBeLessThanOrEqual(1);
      expect(Math.sqrt(energy / buf.length)).toBeGreaterThan(0.02);
      expect(make()).toEqual(buf);
    });
  }

  it.each(['pink', 'brown'] as const)('%s loops without a click, whatever the seed', (colour) => {
    for (let seed = 1; seed <= 12; seed++) {
      const r = rng(`seam-${seed}`);
      const { seamStep, maxInnerStep } = seamReport(makeNoise(colour, 22_050, () => r.next()));
      expect(seamStep).toBeLessThanOrEqual(maxInnerStep);
    }
  });
});
