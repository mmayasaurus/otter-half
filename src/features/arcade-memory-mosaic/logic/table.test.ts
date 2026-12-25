import { describe, expect, it } from 'vitest';
import { GRID_CANDIDATES } from './grid';
import { clampOffset, makeTable, scatterOffsets } from './table';

const piecesOf = (cols: number, rows: number, ch: number) => ({ cols, rows, cw: 100, ch, n: cols * rows });
const ALL = Object.values(GRID_CANDIDATES).flat();

describe('makeTable', () => {
  it('matches the reference sizes', () => {
    const size = (c: number, r: number): number[] => {
      const t = makeTable(piecesOf(c, r, 100));
      return [t.tc, t.tr];
    };
    expect(size(3, 4)).toEqual([5, 5]);
    expect(size(4, 6)).toEqual([6, 8]);
    expect(size(6, 8)).toEqual([7, 12]);
    expect(size(8, 12)).toEqual([9, 19]);
  });

  it('has room for every piece on all sixteen grids', () => {
    expect(ALL).toHaveLength(16);
    for (const [c, r] of ALL) {
      for (const ch of [80, 100, 125]) {
        const cut = piecesOf(c, r, ch);
        expect(makeTable(cut).free.length).toBeGreaterThanOrEqual(cut.n);
      }
    }
  });
});

describe('scatter', () => {
  it('puts every piece on the table, off the frame, one to a slot', () => {
    for (const [c, r] of ALL) {
      for (const ch of [80, 100, 125]) {
        const cut = piecesOf(c, r, ch);
        const t = makeTable(cut);
        const s = scatterOffsets(cut, t, 99);
        const slots = new Set<string>();
        for (let p = 0; p < cut.n; p++) {
          const x = (p % c) * 100 + s[p * 2];
          const y = Math.floor(p / c) * ch + s[p * 2 + 1];
          expect(x >= t.left && x + 100 <= t.right && y >= t.top && y + ch <= t.bottom).toBe(true);
          const offFrame = x + 100 <= 0 || x >= t.pw || y + ch <= 0 || y >= t.ph;
          expect(offFrame).toBe(true);
          slots.add(`${Math.floor((x + 50 + t.frameX) / t.slotW)}:${Math.floor((y + ch / 2 + t.frameY) / t.slotH)}`);
        }
        expect(slots.size).toBe(cut.n);
      }
    }
  });

  it('depends only on the seed', () => {
    const cut = piecesOf(6, 8, 100);
    const t = makeTable(cut);
    expect(scatterOffsets(cut, t, 5)).toEqual(scatterOffsets(cut, t, 5));
    expect(scatterOffsets(cut, t, 5)).not.toEqual(scatterOffsets(cut, t, 6));
  });
});

describe('clampOffset', () => {
  it('keeps the whole group on the table', () => {
    const cut = piecesOf(4, 6, 89);
    const t = makeTable(cut);
    const group = [5, 6, 9];
    const far = clampOffset(cut, t, group, { ox: 9999, oy: -9999 });
    expect(far.ox + 300).toBe(t.right);
    expect(far.oy + 89).toBe(t.top);
    expect(clampOffset(cut, t, group, { ox: 3, oy: 4 })).toEqual({ ox: 3, oy: 4 });
  });
});
