import { describe, expect, it, vi } from 'vitest';
import { createDictionary } from './dictionary';
import { letterMask, letterPattern, sharedLetterCount } from './marks';
import { loadTestDictionary, makeTestDictionary } from './testing';
import type { Tier } from './types';

// The real word lists are large; a busy machine needs more than the default five seconds.
vi.setConfig({ testTimeout: 60_000 });

const TIERS: Tier[] = ['common', 'familiar', 'all'];

/** A small deterministic generator for picking samples. */
function sampler(seed: number): (n: number) => number {
  let s = seed;
  return (n) => {
    s = (Math.imul(s, 1103515245) + 12345) & 0x7fffffff;
    return (s >>> 8) % n;
  };
}

const dict = loadTestDictionary('core');
const all = dict.wordsIn(dict.root, Infinity);
const baseText = all.join('\n');
const lengths = [3, 4, 5, 6, 7, 8];
const commonText = lengths.flatMap((n) => dict.common(n)).join('\n');
const familiarText = lengths.flatMap((n) => dict.familiar(n)).join('\n');
const inTier = (word: string, tier: Tier): boolean =>
  tier === 'all' || (tier === 'common' ? dict.isCommon(word) : dict.isFamiliar(word));
const samples = (seed: number, count: number, from: readonly string[] = all): string[] => {
  const pick = sampler(seed);
  return Array.from({ length: count }, () => from[pick(from.length)]);
};
const sortLetters = (word: string): string => [...word].sort().join('');

describe('the core dictionary', () => {
  it('builds in under half a second', () => {
    // Processor time, and the best of a few runs: other work on the machine must not fail the test.
    let best = Infinity;
    for (let i = 0; i < 6 && best >= 500; i++) {
      const started = process.cpuUsage();
      createDictionary({ scope: 'core', version: 't', base: baseText, common: commonText, familiar: familiarText });
      const { user, system } = process.cpuUsage(started);
      best = Math.min(best, (user + system) / 1000);
    }
    expect(best).toBeLessThan(500);
  });

  it('accepts both spellings and rejects nonsense', () => {
    for (const word of ['color', 'colour', 'realise', 'realize', 'zen', 'otter']) expect(dict.has(word), word).toBe(true);
    for (const word of ['zzzzq', 'yeet', '', 'Otter', 'to', 'ottering'.repeat(2)]) expect(dict.has(word), word).toBe(false);
  });
  it('describes itself', () => {
    expect(dict).toMatchObject({ scope: 'core', minLength: 3, maxLength: 8, size: all.length });
    expect(dict.version).toMatch(/^wk1-[0-9a-f]{8}-[0-9a-f]{8}$/);
    for (const scope of ['five', 'long'] as const) expect(loadTestDictionary(scope).version).toBe(dict.version);
  });
  it('lists words by length, sorted, and nothing outside the scope', () => {
    for (let n = 3; n <= 8; n++) {
      const words = dict.words(n);
      expect(words.length).toBeGreaterThan(1000);
      expect(words.every((word, i) => word.length === n && (i === 0 || words[i - 1] < word))).toBe(true);
    }
    expect(dict.words(2)).toEqual([]);
    expect(dict.words(9)).toEqual([]);
    expect(dict.common(3)).toEqual([]);
    expect(dict.common(5)).toContain('otter');
    expect(dict.familiar(3)).toContain('the');
    expect(dict.familiar(5)).toEqual([...dict.familiar(5)].sort());
  });
  it('nests the tiers', () => {
    for (let n = 4; n <= 8; n++) {
      const familiar = new Set(dict.familiar(n));
      expect(dict.common(n).every((word) => familiar.has(word))).toBe(true);
      expect(dict.familiar(n).every((word) => dict.isFamiliar(word) && dict.inBase(word))).toBe(true);
    }
    expect([dict.tierOf('otter'), dict.tierOf('went'), dict.tierOf('sposh'), dict.tierOf('zzzzq')]).toEqual([
      'common', 'familiar', 'all', null,
    ]);
  });
  it('cannot be changed by a caller', () => {
    expect(() => (dict.common(5) as string[]).push('nope')).toThrow(TypeError);
    expect(() => (dict.byMask(letterMask('tide')) as string[]).pop()).toThrow(TypeError);
  });
});

