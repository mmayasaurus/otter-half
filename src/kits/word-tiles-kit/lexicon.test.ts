/// <reference types="node" />
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { COMMON_THREES, COMMON_TWOS } from './data/common-short';
import { TWO_LETTER_EXTRAS, TWO_LETTER_WORDS } from './data/twos';
import { dictionary, realDictionary } from './fixtures';
import { createTestLexicon, createTileLexicon } from './lexicon';
import { searchMoves } from './search';
import { newGame } from './state';
import type { TileLexicon } from './types';

const PACKAGE_WORDS = readFileSync('node_modules/word-list/words.txt', 'utf8').split(/\r?\n/);

const spells = (lex: TileLexicon, word: string): boolean => {
  let range = lex.root();
  for (const ch of word) range = lex.extend(range, ch);
  return lex.isComplete(range);
};

describe('short words', () => {
  it('the two-letter list is exactly the package list', () => {
    expect(TWO_LETTER_WORDS).toHaveLength(124);
    expect([...TWO_LETTER_WORDS]).toEqual(PACKAGE_WORDS.filter((w) => w.length === 2).sort());
  });

  it('accepts the same two-letter words whether or not the long scope is loaded', () => {
    const inLong = realDictionary('long').words(2);
    expect([...TWO_LETTER_WORDS, ...TWO_LETTER_EXTRAS].sort()).toEqual([...inLong]);
    const lex = createTileLexicon(realDictionary());
    expect(inLong.filter((w) => !lex.has(w))).toEqual([]);
  });

  it('the common lists are clean subsets', () => {
    const core = realDictionary();
    expect(COMMON_TWOS).toHaveLength(39);
    expect(COMMON_TWOS.filter((w) => !TWO_LETTER_WORDS.includes(w))).toEqual([]);
    expect(COMMON_THREES.filter((w) => w.length !== 3 || !core.inBase(w))).toEqual([]);
    expect([...COMMON_TWOS, ...COMMON_THREES].filter((w) => core.isDenied(w))).toEqual([]);
    expect([...COMMON_THREES]).toEqual([...new Set(COMMON_THREES)].sort());
    expect(COMMON_THREES.length).toBeGreaterThanOrEqual(270);
    for (const grim of ['die', 'gun', 'war', 'rip', 'sex', 'ass', 'hoe']) expect(COMMON_THREES).not.toContain(grim);
  });
});

describe('createTileLexicon', () => {
  const core = dictionary(['cat', 'tide', 'tides', 'zax'], new Set(['zq', 'yeet', 'otterishly']));
  const lex = createTileLexicon(core);

  it('answers by length', () => {
    expect(['qi', 'zq', 'xx'].map(lex.has)).toEqual([true, true, false]);
    expect(['cat', 'tide', 'yeet', 'tidez'].map(lex.has)).toEqual([true, true, true, false]);
    expect(['otterishly', 'seaweedier'].map(lex.has)).toEqual([true, false]);
    expect(['go', 'qi', 'cat', 'zax', 'tide', 'yeet'].map(lex.isCommon)).toEqual([true, false, true, false, true, false]);
    expect(lex.version).toBe('wk-test+tiles1');
  });

  it('is memoised per dictionary pair', () => {
    const long = dictionary(['seaweedier', 'zq'], new Set(), 'long');
    expect(createTileLexicon(core)).toBe(lex);
    expect(createTileLexicon(core, null)).toBe(lex);
    const both = createTileLexicon(core, long);
    expect(createTileLexicon(core, long)).toBe(both);
    expect(both).not.toBe(lex);
    expect(both.has('seaweedier')).toBe(true);
    expect([lex.knowsLongWords, both.knowsLongWords]).toEqual([false, true]);
  });

  it('descends the 3-to-8-letter words only, whatever scope it was given', () => {
    const wide = createTileLexicon(dictionary(['qi', 'cat', 'tide', 'seaweeds', 'seaweedier'], new Set(), 'long'));
    expect(['cat', 'tide', 'seaweeds', 'qi', 'seaweedier', 'ca'].map((w) => spells(wide, w))).toEqual([
      true, true, true, false, false, false,
    ]);
    expect(wide.has('seaweedier')).toBe(true);
    expect(['cat', 'tide', 'ti'].map((w) => spells(lex, w))).toEqual([true, true, false]);
  });
});

describe('with the real dictionaries', () => {
  it('searches the same, budget cuts included, whichever scope word-kit hands out', { timeout: 30_000 }, () => {
    const narrow = createTileLexicon(realDictionary());
    const wide = createTileLexicon(realDictionary('long'));
    const state = newGame(1, 'versus'); // this rack holds a blank
    for (const nodeBudget of [2_000, 60_000]) {
      expect(searchMoves(state, wide, { nodeBudget })).toEqual(searchMoves(state, narrow, { nodeBudget }));
    }
    expect([narrow.has('lighthouse'), wide.has('lighthouse')]).toEqual([false, true]);
    expect(createTileLexicon(realDictionary(), realDictionary('long')).has('lighthouse')).toBe(true);
  });
});

describe('createTestLexicon', () => {
  it('knows its words and nothing else', () => {
    const lex = createTestLexicon(['tide', 'at', 'tides', 'at'], ['at', 'zebra']);
    expect(['tide', 'at', 'tides'].map((w) => spells(lex, w))).toEqual([true, true, true]);
    expect(['ti', 'tidess', 'be'].map((w) => spells(lex, w))).toEqual([false, false, false]);
    expect(['at', 'tide', 'zebra'].map(lex.isCommon)).toEqual([true, false, false]);
    expect(lex.has('be')).toBe(false);
    const dead = lex.extend(lex.root(), 'q');
    expect(lex.isEmpty(dead)).toBe(true);
    expect(lex.isEmpty(lex.extend(dead, 'u'))).toBe(true);
  });
});
