import { describe, expect, it } from 'vitest';
import { arrange } from './arrange';

const card = (id: number, depth = 1, bottle = false) => ({ id, depth, bottle });
const ids = (list: { id: number }[]) => list.map((c) => c.id);

describe('arrange', () => {
  it('leaves one or two cards alone', () => {
    expect(ids(arrange([card(1, 3)]))).toEqual([1]);
    expect(ids(arrange([card(1, 3), card(2, 1)]))).toEqual([1, 2]);
    expect(arrange([])).toEqual([]);
  });
  it('fills from the outside in, stable within a depth', () => {
    expect(ids(arrange(Array.from({ length: 8 }, (_, i) => card(i))))).toEqual([0, 2, 4, 6, 7, 5, 3, 1]);
    expect(ids(arrange(Array.from({ length: 3 }, (_, i) => card(i))))).toEqual([0, 2, 1]);
  });
  it('puts the deepest in the middle and surfaces light', () => {
    const out = arrange([3, 1, 2, 1, 3, 1, 2, 1, 1, 1].map((d, i) => card(i, d))).map((c) => c.depth);
    expect(out).toEqual([1, 1, 1, 2, 3, 3, 2, 1, 1, 1]);
  });
  it('never opens or closes with a bottle', () => {
    for (const n of [3, 8, 10]) {
      for (let at = 0; at < n; at++) {
        for (const depth of [1, 2, 3]) {
          const out = arrange(Array.from({ length: n }, (_, i) => card(i, depth, i === at)));
          expect(out[0]!.bottle || out[n - 1]!.bottle, `${n} cards, bottle dealt at ${at}`).toBe(false);
          expect(new Set(ids(out)).size).toBe(n);
        }
      }
    }
  });
});