describe('the other scopes', () => {
  it('five holds the five-letter words and no deep finds', () => {
    const five = loadTestDictionary('five');
    expect(five.wordsIn(five.root, Infinity)).toEqual(dict.words(5));
    expect(five.common(5)).toEqual(dict.common(5));
    expect(five.words(5).some((word) => five.isDeepFind(word))).toBe(false);
  });
  it('long adds two-letter and longer words around the core', () => {
    const long = loadTestDictionary('long');
    expect(long).toMatchObject({ minLength: 2, maxLength: 15 });
    expect(long.words(6)).toEqual(dict.words(6));
    expect(long.words(2).length).toBeGreaterThan(100);
    expect(long.has('adventurousness')).toBe(true);
    const words = long.wordsIn(long.root, Infinity);
    expect(words).toHaveLength(long.size);
    expect(words.every((word, i) => i === 0 || words[i - 1] < word)).toBe(true);
  });
});

describe('policy', () => {
  it('never offers a denied word, and denies exact matches only', () => {
    for (let n = 3; n <= 8; n++) expect(dict.familiar(n).filter((word) => dict.isDenied(word))).toEqual([]);
    expect(dict.isDenied('kill')).toBe(true);
    expect(dict.isDenied('skill')).toBe(false);
    expect(dict.has('kill')).toBe(true);
  });
  it('keeps a denied word out of the generated tiers even when a list names it', () => {
    const tiny = makeTestDictionary({ words: ['grim', 'tide'], common: ['grim', 'tide'], familiar: ['grim'], deny: ['grim', 'zq'] });
    expect(tiny.familiar(4)).toEqual(['tide']);
    expect(tiny.tierOf('grim')).toBe('all');
    expect(tiny.isDenied('zq')).toBe(true);
    expect(tiny.isDeepFind('grim')).toBe(false);
  });
  it('awards deep finds only for obscure base forms', () => {
    for (const word of ['sposh', 'sika', 'zoaea']) expect(dict.isDeepFind(word), word).toBe(true);
    for (const word of ['sikas', 'otter', 'went', 'quickly', 'baker', 'tallest', 'kill', 'zen', 'knob', 'aal', 'zzzzq'])
      expect(dict.isDeepFind(word), word).toBe(false);
  });
  it('never celebrates a form of a denied or insulting word', () => {
    const tiny = makeTestDictionary({ words: ['gloomed', 'gloomer', 'gloom', 'zoaea'], deny: ['gloom'] });
    expect(['gloomed', 'gloomer', 'gloom', 'zoaea'].map((word) => tiny.isDeepFind(word))).toEqual([false, false, false, true]);
    // The denied base form need not be a dictionary word itself.
    expect(makeTestDictionary({ words: ['gloomer'], deny: ['gloom'] }).isDeepFind('gloomer')).toBe(false);
    for (const word of ['molester', 'octoroon', 'oriental']) expect([dict.isDeepFind(word), dict.isFamiliar(word)], word).toEqual([false, false]);
  });
  it('knows other forms of a denied word, unless the word or its nearest base is familiar', () => {
    const known = makeTestDictionary({ words: ['spice', 'hive', 'rap'], familiar: ['spice', 'hive', 'rap'], deny: ['spic', 'hiv', 'rape', 'grim'] });
    expect(['spice', 'spices', 'spiced', 'spicer', 'hives', 'raps', 'tide', 'grimalkin'].filter((word) => known.isDeniedForm(word))).toEqual([]);
    expect(['raping', 'rapes', 'spics', 'grimly', 'grimmer'].filter((word) => !known.isDeniedForm(word))).toEqual([]);
    expect([known.isDenied('raping'), known.isDeniedForm('spic')]).toEqual([false, true]);
  });
  it('lets the lexicon count as words but never as generated ones', () => {
    const tiny = makeTestDictionary({ words: ['tide'], vouched: ['yeet', 'hm'] });
    expect([tiny.has('yeet'), tiny.inBase('yeet'), tiny.inLexicon('yeet'), tiny.tierOf('yeet')]).toEqual([true, false, true, 'lexicon']);
    expect(tiny.has('hm')).toBe(true);
    expect(tiny.isDeepFind('yeet')).toBe(false);
    expect([...tiny.words(4), ...tiny.wordsIn(tiny.prefix('y')), ...tiny.subWords('yeet'), ...tiny.anagrams('yeet')]).toEqual(['tide']);
  });
});

