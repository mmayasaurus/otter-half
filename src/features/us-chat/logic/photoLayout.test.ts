import { describe, expect, it } from 'vitest';
import { GRID_GAP, fitWithin, photoLayout } from './photoLayout';

const sq = { w: 100, h: 100 };

describe('photoLayout', () => {
  it('one photo keeps its aspect ratio, clamped between 3:4 and 16:9', () => {
    expect(photoLayout(1, [{ w: 400, h: 300 }], 260)).toEqual({ width: 260, height: 195, cells: [{ x: 0, y: 0, w: 260, h: 195 }] });
    expect(photoLayout(1, [{ w: 100, h: 1000 }], 240).height).toBe(320); // 3:4
    expect(photoLayout(1, [{ w: 3000, h: 100 }], 256).height).toBe(144); // 16:9
    expect(photoLayout(1, [{ w: 0, h: 0 }], 200).height).toBe(200);
  });
  it('two photos are two squares side by side', () => {
    const l = photoLayout(2, [sq, sq], 260);
    expect(l.cells).toEqual([{ x: 0, y: 0, w: 129, h: 129 }, { x: 131, y: 0, w: 129, h: 129 }]);
    expect(l.height).toBe(129);
  });
  it('three photos: one tall left at full height, two stacked squares right', () => {
    const l = photoLayout(3, [sq, sq, sq], 260);
    const [left, top, bottom] = l.cells;
    expect(left!.h).toBe(l.height);
    expect(top!.w).toBe(top!.h);
    expect(bottom!.w).toBe(bottom!.h);
    expect(left!.w + GRID_GAP + top!.w).toBeCloseTo(260, 1);
    expect(top!.h + GRID_GAP + bottom!.h).toBeCloseTo(l.height, 1);
    expect(bottom!.y).toBeCloseTo(top!.h + GRID_GAP, 1);
    expect(left!.h).toBeGreaterThan(left!.w);
  });
  it('four photos are a 2 × 2 grid of squares', () => {
    const l = photoLayout(4, [sq, sq, sq, sq], 260);
    expect(l.cells).toHaveLength(4);
    expect(l.cells.every((c) => c.w === 129 && c.h === 129)).toBe(true);
    expect(l.cells.map((c) => [c.x, c.y])).toEqual([[0, 0], [131, 0], [0, 131], [131, 131]]);
    expect(l.height).toBe(260);
  });
  it('handles zero and more than four', () => {
    expect(photoLayout(0, [], 260).cells).toEqual([]);
    expect(photoLayout(9, [], 260).cells).toHaveLength(4);
  });
  it('fitWithin scales the long edge down and never up', () => {
    expect(fitWithin(4000, 3000, 1600)).toEqual({ w: 1600, h: 1200 });
    expect(fitWithin(3000, 4000, 360)).toEqual({ w: 270, h: 360 });
    expect(fitWithin(800, 600, 1600)).toEqual({ w: 800, h: 600 });
  });
});
