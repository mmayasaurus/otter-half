import { describe, expect, it } from 'vitest';
import { breathClock } from './clock';
import { getPattern } from './patterns';
import { CREST_Y, RIPPLE_AMP, SCENE_LEFT, SCENE_RIGHT, SOLO_SIZE, TROUGH_Y, baseY, gaugeLevel, sceneScale, scrollToShow, surfacePath, surfaceTilt, surfaceY } from './scene-math';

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
    expect(surfacePath(200, 0)).toMatch(/^M-255 [\d.]+(L-?\d+ [\d.]+)+$/);
  });

  it('keeps the otters whole and the water edge to edge, however low the scene gets', () => {
    for (const [w, h] of [[328, 320], [328, 266], [296, 120], [398, 120], [398, 500]]) {
      const k = sceneScale(w, h);
      const seen = { top: 160 - h / 2 / k, bottom: 160 + h / 2 / k, left: 180 - w / 2 / k, right: 180 + w / 2 / k };
      // The rig's waterline sits 65% down its box, and its ears start about a tenth below the top.
      expect(seen.top).toBeLessThan(CREST_Y - SOLO_SIZE * 0.55);
      expect(seen.bottom).toBeGreaterThan(TROUGH_Y + SOLO_SIZE * 0.35);
      expect(seen.left).toBeGreaterThanOrEqual(SCENE_LEFT);
      expect(seen.right).toBeLessThanOrEqual(SCENE_RIGHT);
    }
  });

  it('scrolls only as far as the words need', () => {
    const box = { top: 100, bottom: 300 };
    expect(scrollToShow(box, { top: 150, bottom: 280 })).toBe(0);
    expect(scrollToShow(box, { top: 250, bottom: 350 })).toBe(50);
    expect(scrollToShow(box, { top: 320, bottom: 620 })).toBe(220); // taller than the box: start at the first line
    expect(scrollToShow(box, { top: 60, bottom: 120 })).toBe(-40);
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
