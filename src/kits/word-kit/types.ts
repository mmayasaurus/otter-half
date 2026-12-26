// Every public type and error class of the Word Kit. No imports from the platform: safe in any environment.

/** Lowercase a-z only, already normalised (see normalizeWord). */
export type Word = string;
export type MemberId = string;
/** Nested: common ⊂ familiar ⊂ all. */
export type Tier = 'common' | 'familiar' | 'all';
/** 5 letters · 3 to 8 · 2 to 15. */
export type DictScope = 'five' | 'core' | 'long';
export type Mark = 'anchored' | 'adrift' | 'gone';

/** Every base word that starts with a prefix of `depth` letters: indexes [lo, hi) into the sorted word array. */
export interface PrefixRange {
  lo: number;
  hi: number;
  depth: number;
}

/** Live view of the Raft lexicon, as the dictionary sees it. */
export interface LexiconView {
  isVouched(word: Word): boolean;
  stateOf(word: Word): 'asked' | 'vouched' | 'declined' | undefined;
  canAsk(word: Word): boolean;
}

export interface DictSources {
  scope: DictScope;
  version: string;
  /** One or two newline-separated texts, each sorted by code unit. */
  base: string | string[];
  /** All common-N texts joined with '\n'. */
  common?: string;
  familiar?: string;
  deny?: string;
  /** Words that may be played but are never deep finds. They must be in `base` as well. */
  extra?: string;
  /** Live view of the Raft lexicon; default: empty. */
  lexicon?: LexiconView;
}

export interface Dictionary {
  /** Same string for every scope of one build; store it in puzzle documents. */
  readonly version: string;
  readonly scope: DictScope;
  /** 5 · 3 · 2 */
  readonly minLength: number;
  /** 5 · 8 · 15 */
  readonly maxLength: number;
  /** Number of base words in scope. */
  readonly size: number;

  /** Base list in scope OR vouched Raft lexicon (any length). */
  has(word: Word): boolean;
  inBase(word: Word): boolean;
  /** Vouched only. */
  inLexicon(word: Word): boolean;
  /** On an authored answer list. */
  isCommon(word: Word): boolean;
  /** Common OR on the authored familiar list. */
  isFamiliar(word: Word): boolean;
  /** Exact match on the deny list; works for non-dictionary strings too. */
  isDenied(word: Word): boolean;
  /** Denied itself, or a plural, tense or similar form of a denied word. Never true for a familiar word. */
  isDeniedForm(word: Word): boolean;
  /** Obscure enough to collect. Always false in scope 'five'. */
  isDeepFind(word: Word): boolean;
  tierOf(word: Word): 'common' | 'familiar' | 'all' | 'lexicon' | null;

  /** Base words of that length, sorted; [] outside the scope. */
  words(len: number): readonly Word[];
  /** Answer list for that length (4 to 8), sorted, never denied. */
  common(len: number): readonly Word[];
  /** Common + familiar for that length (3 to 8), sorted, never denied. */
  familiar(len: number): readonly Word[];

  /** Every base word; depth 0. */
  readonly root: PrefixRange;
  prefix(prefix: string): PrefixRange;
  /** One more letter; an empty range means a dead prefix. */
  extend(range: PrefixRange, ch: string): PrefixRange;
  isEmpty(range: PrefixRange): boolean;
  /** The prefix itself is a base word. */
  isComplete(range: PrefixRange): boolean;
  wordsIn(range: PrefixRange, limit?: number): readonly Word[];

  /** Words whose set of distinct letters equals the mask. */
  byMask(mask: number, tier?: Tier): readonly Word[];
  /** Words using exactly these letters, same counts. */
  anagrams(letters: string, tier?: Tier): readonly Word[];
  /** Each letter used at most as often as it appears. */
  subWords(letters: string, opts?: { min?: number; tier?: Tier }): readonly Word[];
  /** Same length, exactly one letter different. */
  neighbours(word: Word, tier?: Tier): readonly Word[];
  /** Same repeated-letter pattern, e.g. 'abbcd'. */
  byPattern(pattern: string, tier?: Tier): readonly Word[];
}

export interface CheckRules {
  /** Default dict.minLength. */
  minLength?: number;
  /** Default dict.maxLength. */
  maxLength?: number;
  /** One letter that must appear (ring heart). */
  mustInclude?: string;
  /** Letters that may be used, any number of times (ring). */
  allowedLetters?: string;
  /** Rack letters, each usable at most as often as it appears. */
  multiset?: string;
  /** Words already played in this round. */
  seen?: ReadonlySet<Word>;
  /** Default true. */
  allowLexicon?: boolean;
}

export type CheckResult =
  | { ok: true; word: Word; tier: 'common' | 'familiar' | 'all' | 'lexicon'; deepFind: boolean }
  | {
      ok: false;
      word: Word | null;
      canVouch: boolean;
      reason: 'not-letters' | 'too-short' | 'too-long' | 'rule' | 'repeat' | 'unknown';
      /** Set when reason is 'rule'. */
      rule?: 'mustInclude' | 'allowedLetters' | 'multiset';
      /** Current lexicon state when reason is 'unknown'. */
      vouch?: 'asked' | 'declined';
    };

/** A secret word as salted per-position hashes. Casual secrecy, not cryptography. */
export interface SealedWord {
  v: 1;
  n: number;
  salt: string;
  slots: number[];
}

/** A secret phrase: `shape` keeps spaces and punctuation and marks every hidden letter with '_'. */
export interface SealedPhrase {
  v: 1;
  shape: string;
  salt: string;
  slots: number[];
  check: number;
}

export interface LexiconEntry {
  word: Word;
  status: 'asked' | 'vouched' | 'declined';
  askedBy: MemberId;
  /** Module id where it was asked. */
  askedIn: string;
  askedAt: number;
  decidedBy?: MemberId;
  decidedAt?: number;
  /** How many times it has been asked (1 on the first ask). */
  asks: number;
}

export type AskOutcome = 'asked' | 'already-asked' | 'already-vouched';
export type LexiconEvent = { type: 'asked' | 'vouched' | 'declined' | 'removed'; entry: LexiconEntry; byMe: boolean };

export interface DeepFind {
  word: Word;
  foundBy: MemberId;
  /** Module id where it was found. */
  foundIn: string;
  foundAt: number;
}

export type DictionaryErrorCode = 'offline' | 'network' | 'stale' | 'corrupt';
export type SealErrorCode = 'invalid' | 'too-long' | 'empty' | 'malformed';
export type LexiconErrorCode =
  | 'invalid' | 'in-dictionary' | 'cooling-off' | 'too-many-pending' | 'full' | 'own-ask' | 'not-found';

/** The dictionary could not be loaded. `code` is for the UI to choose its copy; `message` is for developers. */
export class DictionaryLoadError extends Error {
  readonly code: DictionaryErrorCode;
  constructor(code: DictionaryErrorCode, message = `Dictionary load failed: ${code}`) {
    super(message);
    this.name = 'DictionaryLoadError';
    this.code = code;
  }
}

export class SealError extends Error {
  readonly code: SealErrorCode;
  constructor(code: SealErrorCode, message = `Cannot use this sealed value: ${code}`) {
    super(message);
    this.name = 'SealError';
    this.code = code;
  }
}

export class LexiconError extends Error {
  readonly code: LexiconErrorCode;
  constructor(code: LexiconErrorCode, message = `Lexicon: ${code}`) {
    super(message);
    this.name = 'LexiconError';
    this.code = code;
  }
}
