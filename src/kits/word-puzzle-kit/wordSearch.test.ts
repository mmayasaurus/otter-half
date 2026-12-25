import { describe, expect, it } from 'vitest';
import { forgeRng } from './stream';
import { fixtureDictionary } from './testing/fixture';
import type { SearchGrid } from './types';
import { fillWordSearch, findPlacement, normalizeSearchWord, placementCells, SEARCH_DIRS } from './wordSearch';

const dict = fixtureDictionary();
const isDenied = (w: string) => dict.isDenied(w);

const LISTS = [
  { words: ['kayak', 'lantern', 'picnic', 'thermos', 'blanket', 'sunrise', 'pebble'], message: 'same time next year' },
  { words: ['pancake', 'crossword', 'slippers', 'coffee', 'laundry', 'bath'], message: 'five more minutes' },
  { words: ['playlist', 'snacks', 'detour', 'postcard', 'tunnel', 'map'], message: 'you pick the next turn' },
  { words: ['tomato', 'basil', 'trowel', 'compost', 'ladybird', 'hose'], message: undefined },
  { words: ['noodles', 'chopsticks', 'candles', 'playlist', 'pudding'], message: 'dinner is on me' },
  { words: ['Ice cream!', 'Crêpes', 'waffle', 'honey'], message: 'Dessert first?' },
  { words: ['puffin', 'heron', 'gannet', 'curlew', 'osprey', 'tern'], message: 'look up' },
  { words: ['teapot', 'biscuit', 'jumper', 'drizzle', 'puddle'], message: undefined },
  { words: ['ferry', 'compass', 'harbour', 'gull', 'ropes'], message: 'our raft' },
  { words: ['fox', 'owl', 'bat', 'hen', 'elk', 'ram'], message: 'night walk' },
];

/** Reads every straight line in all eight directions, sharing no code with the kit. */
function occurrences(grid: SearchGrid, word: string): number {
  const segments = new Set<string>();
  const { size, cells } = grid;
  for (let r = 0; r < size; r++) for (let c = 0; c < size; c++) for (let dr = -1; dr <= 1; dr++) for (let dc = -1; dc <= 1; dc++) {
    if (dr === 0 && dc === 0) continue;
    const er = r + dr * (word.length - 1);
    const ec = c + dc * (word.length - 1);
    if (er < 0 || er >= size || ec < 0 || ec >= size) continue;
    if ([...word].every((ch, i) => cells[(r + dr * i) * size + c + dc * i] === ch)) {
      const ends = [r * size + c, er * size + ec];
      segments.add(`${Math.min(...ends)}-${Math.max(...ends)}`);
    }
  }
  return segments.size;
}

const fill = (words: string[], seed: number, opts: Partial<Parameters<typeof fillWordSearch>[2]> = {}) =>
  fillWordSearch(words, forgeRng(seed), { size: 10, directions: 'medium', isDenied, ...opts });

