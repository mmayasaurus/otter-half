// Puzzle Forge — payload and result shapes. Payload shapes only ever grow by optional fields (spec 4.1).
import type { Word } from '@/kits/word-kit';

/** A seeded source of floats in [0, 1). The Game kit's `rng(seed)` object and a bare function both fit. */
export type Rng = (() => number) | { next(): number };

// ── Letter grid (Tidepool) ──────────────────────────────────────────────────────────────────────────────
export interface LetterGrid {
  gen: number;
  size: 4 | 5;
  /** Row-major, size*size entries; each 'a'..'z' or 'qu'. */
  cells: string[];
  /** Generation-time counts, display only. */
  stats?: { common: number; all: number };
  /** Produced by the fallback (spec 4.3 step 6). */
  relaxed?: true;
}
export interface GridSolution {
  /** Every traceable base word of minLength+, one path each (denied words included). */
  paths: ReadonlyMap<Word, number[]>;
  /** Keys of `paths` minus denied words, sorted a-z. */
  all: Word[];
  /** Words the player is expected to find (`isExpected`), 4+ letters, sorted a-z. */
  common: Word[];
  /** Sum of TRACE_SCORE over `all`. */
  maxScore: number;
  /** Sum of TRACE_SCORE over `common`. */
  maxCommonScore: number;
  longestCommon: Word | null;
  /** Traceable denied words of 4+ letters (generation gate). */
  denied: Word[];
}

// ── Ring (Anemone) ──────────────────────────────────────────────────────────────────────────────────────
export interface RingPuzzle {
  gen: number;
  heart: string;
  /** Six petals in a-z order. */
  petals: string[];
  relaxed?: true;
}
export interface RingSolution {
  /** Words the player is expected to find (`isExpected`); sorted a-z. */
  required: Word[];
  /** Other base words that fit, not denied; sorted a-z. */
  bonus: Word[];
  /** Required or bonus words using all seven letters. */
  fullBlooms: Word[];
  /** Sum of RING_SCORE over `required`. */
  maxScore: number;
}
export type RingFromWord =
  | { ok: true; puzzle: RingPuzzle; requiredCount: number; bonusCount: number; fullBloomCount: number; seedIsWord: boolean }
  | { ok: false; reason: 'need-seven-distinct' | 'too-few-answers' | 'too-many-answers' };

// ── Rack and tangle (Flotsam, Tide Table) ───────────────────────────────────────────────────────────────
export interface RackPuzzle {
  gen: number;
  /** Display order, never spells a word. */
  letters: string[];
  stats?: { common: number; all: number };
  relaxed?: true;
}
export interface RackSolution {
  /** Every base word, denied ones left out. All lists run longest first, then a-z. */
  all: Word[];
  /** Words the player is expected to find (`isExpected`), 4+ letters. */
  common: Word[];
  /** Words using every letter. */
  fullLength: Word[];
  maxScore: number;
  maxCommonScore: number;
}

// ── Ladder (Stepping Stones, Tide Table) ────────────────────────────────────────────────────────────────
export interface LadderPuzzle {
  gen: number;
  start: Word;
  target: Word;
  /** Fewest steps through any base word. */
  par: number;
  /** A way across through words everyone knows, start..target, both included. The two ends are answers. */
  commonPath: Word[];
  relaxed?: true;
}
export type LadderCheck =
  | { solvable: true; par: number; path: Word[] }
  | { solvable: false; par: null; reason: 'length-mismatch' | 'same-word' | 'not-connected' };
export type LadderWarmth = 'warmer' | 'colder' | 'same' | 'lost';

// ── Cipher (Squid Ink) ──────────────────────────────────────────────────────────────────────────────────
export interface CipherGate {
  ok: boolean;
  sendable: boolean;
  letters: number;
  distinct: number;
  shortWords: number;
  starters: number;
  /** Letters outside a-z (Greek, Cyrillic, Japanese …). They stay readable: tell the author when it is not 0. */
  unhidden: number;
}
export interface CipherPuzzle {
  gen: number;
  cipherText: string;
  digest: number;
  /** Cipher letter -> plain letter, revealed from the start. */
  starters: Record<string, string>;
}

// ── Word search (Sea Glass) ─────────────────────────────────────────────────────────────────────────────
export interface SearchGrid {
  gen: number;
  size: 8 | 9 | 10;
  /** One a-z letter per cell. */
  cells: string[];
  /** In the caller's (normalised, de-duplicated) word order. */
  placements: { word: string; start: number; dir: number }[];
  /** Reading order; [] if none. */
  messageCells: number[];
}
export type SearchFail = 'too-short' | 'too-long' | 'too-many' | 'nested' | 'no-fit' | 'message-does-not-fit';
export type SearchFillResult = { ok: true; grid: SearchGrid } | { ok: false; reason: SearchFail; words?: string[] };
