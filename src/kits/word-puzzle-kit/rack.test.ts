import { TRACE_SCORE } from '@/kits/word-kit';
import { describe, expect, it } from 'vitest';
import { answerPool } from './answers';
import { generateRack, solveRack } from './rack';
import { scramble } from './scramble';
import { forgeRng } from './stream';
import { FIXTURE_COMMON } from './testing/fixtureWords';
import { FIXTURE_RACK_BAND, fixtureDictionary, smallDictionary, sortLetters } from './testing/fixture';

const dict = fixtureDictionary();
const hidesDenied = (text: string) => {
  for (let i = 0; i < text.length; i++) for (let j = i + 4; j <= text.length; j++) if (dict.isDenied(text.slice(i, j))) return true;
  return false;
};

describe('scramble', () => {
  it('never spells a word, never hides a rude one, over the whole answer pool', () => {
    for (const word of FIXTURE_COMMON) {
      for (const seed of [1, 2, 3]) {
        const text = scramble(dict, word, forgeRng(seed));
        expect(sortLetters(text)).toBe(sortLetters(word));
        expect(text).not.toBe(word);
        expect(dict.inBase(text)).toBe(false);
        expect(hidesDenied(text)).toBe(false);
      }
    }
  });
  it('mixes well when it can', () => {
    for (const word of answerPool(dict, 7)) {
      const text = scramble(dict, word, forgeRng(9));
      expect(text[0]).not.toBe(word[0]);
      expect([...text].filter((c, i) => c !== word[i]).length).toBeGreaterThanOrEqual(4);
    }
  });
  it('copes with words that have few arrangements', () => {
    for (const word of ['mama', 'noon', 'aab']) {
      const text = scramble(dict, word, forgeRng(2));
      expect(text).not.toBe(word);
      expect(sortLetters(text)).toBe(sortLetters(word));
      expect(dict.inBase(text)).toBe(false);
    }
    expect(scramble(dict, 'aaa', forgeRng(2))).toBe('aaa'); // nothing else exists; the function stays total
    expect(() => scramble(dict, 'ab', forgeRng(1))).toThrow(RangeError);
  });
  it('avoids a tangle that is itself an anagram', () => {
    const texts = Array.from({ length: 200 }, (_, seed) => scramble(dict, 'stale', forgeRng(seed)));
    for (const w of ['least', 'slate', 'steal', 'tales', 'teals']) expect(texts).not.toContain(w);
  });
});

describe('generateRack', () => {
  it.each([6, 7] as const)('keeps its promises, %i letters', (length) => {
    let relaxed = 0;
    for (let seed = 0; seed < 150; seed++) {
      const rack = generateRack(dict, forgeRng(seed), { length, band: FIXTURE_RACK_BAND });
      const text = rack.letters.join('');
      expect(answerPool(dict, length).some((w) => sortLetters(w) === sortLetters(text))).toBe(true);
      expect(dict.inBase(text)).toBe(false);
      expect(hidesDenied(text)).toBe(false);
      expect(dict.subWords(text, { min: 4 }).some((w) => dict.isDenied(w))).toBe(false);
      const found = solveRack(dict, rack, 3);
      expect(rack.stats).toEqual({ common: found.common.length, all: found.all.length });
      if (rack.relaxed) relaxed++;
      else expect(found.common.length >= 3 && found.common.length <= 30).toBe(true);
    }
    expect(relaxed).toBe(0);
  });
  it('relaxes to the nearest rack when the band is out of reach', () => {
    const rack = generateRack(dict, forgeRng(1), { length: 7, band: [200, 300] });
    expect(rack.relaxed).toBe(true);
    expect(dict.inBase(rack.letters.join(''))).toBe(false);
  });
  it('throws only when no word is usable at all', () => {
    const vowelless = smallDictionary({ words: [], common: ['rhythms'] });
    expect(() => generateRack(vowelless, forgeRng(1), { length: 7 })).toThrow(/no usable word/);
    expect(() => generateRack(dict, forgeRng(1), { length: 8 as 7 })).toThrow(RangeError);
  });
});

describe('solveRack', () => {
  it('sorts longest first, drops denied words and adds up the scores', () => {
    const tiny = smallDictionary({ words: ['nope', 'eon', 'one', 'pen', 'open'], common: ['open', 'phone'], denied: ['nope'] });
    const found = solveRack(tiny, { gen: 1, letters: [...'penoh'] }, 3);
    expect(found.all).toEqual(['phone', 'open', 'eon', 'one', 'pen']);
    expect(found.common).toEqual(['phone', 'open']);
    expect(found.fullLength).toEqual(['phone']);
    expect(found.maxScore).toBe(TRACE_SCORE(5) + TRACE_SCORE(4) + 3 * TRACE_SCORE(3));
    expect(found.maxCommonScore).toBe(TRACE_SCORE(5) + TRACE_SCORE(4));
  });
  it('drops the plurals and tenses of denied words too, not their look-alikes', () => {
    const tiny = smallDictionary({ words: ['nopes', 'pens', 'penoh'], common: ['pen'], denied: ['nope'] });
    expect(solveRack(tiny, { gen: 1, letters: [...'penohs'] }, 3).all).toEqual(['penoh', 'pens', 'pen']);
  });
});
