// Every public type and constant of the Tide (docs/specs/table/table-bot-kit.md section 3).
// Everything from table-core-kit is `import type`, so a game's worker never loads sessions, the SDK or React
// through this kit.
import type { BotChooser, BotLevel, Outcome, Seat, SeedCursor, TableGame } from '@/kits/table-core-kit';

export type { BotChooser, BotLevel, Outcome, Seat, SeedCursor, TableGame };

export const BOT_LEVELS: readonly BotLevel[] = ['ripple', 'swell', 'surge'];
/** Score of a win on the board, before the ply discount. */
export const WIN = 1_000_000;
export const MAX_PLY = 128;
/** |score| >= DECISIVE: a forced result was seen. */
export const DECISIVE = WIN - MAX_PLY;
/** `blunderSpan` value meaning "may overlook anything". */
export const BLUNDER_ANY = 1e9;
export const PROTOCOL_VERSION = 1;

export interface LevelTuning {
  /** alphaBeta: deepest iteration in plies (one ply = one `apply`). Default 4. */
  depth?: number;
  /** Playouts per decision, for the sampling strategies that come later. Default 300. */
  rollouts?: number;
  /** Optional hard node cap; when it binds, the result is identical on every device. */
  maxNodes?: number;
  /** Wall-clock budget for the search alone (the thinking beat is separate). */
  timeBoxMs: number;
  /** Chance per decision of a deliberate slip. */
  blunderRate: number;
  /** How much worse than the best a slip may be, in evaluation units. */
  blunderSpan?: number;
  /** Standard deviation of the noise added to root scores, in evaluation units. */
  evalNoise: number;
  /** Shortest and longest thinking beat, measured from the call to the answer. */
  thinkMs: [number, number];
}

export interface Scored<M> {
  move: M;
  score: number;
}

/** What a search hands to the humanizer: every root candidate, best first. */
export interface Ranked<M> {
  /** `exact` false: the score is only an upper bound. */
  moves: { move: M; score: number; exact: boolean }[];
  /** false when a rule-based policy returned a bare move (no humanizing applies). */
  scored: boolean;
  depth: number;
  nodes: number;
  timedOut: boolean;
}

export interface SearchContext<S, M> {
  game: TableGame<S, M, any, any>;
  view: S;
  seat: Seat;
  level: BotLevel;
  tune: LevelTuning;
  /** Floats in [0, 1) from the decision's 'search' stream. */
  rng: () => number;
  /** Milliseconds; `performance.now` by default, injectable in tests. */
  now: () => number;
  /** `now()` value after which the search must stop. */
  deadline: number;
  /**
   * Set by the kit: the real budget for a requested time box (smaller on the main thread and for hints).
   * `withTuning` uses it when it changes `timeBoxMs`. Strategies only need `deadline`.
   */
  box?: (timeBoxMs: number) => number;
}

export interface SearchJob<M> {
  /** Do some work; true when finished. Always makes progress. */
  step(sliceDeadline: number): boolean;
  /** Valid once `step` returned true. */
  result(): Ranked<M>;
  /** Set by wrappers: which strategy really ran, and the tuning it ran (and is humanized) with. */
  readonly via?: { strategy: string; tune: LevelTuning };
}

export interface Strategy<S, M> {
  /** 'alphaBeta', 'greedy', 'ruleBased', ... */
  readonly name: string;
  /** One honest sentence for the level card. */
  describe(tune: LevelTuning): string;
  /** Set by wrappers that always change the tuning: what really applies, so the level card can quote it. */
  effective?(tune: LevelTuning): LevelTuning;
  /** Resumable search, used by the worker and by the main-thread fallback. */
  begin(ctx: SearchContext<S, M>): SearchJob<M>;
  /** Whole decision in one synchronous call: search to completion, then humanize. No thinking beat. */
  pick(game: TableGame<S, M, any, any>, view: S, seat: Seat, tune: LevelTuning, rng: () => number): M;
}

