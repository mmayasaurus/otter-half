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

  it('counts every form of a denied word as denied, unless an authored list holds it', () => {
    // Made-up base forms, so the rule is tested and not word-kit's list of the day.
    const words = ['grim', 'dolty', 'blore', 'zot', 'grimy', 'blot', 'zots'];
    const strict = createTileLexicon(dictionary([...words], new Set(), 'core', ['grim', 'dolty', 'blore', 'zot']));
    const denied = `grim grims grimmed grimmer grimmest grimming grimly grimman dolties doltier doltied doltyish
      blores blored bloring blorer blorish zots zotted zotters zotting`.split(/\s+/);
    expect(denied.filter((w) => !strict.isDenied!(w) && !strict.isFamiliar!(w))).toEqual([]);
    // Not forms: the word merely starts the same way, or only a dropped e would make it one.
    expect(['blot', 'blors', 'grimoire', 'grimalkin', 'zotland', 'zo', 'tide'].filter((w) => strict.isDenied!(w))).toEqual([]);
    // `grimy` is on an authored list here, so a person has judged it.
    expect([strict.isCommon('grimy'), strict.isDenied!('grimy')]).toEqual([true, false]);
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
  it('leaves out plurals and tenses of what word-kit denies, and nothing a list calls everyday', () => {
    const core = realDictionary();
    const lex = createTileLexicon(core);
    const all = [3, 4, 5, 6, 7, 8].flatMap((n) => core.words(n));
    const curated = [4, 5, 6, 7, 8].flatMap((n) => core.common(n));
    expect(curated.filter((w) => lex.isDenied!(w))).toEqual([]);
    expect(COMMON_THREES.filter((w) => lex.isDenied!(w))).toEqual([]);
    const plain = all.filter((w) => /[^s]s$/.test(w) && core.isDenied(w.slice(0, -1)) && !lex.isFamiliar!(w));
    expect(plain.length).toBeGreaterThan(20);
    expect(plain.filter((w) => !lex.isDenied!(w))).toEqual([]);
    // A look-alike of a denied word is an ordinary word, and the otter may play it.
    expect(['spices', 'spiced', 'hives', 'heroines'].filter((w) => !core.has(w) || lex.isDenied!(w))).toEqual([]);
    // Suggestions lose only a sliver of the dictionary, and `has` is untouched: people may play them all.
    expect(all.filter((w) => lex.isDenied!(w)).length).toBeLessThan(all.length / 100);
    expect(all.filter((w) => !lex.has(w))).toEqual([]);
  });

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
