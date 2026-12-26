// The dictionary itself: pure, synchronous, built once from plain text. One sorted array serves membership,
// prefix descent (binary search, no trie) and lazily built indexes.
import { letterMask, letterPattern } from './marks';
import { lettersOf } from './normalize';
import { derivedStems, formStems, stems } from './stems';
import type { DictScope, DictSources, Dictionary, LexiconView, PrefixRange, Tier, Word } from './types';

export const SCOPE_LENGTHS: Readonly<Record<DictScope, readonly [number, number]>> = {
  five: [5, 5],
  core: [3, 8],
  long: [2, 15],
};

export const LEXICON_WORD = /^[a-z]{2,15}$/;

const EMPTY_LEXICON: LexiconView = {
  isVouched: () => false,
  stateOf: () => undefined,
  canAsk: (word) => LEXICON_WORD.test(word),
};

const NONE: readonly Word[] = Object.freeze([]);

// checkWord needs the live lexicon behind a dictionary; keeping it here leaves the public interface small.
const lexicons = new WeakMap<Dictionary, LexiconView>();
export function lexiconOf(dict: Dictionary): LexiconView {
  return lexicons.get(dict) ?? EMPTY_LEXICON;
}

function lines(text: string | undefined): string[] {
  if (!text) return [];
  const out = text.split('\n');
  return out.includes('') ? out.filter((line) => line !== '') : out;
}

function mergeSorted(a: Word[], b: Word[]): Word[] {
  if (a.length === 0) return b;
  if (b.length === 0) return a;
  const out: Word[] = [];
  let i = 0;
  let j = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) j++;
    else out.push(a[i] < b[j] ? a[i++] : b[j++]);
  }
  while (i < a.length) out.push(a[i++]);
  while (j < b.length) out.push(b[j++]);
  return out;
}

function groupByLength(words: Iterable<Word>): Map<number, Word[]> {
  const out = new Map<number, Word[]>();
  for (const word of words) {
    const bucket = out.get(word.length);
    if (bucket) bucket.push(word);
    else out.set(word.length, [word]);
  }
  return out;
}

function addTo<K>(map: Map<K, Word[]>, key: K, word: Word): void {
  const bucket = map.get(key);
  if (bucket) bucket.push(word);
  else map.set(key, [word]);
}

function letterCounts(letters: string): Uint8Array {
  const counts = new Uint8Array(26);
  for (let i = 0; i < letters.length; i++) counts[letters.charCodeAt(i) - 97]++;
  return counts;
}

/** Does `word` fit into the letter counts of a rack? */
function fits(word: Word, rack: Uint8Array): boolean {
  const used = new Uint8Array(26);
  for (let i = 0; i < word.length; i++) {
    const c = word.charCodeAt(i) - 97;
    if (++used[c] > rack[c]) return false;
  }
  return true;
}

