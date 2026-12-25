import { describe, expect, it } from 'vitest';
import { cluesOf, countTraced, isSolved, maskOfArt } from '../logic/clues';
import { PACK_MAX_RUNS, type PuzzleSize } from '../logic/constants';
import { solveGrid } from '../logic/solver';
import { suggestRepairs } from '../logic/validate';
import { PROMPTS } from './prompts';
import { PAGES, PUZZLES, puzzleById } from './pack';

const at = (size: number) => (i: number): string => `r${Math.floor(i / size) + 1}c${(i % size) + 1}`;

describe('the Sketchbook', () => {
  it('has ten pages of twelve, in the sizes promised', () => {
    expect(PAGES).toHaveLength(10);
    for (const page of PAGES) expect(page.puzzles, page.id).toHaveLength(12);
    const count = (n: number): number => PUZZLES.filter((p) => p.size === n).length;
    expect([5, 8, 10, 12].map(count)).toEqual([24, 36, 42, 18]);
  });

  it('has its own ids, titles and pictures', () => {
    expect(new Set(PUZZLES.map((p) => p.id)).size).toBe(120);
    expect(new Set(PUZZLES.map((p) => p.art.join('/').replace(/[^./]/g, '#'))).size).toBe(120);
    PUZZLES.forEach((p) => {
      expect(p.id).toBe(`${p.page.id}-${String(p.number).padStart(2, '0')}`);
      expect(p.title, p.id).toMatch(/^[A-Z][a-z ]{1,21}$/);
      expect(puzzleById(p.id)).toBe(p);
    });
  });

  it.each(PUZZLES.map((p) => [p.id, p] as const))('%s is drawn right and needs no guessing', (_id, p) => {
    expect(p.art.every((row) => row.length === p.size && /^[.atcvmpbrsykw]+$/.test(row))).toBe(true);
    const mask = maskOfArt(p.art);
    const clues = cluesOf(mask, p.size);
    const share = countTraced(mask) / mask.length;
    expect(share).toBeGreaterThanOrEqual(0.3);
    expect(share).toBeLessThanOrEqual(0.88);
    expect(Math.max(...[...clues.rows, ...clues.cols].map((c) => c.length))).toBeLessThanOrEqual(PACK_MAX_RUNS[p.size as PuzzleSize]);
    const r = solveGrid(p.size, clues);
    if (r.status !== 'solved') {
      const open = r.status === 'stuck' ? r.unknown.map(at(p.size)).join(' ') : 'contradiction';
      const fixes = suggestRepairs(mask, p.size).flips.map((f) => `${f.to ? '+' : '-'}${at(p.size)(f.i)}`).join(' ');
      throw new Error(`${p.id} "${p.title}" is stuck at ${open}. Try: ${fixes || 'a redraw'}`);
    }
    expect(r.grid).toEqual(mask.map((v) => (v ? 1 : 2)));
    expect(isSolved(r.grid, clues)).toBe(true);
  });
});

it('has forty different prompts', () => {
  expect(PROMPTS).toHaveLength(40);
  expect(new Set(PROMPTS).size).toBe(40);
  for (const p of PROMPTS) expect(p.length).toBeLessThanOrEqual(48);
});
