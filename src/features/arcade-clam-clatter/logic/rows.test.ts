import { describe, expect, it } from 'vitest';
import { CELLS, COLS, HITS_MAX, KIND } from './constants';
import { advanceWall, baseHits, fullHits, isOldClam, makeRow, startWall } from './rows';
import type { WallCells } from './sim';
import type { Ramp } from './types';

const GLYPH: Record<number, string> = { [KIND.bubble]: 'o', [KIND.left]: '<', [KIND.right]: '>' };
const show = (wall: WallCells): string =>
  Array.from(wall.kinds, (k, i) => (k === KIND.clam ? String(wall.hits[i]) : GLYPH[k] ?? '.')).join(' ');

describe('makeRow: the reference rows for seed 1', () => {
  it.each([
    [1, '2 . . 2 o 1 .', '3 . . 3 o 2 .'],
    [2, '4 3 . 3 . o 4', '5 4 . 4 . o 5'],
    [3, '. 5 3 . . 3 o', '. 6 4 . . 4 o'],
    [7, '7 9 < . o . 7', '9 11 < . o . 9'],
    [8, '8 o 8 . 18 . .', '10 o 10 . 22 . .'],
    [11, '> . . . 14 14 26', '> . . . 16 16 30'],
    [20, '> 25 25 25 o 48 23', '> 30 30 30 o 58 28'],
  ])('row %i', (n, standard, choppy) => {
    expect(show(makeRow(1, n, 'standard'))).toBe(standard);
    expect(show(makeRow(1, n, 'choppy'))).toBe(choppy);
  });
  it('base hits', () => {
    const at = (ramp: Ramp) => [1, 5, 10, 20, 30, 40, 50].map((n) => baseHits(n, ramp));
    expect(at('standard')).toEqual([2, 6, 12, 24, 38, 54, 72]);
    expect(at('choppy')).toEqual([3, 7, 14, 29, 47, 67, 89]);
  });
});

it('200 seeds x 30 rows are fair', () => {
  for (let seed = 1; seed <= 200; seed++) {
    const bubbles = [0, 0, 0];
    for (let n = 1; n <= 30; n++) {
      const { kinds, hits } = makeRow(seed, n, 'standard');
      const base = baseHits(n, 'standard');
      const clams = kinds.filter((k) => k === KIND.clam).length;
      expect(clams).toBeGreaterThanOrEqual(2);
      expect(clams).toBeLessThanOrEqual(5);
      if (kinds.includes(KIND.bubble)) bubbles[Math.floor((n - 1) / 10)]!++;
      if (n < 6) expect(kinds.some((k) => k >= KIND.left)).toBe(false);
      kinds.forEach((k, c) => {
        const h = hits[c]!;
        if (k !== KIND.clam) return expect(h).toBe(0);
        const old = isOldClam(h, n, 'standard');
        if (n < 8) expect(old).toBe(false);
        expect(old || Math.abs(h - base) <= 1).toBe(true);
        return expect(h).toBeLessThanOrEqual(HITS_MAX);
      });
    }
    expect(bubbles).toEqual([9, 8, 7]);
  }
}, 30_000);

describe('the wall moves', () => {
  it('starts with row 1 in field row 2', () => {
    const wall = startWall(1, 'standard');
    expect(show({ kinds: wall.kinds.slice(14, 21), hits: wall.hits.slice(14, 21) })).toBe('2 . . 2 o 1 .');
    expect(show({ kinds: wall.kinds.slice(0, 7), hits: wall.hits.slice(0, 7) })).toBe('. 5 3 . . 3 o');
    expect(wall.kinds.slice(21).every((k) => k === 0)).toBe(true);
  });
  it('a clam in the shallows is ashore; bubbles and currents drift off', () => {
    const wall = { kinds: new Uint8Array(CELLS), hits: new Uint8Array(CELLS) };
    wall.kinds.set([KIND.bubble, KIND.left, KIND.right], 7 * COLS);
    const calm = advanceWall(wall, 1, 4, 'standard');
    expect(calm.ashore).toBe(false);
    expect(calm.kinds.slice(8 * COLS).every((k) => k === 0)).toBe(true);
    wall.kinds[7 * COLS + 5] = KIND.clam;
    wall.hits[7 * COLS + 5] = 3;
    const over = advanceWall(wall, 1, 4, 'standard');
    expect(over.ashore).toBe(true);
    expect(over.hits[8 * COLS + 5]).toBe(3);
  });
  it('fullHits gives every clam its first number back', () => {
    let wall: WallCells = startWall(7, 'choppy');
    for (let n = 4; n <= 9; n++) wall = advanceWall(wall, 7, n, 'choppy');
    const full = fullHits(7, 9, 'choppy');
    wall.kinds.forEach((k, i) => { if (k === KIND.clam) expect(full[i]).toBe(wall.hits[i]); });
  });
});