/** What a game ships in its `bot.ts`. */
export interface BotSpec<S, M> {
  game: TableGame<S, M, any, any>;
  strategy: Strategy<S, M> | Record<BotLevel, Strategy<S, M>>;
  levels: Record<BotLevel, LevelTuning>;
  /** Replace the seed cursor(s) inside a view. Default: the generic scrub. Rarely needed. */
  reseed?(view: S, fresh: SeedCursor): S;
  /** Any deliberate weakness that is not expressed by LevelTuning must be written here. */
  disclosures?: Partial<Record<BotLevel | 'all', string[]>>;
  /** false switches hints off for this game. Default: Surge strategy, no slips, 600 ms box. */
  hint?: false | { level?: BotLevel; timeBoxMs?: number };
}

export interface SearchInfo {
  strategy: string;
  level: BotLevel;
  where: 'worker' | 'inline';
  depth: number;
  nodes: number;
  searchMs: number;
  /** The thinking beat: as applied (after pace) on `handle.lastInfo`, at pace 1 on the result of `decide`. */
  thinkMs: number;
  /** The clock, not a cap, ended the search. */
  timedOut: boolean;
  /** A deliberate slip was played. */
  blundered: boolean;
  /** Evaluation noise or a tie-break changed the choice. */
  nudged: boolean;
  /** Best minus second-best searched score, when scored. */
  gap: number | null;
  /** Up to three best candidates, by moveKey. */
  top: { key: string; score: number }[];
  degraded?: 'worker-failed' | 'strategy-error' | 'illegal-move';
}

export interface Decision<M> {
  move: M;
  info: SearchInfo;
}

export interface ChooseOptions {
  /** Overrides the handle's pace for this call; 0 removes the thinking beat. */
  pace?: number;
  /** The second or later commit of one Tide turn: a short beat instead of a full one. */
  chained?: boolean;
}

export interface BotStatus {
  state: 'idle' | 'thinking' | 'disposed';
  where: 'starting' | 'worker' | 'inline';
  /** These three are set while thinking. With a move and a hint both pending they describe the move. */
  purpose?: 'move' | 'hint';
  level?: BotLevel;
  since?: number;
}

/** Holds one move and one hint at a time. A new call replaces only a pending call of its own kind. */
export interface BotHandle<S, M> {
  /** A `BotChooser<S, M>` with an optional fifth argument. */
  choose: (view: S, seat: Seat, level: BotLevel, seed: string, opts?: ChooseOptions) => Promise<M>;
  hint: (view: S, seat: Seat) => Promise<M | null>;
  /** Reject whatever is pending, a move and a hint alike, with BotCancelled. */
  cancel(): void;
  /** Cancel, terminate the worker, refuse further calls. */
  dispose(): void;
  /** Scales the thinking beat; 0 removes it. Default 1. */
  setPace(multiplier: number): void;
  /** Resolves when the handle knows where it will search. */
  warm(): Promise<'worker' | 'inline'>;
  /** A new frozen object on every change. */
  readonly status: BotStatus;
  /** Fits React's useSyncExternalStore. */
  subscribe: (listener: () => void) => () => void;
  /** For tests and a developer overlay; never shown to players. */
  readonly lastInfo: SearchInfo | null;
}

export interface LevelCard {
  level: BotLevel;
  name: string;
  blurb: string;
  facts: string[];
}

export class BotCancelled extends Error {
  constructor(message = 'The Tide was asked to stop thinking.') {
    super(message);
    this.name = 'BotCancelled';
  }
}
/** Asked for a move when the seat has none, or the game is over. */
export class BotNoMoves extends Error {
  constructor(message = 'There is no move to make in this position.') {
    super(message);
    this.name = 'BotNoMoves';
  }
}
/** toMove(view) is the other seat. */
export class BotNotToMove extends Error {
  constructor(message = 'It is the other seat’s move.') {
    super(message);
    this.name = 'BotNotToMove';
  }
}
export function isBotCancelled(e: unknown): e is BotCancelled {
  return e instanceof BotCancelled || (e instanceof Error && e.name === 'BotCancelled');
}
