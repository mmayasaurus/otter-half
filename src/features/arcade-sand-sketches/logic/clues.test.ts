import { describe, expect, it } from 'vitest';
import { puzzleById } from '../content/pack';
import { cluesOf, isSolved, maskOfArt, runsOf } from './clues';

const heart = maskOfArt(puzzleById('pebbles-01')!.art);

describe('clues', () => {
  it('reads runs from empty, full, single and alternating lines', () => {
    expect(runsOf([0, 0, 0])).toEqual([]);
    expect(runsOf([1, 1, 1, 1])).toEqual([4]);
    expect(runsOf([0, 0, 1])).toEqual([1]);
    expect(runsOf([1, 0, 1, 0, 1])).toEqual([1, 1, 1]);
    expect(runsOf([1, 2, 1, 1])).toEqual([1, 2]);
  });

  it('derives the Heart', () => {
    expect(cluesOf(heart, 5)).toEqual({ rows: [[1, 1], [5], [5], [3], [1]], cols: [[2], [4], [4], [4], [2]] });
  });

  it('knows when a grid is solved, whatever the pebbles do', () => {
    const clues = cluesOf(heart, 5);
    expect(isSolved(heart, clues)).toBe(true);
    expect(isSolved(heart.map((v) => (v ? 1 : 2)), clues)).toBe(true);
    const off = heart.slice();
    off[0] = 1;
    expect(isSolved(off, clues)).toBe(false);
    const short = heart.slice();
    short[1] = 0;
    expect(isSolved(short, clues)).toBe(false);
  });
});
