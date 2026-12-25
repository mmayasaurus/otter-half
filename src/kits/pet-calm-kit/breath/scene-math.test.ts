import { describe, expect, it } from 'vitest';
import { breathClock } from './clock';
import { getPattern } from './patterns';
import { CREST_Y, RIPPLE_AMP, TROUGH_Y, baseY, gaugeLevel, surfacePath, surfaceTilt, surfaceY } from './scene-math';

describe('the swell', () => {
  it('travels 60 units between empty and full lungs', () => {
    expect(baseY(0)).toBe(TROUGH_Y);
    expect(baseY(1)).toBe(CREST_Y);
    expect(baseY(7)).toBe(CREST_Y);
    expect(TROUGH_Y - CREST_Y).toBe(60);
  });

  it('ripples within its height and tilts gently', () => {
    for (let x = 0; x <= 360; x += 15) {
      expect(Math.abs(surfaceY(x, 200, 3) - 200)).toBeLessThanOrEqual(RIPPLE_AMP);
      expect(Math.abs(surfaceTilt(x, 3))).toBeLessThan(8);
      expect(surfaceTilt(x, 3, 0)).toBeCloseTo(0);
    }
    expect(surfacePath(200, 0)).toMatch(/^M-120 [\d.]+(L-?\d+ [\d.]+)+$/);
  });

  it('fills the reduced-motion gauge in a straight line and never jumps between phases', () => {
    for (const id of ['four-corners', 'double-sip'] as const) {
      const p = getPattern(id);
      const topUp = p.phases.some((x) => x.kind === 'top-up');
      const clock = breathClock(p, { cycles: 2 });
      let last = 0;
      for (let t = 0; t < 30_000; t += 20) {
        const level = gaugeLevel(clock(t), topUp);
        expect(Math.abs(level - last)).toBeLessThan(0.03);
        last = level;
      }
    }
  });
});
