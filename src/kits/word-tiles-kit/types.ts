// Every public type of the Tile Engine. No values live here except in comments.
import type { PrefixRange, Tier } from '@/kits/word-kit';

export type Seat = 0 | 1;
/** Uniform number in [0, 1). Pass `() => gamekitRng.next()`. */
export type Rng = () => number;
export type Premium = 'none' | 'ripple' | 'swell' | 'current' | 'surge' | 'mooring';
export type TileMode = 'versus' | 'coop' | 'solo';

export interface TileRules {
  version: 1;
  size: 11;
  /** 121 entries, row-major. */
  premiums: readonly Premium[];
  /** a–z; a blank is always worth 0. */
  values: Readonly<Record<string, number>>;
  /** a–z counts (80 letters). */
  distribution: Readonly<Record<string, number>>;
  blanks: 2;
  rackSize: 7;
  fullRackBonus: 35;
  /** A swap needs at least this many tiles in the bag. */
  swapMinBag: 7;
  /** Consecutive scoreless turns that end the game. */
  stallTurns: 4;
  /** Co-op only: both racks empty at the end. */
  coopClearBonus: 25;
}

export interface TileLexicon {
  /** `${core.version}+tiles1` — store it next to anything computed with this lexicon. */
  readonly version: string;
  /** May this word stand on the board? */
  has(word: string): boolean;
  /** Would the app itself choose this word? (bot levels 1 and 2) */
  isCommon(word: string): boolean;
  /** Prefix descent over the base words of 3 to 8 letters. */
  root(): PrefixRange;
  extend(range: PrefixRange, ch: string): PrefixRange;
  isEmpty(range: PrefixRange): boolean;
  isComplete(range: PrefixRange): boolean;
  /** Tier 'familiar' of the search; `isCommon` is used when absent. */
  isFamiliar?(word: string): boolean;
  /** Playable by a person, but never suggested by the app (word-kit's deny list, and forms of its words). */
  isDenied?(word: string): boolean;
  /** True when words of nine letters and more can be looked up. */
  readonly knowsLongWords?: boolean;
}

/** `letter` is a–z, the letter shown; `blank: true` means a blank stands in for it. */
export interface Placement {
  cell: number;
  letter: string;
  blank?: boolean;
}
export type Move =
  | { kind: 'place'; tiles: Placement[] }
  /** Rack letters, '?' for a blank. */
  | { kind: 'swap'; letters: string[] }
  | { kind: 'pass' };

export interface BoardTile {
  letter: string;
  blank: boolean;
  seat: Seat;
  /** Index in `history` of the move that placed it. */
  move: number;
}

export interface ScoredWord {
  word: string;
  /** In reading order. */
  cells: number[];
  /** Letter values with the letter premiums of this move applied. */
  base: number;
  /** Product of the word premiums newly covered (1, 2, 3 or 4 on this board). */
  multiplier: number;
  /** base × multiplier */
  score: number;
}
export interface ScoredMove {
  move: Move;
  seat: Seat;
  /** Main word first, then cross-words by placed cell, ascending. */
  words: ScoredWord[];
  /** Newly covered premium cells, ascending (for animation). */
  premiumsHit: { cell: number; premium: Premium }[];
  fullRack: boolean;
  /** 35 or 0. */
  bonus: number;
  /** Sum of the word scores plus the bonus; 0 for swap and pass. */
  score: number;
}
export interface HistoryEntry extends ScoredMove {
  rackBefore: string[];
  drawn: string[];
  totalAfter: [number, number];
}

export interface TileState {
  rules: TileRules;
  seed: number;
  mode: TileMode;
  /** 121 cells, row-major. */
  board: (BoardTile | null)[];
  /** Draw order, new tiles appended. */
  racks: [string[], string[]];
  /** Remaining tiles in draw order — derived; NEVER show or store it. */
  bag: string[];
  bagCount: number;
  /** Running totals, before end-of-game deductions. */
  scores: [number, number];
  /** Seat to move; unchanged once `phase` is 'over'. */
  turn: Seat;
  phase: 'play' | 'final-turns' | 'over';
  endReason: null | 'rack-out' | 'stalled';
  scorelessStreak: number;
  turnsTaken: [number, number];
  moves: Move[];
  history: HistoryEntry[];
}

