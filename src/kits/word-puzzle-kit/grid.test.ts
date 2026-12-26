import { TRACE_SCORE } from '@/kits/word-kit';
import { describe, expect, it } from 'vitest';
import { GRID_DICE, rollDice } from './dice';
import { generateGrid, gridNeighbours, solveGrid, wordFromPath } from './grid';
import { forgeRng, openStream } from './stream';
import { FIXTURE_GRID_BAND, fixtureDictionary, smallDictionary } from './testing/fixture';
import type { LetterGrid } from './types';

const dict = fixtureDictionary();
const gridOf = (rows: string): LetterGrid => {
  const cells = rows.trim().split(/\s+/);
  return { gen: 1, size: Math.sqrt(cells.length) as 4 | 5, cells };
};

describe('dice', () => {
  it('are the sixteen tide dice plus nine swell dice', () => {
    expect(GRID_DICE[4]).toHaveLength(16);
    expect(GRID_DICE[5]).toHaveLength(25);
    expect(GRID_DICE[5].slice(0, 16)).toEqual(GRID_DICE[4]);
    const faces = GRID_DICE[4].flat();
    expect(faces).toHaveLength(96);
    expect(faces.filter((f) => 'aeiou'.includes(f))).toHaveLength(37);
  });
  it('roll the golden boards', () => {
    expect(rollDice(openStream(forgeRng(12345)), 4).join(' ')).toBe('p t n o b m n d x e r w l t e o');
    expect(rollDice(openStream(forgeRng(12345)), 5).join(' '))
      .toBe('e n d m t o u t r u b n u s a p g l j r t e h n h');
  });
});

describe('geometry', () => {
  it('lists neighbours clockwise from north', () => {
    expect(gridNeighbours(4, 5)).toEqual([1, 2, 6, 10, 9, 8, 4, 0]);
    expect(gridNeighbours(4, 0)).toEqual([1, 5, 4]);
    expect(gridNeighbours(5, 24)).toEqual([19, 23, 18]);
    expect(() => gridNeighbours(4, 16)).toThrow(RangeError);
  });
  it('spells legal traces and refuses the rest', () => {
    const grid = gridOf('t i d e s a n d qu i t e r o c k');
    expect(wordFromPath(grid, [0, 1, 2, 3])).toBe('tide');
    expect(wordFromPath(grid, [8, 9, 10])).toBe('quit');
    expect(wordFromPath(grid, [7])).toBe('d');
    for (const bad of [[], [0, 1, 0], [0, 2], [3, 4], [0, -1], [15, 16], [0.5], [Number.NaN]]) {
      expect(wordFromPath(grid, bad)).toBeNull();
    }
  });
});

describe('solveGrid', () => {
  it('agrees with a brute-force walk', () => {
    const tiny = smallDictionary({ words: ['tide', 'edit', 'tied', 'diet', 'quit', 'quite', 'nit', 'sand'], common: ['tide', 'quite'] });
    const grid = gridOf('t i d e s a n d qu i t e r o c k');
    const byHand = new Set<string>();
    const walk = (path: number[]) => {
      const word = wordFromPath(grid, path)!;
      if (word.length >= 3 && tiny.inBase(word)) byHand.add(word);
      if (word.length < 5) for (const n of gridNeighbours(4, path[path.length - 1])) if (!path.includes(n)) walk([...path, n]);
    };
    for (let cell = 0; cell < 16; cell++) walk([cell]);
    const found = solveGrid(tiny, grid, 3);
    expect([...found.paths.keys()].sort((a, b) => (a < b ? -1 : 1))).toEqual([...byHand].sort((a, b) => (a < b ? -1 : 1)));
    expect(found.common).toEqual(['quite', 'tide']);
    expect(found.longestCommon).toBe('quite');
    expect(found.maxCommonScore).toBe(TRACE_SCORE(5) + TRACE_SCORE(4));
  });

  it('counts a qu cell as two letters', () => {
    const grid = gridOf('qu i t x x x x x x x x x x x x x');
    const tiny = smallDictionary({ words: ['quit'], common: ['quit'] });
    expect(solveGrid(tiny, grid, 4).paths.get('quit')).toEqual([0, 1, 2]);
    expect(solveGrid(tiny, grid, 5).all).toEqual([]);
  });

  it('keeps denied words in paths but out of every list and score', () => {
    const grid = gridOf('y u c k x x x x x x x x x x x x');
    const found = solveGrid(dict, grid, 3);
    expect(found.paths.get('yuck')).toEqual([0, 1, 2, 3]);
    expect(found.denied).toEqual(['yuck']);
    expect(found.all).not.toContain('yuck');
    expect(found.maxScore).toBe(found.all.reduce((sum, w) => sum + TRACE_SCORE(w.length), 0));
  });

  it('keeps the forms of a denied word out of the lists as well, and never rejects a pool for them', () => {
    const tiny = smallDictionary({ words: ['yucks', 'suck'], denied: ['yuck'] });
    const found = solveGrid(tiny, gridOf('y u c k x x s x x x x x x x x x'), 5);
    expect([...found.paths.keys()]).toEqual(['yucks']);
    expect([found.all, found.denied, found.maxScore]).toEqual([[], [], 0]);
  });

  it('finds the same common words whether three-letter words count or not', () => {
    const grid = generateGrid(dict, forgeRng(4), { size: 4, minLength: 3, band: FIXTURE_GRID_BAND });
    expect(solveGrid(dict, grid, 3).common).toEqual(solveGrid(dict, grid, 4).common);
    expect(solveGrid(dict, grid, 4).all.every((w) => w.length >= 4)).toBe(true);
  });
});

describe('generateGrid', () => {
  it.each([4, 5] as const)('keeps its promises over 300 seeds, size %i', (size) => {
    let relaxed = 0;
    for (let seed = 0; seed < 300; seed++) {
      const grid = generateGrid(dict, forgeRng(seed), { size, minLength: 3, band: FIXTURE_GRID_BAND, plantLongWord: seed % 3 === 0 });
      expect(grid.cells).toHaveLength(size * size);
      const found = solveGrid(dict, grid, 3);
      expect(found.denied).toEqual([]);
      expect(grid.stats).toEqual({ common: found.common.length, all: found.all.length });
      for (const [word, path] of found.paths) if (wordFromPath(grid, path) !== word) throw new Error(`${word} does not trace`);
      if (grid.relaxed) { relaxed++; continue; }
      expect(found.common.length).toBeGreaterThanOrEqual(6);
      expect(found.common.length).toBeLessThanOrEqual(60);
      expect(found.longestCommon!.length).toBeGreaterThanOrEqual(6);
    }
    expect(relaxed).toBeLessThan(15);
  }, 120_000);

  it('hands back its best pool, marked relaxed, when the band is out of reach', () => {
    const grid = generateGrid(dict, forgeRng(1), { size: 4, minLength: 3, band: [500, 600] });
    expect(grid.relaxed).toBe(true);
    expect(solveGrid(dict, grid, 3).denied).toEqual([]);
  });

  it('refuses a bad size', () => {
    expect(() => generateGrid(dict, forgeRng(1), { size: 6 as 5, minLength: 3 })).toThrow(RangeError);
  });
});
