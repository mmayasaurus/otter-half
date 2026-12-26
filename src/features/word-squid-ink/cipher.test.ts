import { loadTestDictionary } from '@/kits/word-kit/testing';
import { describe, expect, it } from 'vitest';
import { encipher, forgeRng, makeCipherPuzzle } from '@/kits/word-puzzle-kit';
import {
  applyPatch, cipherBoard, cleanMap, hiddenPairs, ideaPatch, ideaWord, inverse, lettersByFrequency, nextUnsolved, pushUndo, solution, wordIdeas, workingGuess,
} from './cipher';
import type { MapPatch } from './cipher';

describe('locks', () => {
  it('override a guess and evict a letter used elsewhere', () => {
    expect(workingGuess({ a: 'x', b: 'e', c: 't' }, { a: 'e' })).toEqual({ a: 'e', c: 't' });
  });
  it('do not hide a conflict of my own', () => {
    const puzzle = { gen: 1, cipherText: 'ab ab', digest: 0, starters: {} };
    expect([...cipherBoard(puzzle, { a: 'e', b: 'e', z: 'e' }, {}).conflicts]).toEqual(['e']);
    expect([...cipherBoard(puzzle, { a: 'e', z: 'e' }, {}).conflicts]).toEqual([]);
  });
});

describe('the next letter', () => {
  it('goes in reading order and wraps', () => {
    expect(nextUnsolved('Qw qe', {}, null)).toBe('q');
    expect(nextUnsolved('Qw qe', { w: 'a' }, 'q')).toBe('e');
    expect(nextUnsolved('Qw qe', { w: 'a' }, 'e')).toBe('q');
    expect(nextUnsolved('Qw qe', { q: 'a', w: 'b', e: 'c' }, 'w')).toBe('w');
  });
});

describe('a whole cipher', () => {
  const text = 'You were right about the shelf, and the cat.';
  const { puzzle, key } = makeCipherPuzzle(text, forgeRng(11));
  it('is solved by the solution and nothing else', () => {
    const truth = solution(puzzle.cipherText, key);
    expect(cipherBoard(puzzle, truth, puzzle.starters)).toMatchObject({ full: true, solved: true, fill: 1 });
    const [a, b] = Object.keys(truth).filter((c) => !(c in puzzle.starters));
    expect(cipherBoard(puzzle, { ...truth, [a]: truth[b], [b]: truth[a] }, puzzle.starters)).toMatchObject({ full: true, solved: false });
    expect(hiddenPairs(puzzle.cipherText, key, truth)).toEqual([]);
  });
  it('lists what is still hidden, most frequent first', () => {
    const pairs = hiddenPairs(puzzle.cipherText, key, {});
    expect(pairs[0].p).toBe('e'); // level with t
    expect(encipher(pairs[0].p, key)).toBe(pairs[0].c);
    expect(lettersByFrequency(puzzle.cipherText)[0].count).toBe(pairs[0].count);
  });
});

describe('undo', () => {
  it('takes back a whole word in one step and forgets after fifty', () => {
    const map = { a: 'x' };
    const patch = ideaPatch('abc', 'the', { a: 'x', b: 'h' });
    expect(patch).toEqual({ a: 't', c: 'e' });
    const back = inverse(map, patch);
    expect(applyPatch(applyPatch(map, patch), back)).toEqual(map);
    let stack: MapPatch[] = [];
    for (let i = 0; i < 60; i++) stack = pushUndo(stack, { a: null });
    expect(stack).toHaveLength(50);
  });
});

describe('word ideas', () => {
  const dict = { byPattern: (pattern: string) => (pattern === 'abc' ? ['and', 'cat', 'sea', 'tea', 'the'] : []) };
  it('takes words of three to eight letters without an apostrophe', () => {
    expect(ideaWord('“Qwe,')).toBe('qwe');
    expect(ideaWord("Qw'e")).toBeNull();
    expect(ideaWord('qw')).toBeNull();
    expect(ideaWord('abcdefghi')).toBeNull();
  });
  it('agrees with the guesses, reuses no letter and lets none stand for itself', () => {
    expect(wordIdeas(dict, 'qwx', {})).toEqual(['the', 'and', 'cat', 'sea', 'tea']);
    expect(wordIdeas(dict, 'qwx', { w: 'e' })).toEqual(['sea', 'tea']);
    expect(wordIdeas(dict, 'qwx', { w: 'e', z: 't' })).toEqual(['sea']);
    expect(wordIdeas(dict, 'swx', { w: 'e' })).toEqual(['tea']);
  });
});

it('finds the words a cipher begins with in the real dictionary', () => {
  const dict = loadTestDictionary();
  // cipher letters that never clash with the plain ones
  for (const word of ['the', 'and', 'with', 'have', 'that']) {
    const seen = new Map<string, string>();
    const cipher = [...word].map((ch) => {
      if (!seen.has(ch)) seen.set(ch, 'zxqj'[seen.size]);
      return seen.get(ch);
    }).join('');
    expect(wordIdeas(dict, cipher, {}).slice(0, 6), word).toContain(word);
  }
});

it('reads a stored map defensively', () => {
  expect(cleanMap({ a: 'b', c: 4, dd: 'e', f: 'GG' })).toEqual({ a: 'b' });
  expect(cleanMap(null)).toEqual({});
});