export function createDictionary(sources: DictSources): Dictionary {
  const { scope, version } = sources;
  const [minLength, maxLength] = SCOPE_LENGTHS[scope];
  const lexicon = sources.lexicon ?? EMPTY_LEXICON;

  const texts = Array.isArray(sources.base) ? sources.base : [sources.base];
  const all = texts.map((text) => lines(text)).reduce(mergeSorted, []);
  Object.freeze(all);
  const base = new Set(all);
  const byLength = groupByLength(all);
  for (const bucket of byLength.values()) Object.freeze(bucket);

  const deny = new Set(lines(sources.deny));
  const extra = new Set(lines(sources.extra));
  // Authored words outside this scope's base are ignored; a denied word can never slip into a generated tier.
  const usable = (word: Word): boolean => base.has(word) && !deny.has(word);
  const common = new Set(lines(sources.common).filter(usable).sort());
  const familiarOnly = lines(sources.familiar).filter((word) => usable(word) && !common.has(word)).sort();
  const familiar = new Set(mergeSorted([...common], familiarOnly));
  const commonByLength = groupByLength(common);
  const familiarByLength = groupByLength(familiar);
  for (const bucket of [...commonByLength.values(), ...familiarByLength.values()]) Object.freeze(bucket);

  const inTier = (word: Word, tier: Tier): boolean =>
    tier === 'all' || (tier === 'common' ? common.has(word) : familiar.has(word));
  const only = (words: readonly Word[] | undefined, tier: Tier): readonly Word[] => {
    if (!words) return NONE;
    return tier === 'all' ? words : Object.freeze(words.filter((word) => inTier(word, tier)));
  };

  const isDenied = (word: Word): boolean => deny.has(word);
  // The familiar list was read by a person, so a look-alike there is only what it seems, and so are its forms:
  // the longest base that is either denied or familiar decides ('hives' is from hive, 'raping' is not from rap).
  const isDeniedForm = (word: Word): boolean => {
    if (isDenied(word)) return true;
    if (familiar.has(word)) return false;
    const base = formStems(word).find((stem) => isDenied(stem) || familiar.has(stem));
    return base !== undefined && isDenied(base);
  };

  // ---- lazy indexes ---------------------------------------------------------------------------------------
  let wordMasks: Int32Array | null = null;
  const masks = (): Int32Array => (wordMasks ??= Int32Array.from(all, letterMask));

  let maskMap: Map<number, Word[]> | null = null;
  const maskIndex = (): Map<number, Word[]> => {
    if (!maskMap) {
      maskMap = new Map();
      const m = masks();
      for (let i = 0; i < all.length; i++) addTo(maskMap, m[i], all[i]);
      for (const bucket of maskMap.values()) Object.freeze(bucket);
    }
    return maskMap;
  };

  const ladders = new Map<number, Map<string, Word[]>>();
  const ladderIndex = (len: number): Map<string, Word[]> => {
    let index = ladders.get(len);
    if (!index) {
      index = new Map();
      for (const word of byLength.get(len) ?? NONE) {
        for (let i = 0; i < len; i++) addTo(index, `${word.slice(0, i)}_${word.slice(i + 1)}`, word);
      }
      ladders.set(len, index);
    }
    return index;
  };

  const patterns = new Map<number, Map<string, Word[]>>();
  const patternIndex = (len: number): Map<string, Word[]> => {
    let index = patterns.get(len);
    if (!index) {
      index = new Map();
      for (const word of byLength.get(len) ?? NONE) addTo(index, letterPattern(word), word);
      for (const bucket of index.values()) Object.freeze(bucket);
      patterns.set(len, index);
    }
    return index;
  };

  // ---- prefix descent -------------------------------------------------------------------------------------
  /** First index in [lo, hi) whose letter at `depth` is >= code; the prefix itself sorts before any letter. */
  const lowerBound = (lo: number, hi: number, depth: number, code: number): number => {
    while (lo < hi) {
      const mid = (lo + hi) >>> 1;
      const word = all[mid];
      if ((word.length > depth ? word.charCodeAt(depth) : 0) < code) lo = mid + 1;
      else hi = mid;
    }
    return lo;
  };
  const root: PrefixRange = Object.freeze({ lo: 0, hi: all.length, depth: 0 });
  const extend = (range: PrefixRange, ch: string): PrefixRange => {
    const depth = range.depth + 1;
    const code = ch.length === 1 ? ch.charCodeAt(0) : 0;
    if (range.lo >= range.hi || code < 97 || code > 122) return { lo: range.lo, hi: range.lo, depth };
    const lo = lowerBound(range.lo, range.hi, range.depth, code);
    return { lo, hi: lowerBound(lo, range.hi, range.depth, code + 1), depth };
  };

  const dict: Dictionary = {
    version,
    scope,
    minLength,
    maxLength,
    size: all.length,
    root,

    has: (word) => base.has(word) || lexicon.isVouched(word),
    inBase: (word) => base.has(word),
    inLexicon: (word) => lexicon.isVouched(word),
    isCommon: (word) => common.has(word),
    isFamiliar: (word) => familiar.has(word),
    isDenied,
    isDeniedForm,
    isDeepFind: (word) =>
      scope !== 'five' &&
      word.length >= 4 &&
      base.has(word) &&
      !familiar.has(word) &&
      !extra.has(word) &&
      !isDeniedForm(word) &&
      !stems(word).some((stem) => base.has(stem)) &&
      !derivedStems(word).some((stem) => familiar.has(stem) || extra.has(stem)),
    tierOf: (word) => {
      if (common.has(word)) return 'common';
      if (familiar.has(word)) return 'familiar';
      if (base.has(word)) return 'all';
      return lexicon.isVouched(word) ? 'lexicon' : null;
    },

    words: (len) => byLength.get(len) ?? NONE,
    common: (len) => commonByLength.get(len) ?? NONE,
    familiar: (len) => familiarByLength.get(len) ?? NONE,

    prefix: (prefix) => [...prefix].reduce<PrefixRange>(extend, root),
    extend,
    isEmpty: (range) => range.lo >= range.hi,
    isComplete: (range) => range.lo < range.hi && all[range.lo].length === range.depth,
    wordsIn: (range, limit = 1000) =>
      Object.freeze(all.slice(range.lo, Math.min(range.hi, range.lo + Math.max(0, limit)))),

    byMask: (mask, tier = 'all') => only(maskIndex().get(mask), tier),
    anagrams: (letters, tier = 'all') => {
      const rack = letters.toLowerCase();
      if (!/^[a-z]+$/.test(rack)) return NONE;
      const counts = letterCounts(rack);
      const found = (maskIndex().get(letterMask(rack)) ?? NONE).filter(
        (word) => word.length === rack.length && inTier(word, tier) && fits(word, counts),
      );
      return Object.freeze(found);
    },
    subWords: (letters, { min = 3, tier = 'all' } = {}) => {
      const rack = lettersOf(letters);
      if (rack.length === 0) return NONE;
      const outside = ~letterMask(rack);
      const counts = letterCounts(rack);
      const m = masks();
      const found: Word[] = [];
      for (let i = 0; i < all.length; i++) {
        if ((m[i] & outside) !== 0) continue;
        const word = all[i];
        if (word.length >= min && word.length <= rack.length && inTier(word, tier) && fits(word, counts)) found.push(word);
      }
      return Object.freeze(found);
    },
    neighbours: (word, tier = 'all') => {
      const index = ladderIndex(word.length);
      const found: Word[] = [];
      for (let i = 0; i < word.length; i++) {
        for (const other of index.get(`${word.slice(0, i)}_${word.slice(i + 1)}`) ?? NONE) {
          // Two different words of one length share at most one bucket, so nothing is found twice.
          if (other !== word && inTier(other, tier)) found.push(other);
        }
      }
      return Object.freeze(found.sort());
    },
    byPattern: (pattern, tier = 'all') => {
      const canonical = letterPattern(pattern);
      return only(patternIndex(canonical.length).get(canonical), tier);
    },
  };
  Object.freeze(dict);
  lexicons.set(dict, lexicon);
  return dict;
}
