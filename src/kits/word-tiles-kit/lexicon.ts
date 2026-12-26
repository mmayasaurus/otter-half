// What the board needs from a dictionary. Everything the kit assumes about word-kit is in this file.
import type { Dictionary, PrefixRange } from '@/kits/word-kit';
import { COMMON_THREES, COMMON_TWOS } from './data/common-short';
import { TWO_LETTER_EXTRAS, TWO_LETTER_WORDS } from './data/twos';
import type { TileLexicon } from './types';

/** The search never builds main words longer than this, and the base descent holds nothing longer. */
export const MAX_SEARCH_WORD = 8;
const MIN_DESCENT_WORD = 3;

const twos = new Set([...TWO_LETTER_WORDS, ...TWO_LETTER_EXTRAS]);
const commonTwos = new Set(COMMON_TWOS);
const commonThrees = new Set(COMMON_THREES);

type Descent = Pick<TileLexicon, 'root' | 'extend' | 'isEmpty' | 'isComplete'>;

const isEmpty = (r: PrefixRange): boolean => r.lo >= r.hi;

/** Prefix descent by binary search over one array sorted by code unit. */
export function descentOver(sorted: readonly string[]): Descent {
  return {
    root: () => ({ lo: 0, hi: sorted.length, depth: 0 }),
    isEmpty,
    isComplete: (r) => r.lo < r.hi && sorted[r.lo]!.length === r.depth,
    extend(r, ch) {
      const code = ch.charCodeAt(0);
      const at = r.depth;
      // The prefix itself has no character at `at` (NaN compares false), so it sorts before every letter.
      let lo = r.lo;
      let hi = r.hi;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (sorted[mid]!.charCodeAt(at) >= code) hi = mid;
        else lo = mid + 1;
      }
      const from = lo;
      hi = r.hi;
      while (lo < hi) {
        const mid = (lo + hi) >>> 1;
        if (sorted[mid]!.charCodeAt(at) > code) hi = mid;
        else lo = mid + 1;
      }
      return { lo: from, hi: lo, depth: at + 1 };
    },
  };
}

const sortedUnique = (words: Iterable<string>): string[] => [...new Set(words)].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0));

/**
 * The descent over the 3-to-8-letter base words. A `core` dictionary already is exactly that. word-kit may hand
 * out a larger scope instead (once the long list is loaded, asking for 'core' returns it), and searching that
 * would change the step count and with it any budget-cut result, so a private array is built from the same words.
 */
function coreDescent(core: Dictionary): Descent {
  if (core.minLength === MIN_DESCENT_WORD && core.maxLength === MAX_SEARCH_WORD) {
    const root = core.prefix('');
    return {
      root: () => root,
      extend: (r, ch) => core.extend(r, ch),
      isEmpty,
      isComplete: (r) => core.isComplete(r),
    };
  }
  let built: Descent | null = null;
  const get = (): Descent => {
    if (!built) {
      const words: string[] = [];
      for (let len = MIN_DESCENT_WORD; len <= MAX_SEARCH_WORD; len++) for (const w of core.words(len)) words.push(w);
      built = descentOver(sortedUnique(words));
    }
    return built;
  };
  return {
    root: () => get().root(),
    extend: (r, ch) => get().extend(r, ch),
    isEmpty,
    isComplete: (r) => get().isComplete(r),
  };
}

function build(core: Dictionary, long: Dictionary | null): TileLexicon {
  const isCommon = (word: string): boolean => {
    if (word.length === 2) return commonTwos.has(word);
    if (word.length === 3) return commonThrees.has(word);
    return word.length >= 4 && word.length <= MAX_SEARCH_WORD && core.isCommon(word);
  };
  const isFamiliar = (word: string): boolean =>
    isCommon(word) || (word.length >= 3 && word.length <= MAX_SEARCH_WORD && core.isFamiliar(word));
  return {
    version: `${core.version}+tiles1`,
    knowsLongWords: long !== null || core.maxLength > MAX_SEARCH_WORD,
    // `core.has` and `long.has` are live views of the Raft lexicon: a vouched word counts from the moment it is vouched.
    has: (word) => {
      if (word.length === 2 && twos.has(word)) return true;
      if (core.has(word)) return true;
      return long !== null && word.length > MAX_SEARCH_WORD && long.has(word);
    },
    isCommon,
    isFamiliar,
    // word-kit also knows the plurals, tenses and other forms of what it denies, and tells them from look-alikes.
    isDenied: core.isDeniedForm,
    ...coreDescent(core),
  };
}

const memo = new WeakMap<Dictionary, { alone?: TileLexicon; withLong: WeakMap<Dictionary, TileLexicon> }>();

/** The board's view of the word-kit dictionary. Memoised per `core` (and `long`), so calling it in a render is free. */
export function createTileLexicon(core: Dictionary, long: Dictionary | null = null): TileLexicon {
  let entry = memo.get(core);
  if (!entry) {
    entry = { withLong: new WeakMap() };
    memo.set(core, entry);
  }
  if (!long) return (entry.alone ??= build(core, null));
  let lex = entry.withLong.get(long);
  if (!lex) {
    lex = build(core, long);
    entry.withLong.set(long, lex);
  }
  return lex;
}

/**
 * A tiny in-memory lexicon for tests: exactly `words` (any length) and nothing else, not even the two-letter list.
 * `common` defaults to all of them.
 */
export function createTestLexicon(words: readonly string[], common: readonly string[] = words): TileLexicon {
  const all = sortedUnique(words);
  const known = new Set(all);
  const chosen = new Set(common);
  return {
    version: `test-${all.length}+tiles1`,
    knowsLongWords: all.some((w) => w.length > MAX_SEARCH_WORD),
    has: (word) => known.has(word),
    isCommon: (word) => known.has(word) && chosen.has(word),
    ...descentOver(all),
  };
}
