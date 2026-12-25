import { describe, expect, it } from 'vitest';
import { PIECE_COUNTS } from '../types';
import { GRID_CANDIDATES, bigEnough, chooseGrid, countAllowed } from './grid';

describe('chooseGrid', () => {
  it('cuts a 3:4 photo into 3x4, 4x6, 6x8 and 8x12 with no trim', () => {
    const grids = PIECE_COUNTS.map((n) => chooseGrid(1200, 1600, n));
    expect(grids.map((g) => [g.cols, g.rows])).toEqual([[3, 4], [4, 6], [6, 8], [8, 12]]);
    for (const g of grids) {
      expect(g.trimmed).toBe('none');
      expect(g.crop).toEqual({ x: 0, y: 0, w: 1200, h: 1600 });
    }
    expect(grids.map((g) => g.ch)).toEqual([100, 89, 100, 89]);
  });

  it('turns the grid for a 4:3 photo', () => {
    expect(PIECE_COUNTS.map((n) => chooseGrid(1600, 1200, n)).map((g) => [g.cols, g.rows])).toEqual([[4, 3], [6, 4], [8, 6], [12, 8]]);
  });

  it('trims a square photo at 24 pieces by about 8% on each side, centred', () => {
    const g = chooseGrid(1200, 1200, 24);
    expect([g.cols, g.rows]).toEqual([4, 6]);
    expect(g.trimmed).toBe('sides');
    expect(g.crop).toEqual({ x: 100, y: 0, w: 1000, h: 1200 });
    expect(g.ch).toBe(80);
  });

  it('uses the long grids for tall phone shots and panoramas', () => {
    expect([chooseGrid(900, 1600, 12).cols, chooseGrid(900, 1600, 12).rows]).toEqual([3, 4]);
    const pano = chooseGrid(3000, 1000, 12);
    expect([pano.cols, pano.rows]).toEqual([6, 2]);
    expect([chooseGrid(3000, 1000, 24).cols, chooseGrid(3000, 1000, 24).rows]).toEqual([8, 3]);
  });

  it('keeps cells between 4:5 and 5:4, trims from the middle and keeps ch in range, whatever the picture', () => {
    for (const [w, h] of [[3000, 1000], [1000, 3000], [777, 1333], [1601, 900], [640, 640], [500, 4000], [4000, 333]]) {
      for (const n of PIECE_COUNTS) {
        const g = chooseGrid(w, h, n);
        expect(GRID_CANDIDATES[n].some(([c, r]) => c === g.cols && r === g.rows)).toBe(true);
        const aspect = g.crop.w / g.cols / (g.crop.h / g.rows);
        expect(aspect).toBeGreaterThan(0.79);
        expect(aspect).toBeLessThan(1.265);
        expect(g.ch).toBeGreaterThanOrEqual(80);
        expect(g.ch).toBeLessThanOrEqual(125);
        expect(Math.abs(g.crop.x * 2 + g.crop.w - w)).toBeLessThanOrEqual(1);
        expect(Math.abs(g.crop.y * 2 + g.crop.h - h)).toBeLessThanOrEqual(1);
      }
    }
  });
});

describe('minimum size', () => {
  it('needs 48 source pixels per cell each way', () => {
    expect(bigEnough(chooseGrid(384, 576, 96))).toBe(true);
    expect(bigEnough(chooseGrid(383, 576, 96))).toBe(false);
    expect(countAllowed({ kind: 'photo', blobId: 'x', w: 300, h: 400, owned: true }, 96)).toBe(false);
    expect(countAllowed({ kind: 'photo', blobId: 'x', w: 300, h: 400, owned: true }, 12)).toBe(true);
    expect(PIECE_COUNTS.every((n) => countAllowed({ kind: 'scene', sceneId: 'tide-pool' }, n))).toBe(true);
  });
});