describe('fillWordSearch', () => {
  it.each(['easy', 'medium', 'hard'] as const)('hides every word exactly once over 200 seeds, %s', (directions) => {
    for (let seed = 0; seed < 200; seed++) {
      const { words, message } = LISTS[seed % LISTS.length];
      const made = fill(words, seed, { directions, hiddenMessage: message });
      if (!made.ok) throw new Error(`seed ${seed}: ${made.reason}`);
      const { grid } = made;
      expect(grid.cells.every((c) => /^[a-z]$/.test(c))).toBe(true);
      expect(grid.placements.map((p) => p.word)).toEqual(words.map(normalizeSearchWord));
      grid.placements.forEach((p, i) => {
        expect(placementCells(grid, i).map((c) => grid.cells[c]).join('')).toBe(p.word);
        expect(occurrences(grid, p.word)).toBe(1);
        if (directions === 'easy') expect([0, 1]).toContain(p.dir);
        if (directions === 'medium') expect(p.dir).toBeLessThan(4);
      });
      for (const rude of ['yuck', 'blah', 'nope', 'drat', 'phooey', 'argh']) expect(occurrences(grid, rude)).toBe(0);
      expect(grid.messageCells.map((c) => grid.cells[c]).join('')).toBe(normalizeSearchWord(message ?? ''));
      expect(grid.messageCells.every((c, i) => i === 0 || c > grid.messageCells[i - 1])).toBe(true);
    }
  }, 120_000);

  it('drops duplicates and keeps the order it was given', () => {
    const made = fill(['Fern', 'moss', 'FERN!', 'ivy'], 3);
    expect(made.ok && made.grid.placements.map((p) => p.word)).toEqual(['fern', 'moss', 'ivy']);
  });

  it('gives every reason, with the words as typed', () => {
    const tooMany = ['ant', 'bee', 'cow', 'dog', 'elk', 'fox', 'gnu', 'hen', 'jay', 'koi', 'owl', 'pug', 'ram'];
    expect(fill([], 1)).toEqual({ ok: false, reason: 'too-short', words: [] });
    expect(fill(['OK!', 'kayak'], 1)).toEqual({ ok: false, reason: 'too-short', words: ['OK!'] });
    expect(fill(['caterpillar', 'moss'], 1)).toEqual({ ok: false, reason: 'too-long', words: ['caterpillar'] });
    expect(fill(tooMany, 1)).toEqual({ ok: false, reason: 'too-many', words: ['ram'] });
    expect(fill(['notebook', 'umbrella', 'daydream', 'campfire', 'lemonade'], 1, { size: 8 }))
      .toEqual({ ok: false, reason: 'too-many', words: ['lemonade'] });
    expect(fill(['Sun', 'sunset', 'map'], 1)).toEqual({ ok: false, reason: 'nested', words: ['Sun', 'sunset'] });
    expect(fill(['live', 'evil'], 1)).toEqual({ ok: false, reason: 'nested', words: ['live', 'evil'] });
    // 'pan' opens pancake, so 'nap' could be found there backwards
    expect(fill(['pancake', 'nap'], 1)).toEqual({ ok: false, reason: 'nested', words: ['pancake', 'nap'] });
    expect(fill(['kayak'], 1, { size: 8, hiddenMessage: 'a'.repeat(60) })).toEqual({ ok: false, reason: 'message-does-not-fit' });
    expect(fill(['notebook', 'umbrella', 'campfire'], 1, { size: 8, directions: 'easy', hiddenMessage: 'ab'.repeat(27) }))
      .toEqual({ ok: false, reason: 'message-does-not-fit' });
  });

  it('says no-fit when nothing can be laid out cleanly', () => {
    expect(fill(['moss', 'fern'], 1, { isDenied: () => true })).toEqual({ ok: false, reason: 'no-fit' });
  }, 30_000);

  it('lets authors write what they like: only accidental words are scanned', () => {
    const picky = (w: string) => w === 'kill' || w === 'last';
    const made = fill(['skillet', 'blast'], 5, { isDenied: picky });
    expect(made.ok).toBe(true);
    if (made.ok) expect(occurrences(made.grid, 'kill')).toBe(1);
  });

  it('counts a palindrome once', () => {
    const made = fill(['kayak', 'level'], 8, { directions: 'hard' });
    expect(made.ok && occurrences(made.grid, 'kayak')).toBe(1);
  });
});

describe('finding', () => {
  it('matches a drawn line in either direction', () => {
    const made = fill(LISTS[0].words, 11);
    if (!made.ok) throw new Error(made.reason);
    const cells = placementCells(made.grid, 2);
    expect(findPlacement(made.grid, cells)).toBe(2);
    expect(findPlacement(made.grid, [...cells].reverse())).toBe(2);
    expect(findPlacement(made.grid, cells.slice(1))).toBe(-1);
    expect(findPlacement(made.grid, [])).toBe(-1);
    expect(() => placementCells(made.grid, 99)).toThrow(RangeError);
  });
  it('normalises words', () => {
    expect(normalizeSearchWord('Ice cream!')).toBe('icecream');
    expect(normalizeSearchWord('Crème brûlée')).toBe('cremebrulee');
  });
  it('lists the eight directions in the stored order', () => {
    expect(SEARCH_DIRS).toEqual([[0, 1], [1, 0], [1, 1], [-1, 1], [0, -1], [-1, 0], [-1, -1], [1, -1]]);
  });
});
