import { describe, expect, it } from 'vitest';
import { ZOOM_MAX, clampView, zoomAt } from './zoom';

const stage = { w: 400, h: 800 };
const square = { w: 1000, h: 1000 };

describe('zoomAt', () => {
  it('keeps the point under the finger still', () => {
    const v = zoomAt({ s: 1, x: 0, y: 0 }, 2, 100, -50);
    // the photo point that was at (100, -50) is now drawn at x + 100 * 2
    expect(v.x + 100 * 2).toBe(100);
    expect(v.y - 50 * 2).toBe(-50);
  });
  it('stays between 1x and 4x', () => {
    expect(zoomAt({ s: 1, x: 0, y: 0 }, 0.2, 0, 0).s).toBe(1);
    expect(zoomAt({ s: 3, x: 0, y: 0 }, 9, 0, 0).s).toBe(ZOOM_MAX);
  });
});

describe('clampView', () => {
  it('centres an axis that still fits and limits the one that does not', () => {
    // 400 px wide at 1x, 1000 px at 2.5x: 300 px spare left and right, 100 px spare up and down
    expect(clampView({ s: 2.5, x: 900, y: -900 }, stage, square)).toEqual({ s: 2.5, x: 300, y: -100 });
    expect(clampView({ s: 1.5, x: 10, y: 60 }, stage, square)).toEqual({ s: 1.5, x: 10, y: 0 });
    expect(clampView({ s: 1, x: 30, y: 30 }, stage, square)).toEqual({ s: 1, x: 0, y: 0 });
  });
});