export type MoveFailure =
  | 'game-over'
  | 'malformed'
  | 'cell-taken'
  | 'not-in-rack'
  | 'not-in-line'
  | 'gap'
  | 'too-short'
  | 'must-cover-mooring'
  | 'not-connected'
  | 'bag-too-small'
  | 'unknown-word';

export type StructureFailure = Exclude<MoveFailure, 'unknown-word'>;
export type StructureResult = { ok: true; scored: ScoredMove } | { ok: false; reason: StructureFailure };
export type ValidateResult =
  | { ok: true; scored: ScoredMove }
  | { ok: false; reason: StructureFailure }
  | {
      ok: false;
      reason: 'unknown-word';
      /** The first unknown word, in `scored.words` order. */
      word: string;
      /** All distinct unknown words, same order. */
      unknown: string[];
      /** The first unknown word has nine or more letters and no long dictionary was supplied. */
      beyondDictionary: boolean;
      /** What the play would score. */
      scored: ScoredMove;
    };

export interface FinalResult {
  /** After deductions, floored at 0. */
  scores: [number, number];
  deductions: [number, number];
  /** Co-op total including the clear bonus; null in the other modes. */
  shared: number | null;
  clearBonus: number;
  /** null in co-op. */
  winner: Seat | 'draw' | null;
}

export interface VisibleRacks {
  mine: string[];
  /** Only in co-op, or once the game is over. */
  theirs: string[] | null;
  theirCount: number;
}

export interface GameSummary {
  turns: number;
  tilesPlaced: number;
  /** The highest-scoring move (earliest on ties) and its main word. */
  bestPlay: { seat: Seat; word: string; score: number; index: number } | null;
  /** The longest word formed (earliest on ties). */
  longestWord: { seat: Seat; word: string } | null;
  fullRacks: [number, number];
}

export interface SearchOptions {
  /** Which words may appear, main and cross alike. Default 'all'. */
  tier?: Tier;
  /** Keep only the best N. Default: all. */
  limit?: number;
  /** Dictionary steps allowed. Default SEARCH_NODE_BUDGET. */
  nodeBudget?: number;
  /** Default true. */
  useBlanks?: boolean;
  /** Also return plays that form a word on the deny list. Default false: the app never suggests one. */
  includeDenied?: boolean;
}
export interface SearchResult {
  moves: ScoredMove[];
  complete: boolean;
  nodes: number;
}

export type BotLevel = 1 | 2 | 3;
export interface BotLevelInfo {
  level: BotLevel;
  id: 'paddler' | 'diver' | 'navigator';
  name: string;
  blurb: string;
}

export interface MoveReview {
  index: number;
  seat: Seat;
  kind: Move['kind'];
  playedScore: number;
  bestScore: number;
  /** max(0, bestScore − playedScore) */
  gap: number;
  rackQuality: number;
  searchComplete: boolean;
}
export interface SeatReview {
  turns: number;
  played: number;
  possible: number;
  /** 0..100 */
  found: number;
  /** 0..100 */
  luck: number;
}
export interface GameAnalysis {
  perMove: MoveReview[];
  bestMissed: { index: number; seat: Seat; played: ScoredMove; best: ScoredMove; gap: number } | null;
  bySeat: [SeatReview, SeatReview];
  /** Only filled by `analyseGame(…, { includePar: true })`. */
  coopPar: number | null;
}
export interface AnalysisJob {
  readonly total: number;
  readonly done: number;
  /** Reviews one move; true while work remains. */
  step(): boolean;
  /** Finishes whatever is left, then returns the analysis. */
  result(): GameAnalysis;
}
export interface ParRun {
  /** Plays one bot turn; true while work remains. */
  step(): boolean;
  readonly turns: number;
  /** Finishes whatever is left, then returns the par. */
  result(): number;
}

export type CoopRating = 'ebb' | 'flow' | 'high-tide' | 'spring-tide';