describe('prefix descent', () => {
  it('equals a brute-force scan for 500 random prefixes', () => {
    const starting = new Map<string, string[]>();
    for (const word of all) {
      for (let n = 1; n <= 6 && n <= word.length; n++) {
        const list = starting.get(word.slice(0, n));
        if (list) list.push(word);
        else starting.set(word.slice(0, n), [word]);
      }
    }
    const pick = sampler(7);
    for (let i = 0; i < 500; i++) {
      let prefix = all[pick(all.length)].slice(0, 1 + pick(6));
      if (i % 5 === 0) prefix = prefix.slice(0, -1) + String.fromCharCode(97 + pick(26));
      const range = dict.prefix(prefix);
      const expected = starting.get(prefix) ?? [];
      expect(dict.wordsIn(range, Infinity), prefix).toEqual(expected);
      expect(dict.isComplete(range), prefix).toBe(dict.inBase(prefix));
      expect(dict.isEmpty(range), prefix).toBe(expected.length === 0);
    }
  });
  it('answers the documented examples', () => {
    expect(dict.wordsIn(dict.prefix('otter'))).toEqual(['otter', 'ottered', 'ottering', 'otters']);
    expect(dict.isComplete(dict.prefix('otter'))).toBe(true);
    expect(dict.isEmpty(dict.prefix('zzzz'))).toBe(true);
    expect(dict.prefix('')).toEqual(dict.root);
    expect(dict.isComplete(dict.root)).toBe(false);
  });
  it('stays empty below a dead prefix and ignores non-letters', () => {
    const dead = dict.prefix('zzzz');
    expect(dict.isEmpty(dict.extend(dead, 'a'))).toBe(true);
    expect(dict.extend(dead, 'a').depth).toBe(5);
    for (const ch of ['', 'ab', '-', 'A', '{']) expect(dict.isEmpty(dict.extend(dict.root, ch)), ch).toBe(true);
  });
  it('limits its answers', () => {
    expect(dict.wordsIn(dict.root)).toHaveLength(1000);
    expect(dict.wordsIn(dict.prefix('ot'), 2)).toHaveLength(2);
    expect(dict.wordsIn(dict.root, 0)).toEqual([]);
  });
});

describe.each(TIERS)('indexes agree with brute force, tier %s', (tier) => {
  const pool = all.filter((word) => inTier(word, tier));

  it('byMask', () => {
    const masks = new Map<number, string[]>();
    for (const word of pool) masks.set(letterMask(word), [...(masks.get(letterMask(word)) ?? []), word]);
    for (const word of samples(11, 60)) expect(dict.byMask(letterMask(word), tier), word).toEqual(masks.get(letterMask(word)) ?? []);
  });
  it('anagrams', () => {
    const groups = new Map<string, string[]>();
    for (const word of pool) groups.set(sortLetters(word), [...(groups.get(sortLetters(word)) ?? []), word]);
    for (const word of samples(13, 60)) {
      const shuffled = [...word].reverse().join('');
      expect(dict.anagrams(shuffled, tier), word).toEqual(groups.get(sortLetters(word)) ?? []);
    }
  });
  it('subWords', () => {
    for (const rack of samples(17, 50, dict.words(8))) {
      const letters = new Set(rack);
      const expected = pool.filter(
        (word) => word.length >= 4 && [...word].every((ch) => letters.has(ch)) && sharedLetterCount(word, rack) === word.length,
      );
      expect(dict.subWords(rack, { min: 4, tier }), rack).toEqual(expected);
    }
  });
  it('neighbours', () => {
    const differ = (a: string, b: string): number => [...a].filter((ch, i) => ch !== b[i]).length;
    for (const word of samples(19, 60, [...dict.words(4), ...dict.words(5)])) {
      const expected = pool.filter((other) => other.length === word.length && differ(word, other) === 1);
      expect(dict.neighbours(word, tier), word).toEqual(expected);
    }
  });
  it('byPattern', () => {
    for (const word of samples(23, 50)) {
      const pattern = letterPattern(word);
      const expected = pool.filter((other) => other.length === word.length && letterPattern(other) === pattern);
      expect(dict.byPattern(pattern, tier), word).toEqual(expected);
    }
  });
});

describe('documented index examples', () => {
  it('finds them', () => {
    expect(dict.anagrams('stale')).toEqual(expect.arrayContaining(['least', 'slate', 'stale', 'steal', 'tales', 'teals']));
    expect(dict.subWords('lantern')).toHaveLength(91);
    expect(dict.subWords('lantern')).toEqual(expect.arrayContaining(['antler', 'learnt', 'rental', 'lantern']));
    expect(dict.neighbours('cold')).toEqual(expect.arrayContaining(['bold', 'cord', 'colt', 'gold']));
    expect(dict.neighbours('cold')).not.toContain('cold');
    expect(dict.byPattern('abbcd')).toEqual(expect.arrayContaining(['abbey', 'otter']));
    expect(dict.byPattern('xyyzq')).toEqual(dict.byPattern('abbcd'));
  });
  it('returns nothing for input that is not letters', () => {
    expect(dict.anagrams('st4le')).toEqual([]);
    expect(dict.anagrams('')).toEqual([]);
    expect(dict.subWords('--')).toEqual([]);
    expect(dict.byMask(0)).toEqual([]);
    expect(dict.neighbours('')).toEqual([]);
  });
});
