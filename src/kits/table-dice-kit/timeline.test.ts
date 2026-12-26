import { describe, expect, it } from 'vitest';
import { rattlePlan } from './sound';
import { clickAt, cosmeticFaces, cosmeticSides, freeSlots, landAt, restingTilt, revealedSlots, speedOf, spinOf } from './timeline';
import { BLANK, HIDDEN } from './types';

describe('timeline', () => {
  it('lands dice one after another between 500 and 700 ms', () => {
    expect([0, 1, 4, 5, 11].map((j) => landAt(j, 1))).toEqual([500, 540, 660, 700, 700]);
    expect(landAt(5, 2)).toBe(350);
    expect(landAt(0, 0.5)).toBe(1000);
  });

  it('sounds every landing far enough from the last to be heard', () => {
    for (const speed of [0.5, 1, 2]) {
      for (let j = 0; j < 12; j++) {
        expect(clickAt(j, speed)).toBeGreaterThanOrEqual(landAt(j, speed));
        if (j > 0) expect(clickAt(j, speed) - clickAt(j - 1, speed)).toBeGreaterThan(28); // SAME_NAME_GAP in core/fx
      }
    }
    expect([0, 1, 2, 3, 4, 5].map((j) => clickAt(j, 1))).toEqual([500, 540, 580, 620, 660, 700]); // 1x is untouched
  });

  it('spins neighbours opposite ways, always ending square', () => {
    expect([0, 1, 2, 3].map(spinOf)).toEqual([360, -450, 540, -360]);
  });

  it('reads the comfort speed', () => {
    expect([0.5, 1, 2, 'off', undefined].map((s) => speedOf(s as 1))).toEqual([0.5, 1, 2, null, 1]);
  });

  it('tilts the same way on both phones and differently for each roll', () => {
    expect(restingTilt(0, 7)).toBe(restingTilt(0, '7'));
    expect(restingTilt(0, 7)).not.toBe(restingTilt(0, 8));
    expect([0, 1, 2, 3, 4, 5].every((i) => Math.abs(restingTilt(i, 12)) <= 7)).toBe(true);
  });

  it('flickers without repeats and never previews the real face', () => {
    for (let j = 0; j < 12; j++) {
      for (let final = 1; final <= 6; final++) {
        const faces = cosmeticFaces(j, 9, 6, final);
        expect(faces).toHaveLength(9);
        expect(faces.every((f) => f >= 1 && f <= 6)).toBe(true);
        expect(faces.every((f, t) => f !== faces[t - 1])).toBe(true);
        expect(faces.at(-1)).not.toBe(final);
      }
    }
    expect(cosmeticFaces(0, 3, 6)).toEqual([4, 3, 2]);
  });

  it('uses more faces only when the tray holds bigger dice', () => {
    expect(cosmeticSides([1, 2])).toBe(6);
    expect(cosmeticSides([1, 11])).toBe(11);
    expect(cosmeticSides([])).toBe(6);
  });

  it('moves only free dice', () => {
    expect(freeSlots([1, 2, BLANK, HIDDEN, 5], [true], [false, false, false, false, true])).toEqual([1, 3]);
  });

  it('spots hidden dice being turned up', () => {
    expect(revealedSlots([HIDDEN, HIDDEN, 3, BLANK], [4, HIDDEN, 5, 6])).toEqual([0]);
  });

  it('rattles busier with more dice, inside the tumble', () => {
    expect(rattlePlan(500, 1)).toHaveLength(6);
    expect(rattlePlan(700, 5)).toHaveLength(14);
    expect(rattlePlan(700, 12)).toHaveLength(14);
    expect(rattlePlan(660, 5).every((c) => c.at >= 0 && c.at <= 700)).toBe(true);
  });
});
