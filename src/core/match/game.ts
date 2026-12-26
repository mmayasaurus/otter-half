// The game contract of the match kit: types, defineGame and IllegalMove.
// Pure (no React, no SDK) — rules modules and their tests can import from '@/core/match/game' directly.
import type { MatchRng } from './rng';

export type { MatchRng } from './rng';

/** Seat index. Seat 0 is the seat that the `first` option of a new match decides. */
export type Seat = 0 | 1;
/** Whose move it is: a seat, 'both' (simultaneous sealed moves) or null (the game is over). */
export type Turn = Seat | 'both' | null;
export type AiLevel = 'easy' | 'medium' | 'hard';
export const AI_LEVELS: readonly AiLevel[] = ['easy', 'medium', 'hard'];
/** The reserved player id of the built-in opponent. */
export const AI_PLAYER = 'ai';
/** Seat 0 and seat 1: member ids, or 'ai' for the built-in opponent. */
export type Players = [string, string];
export type MatchStatus = 'active' | 'finished' | 'abandoned';

export interface MatchResult {
  /**
   * Versus games: the winning seat or 'draw'. Co-op games (`coop: true` on the game): 'both' (the pair won) or
   * 'nobody' (the pair lost).
   */
  winner: Seat | 'draw' | 'both' | 'nobody';
  /** Short machine-ish reason: 'line', 'timeout', 'resign' (set by the kit), 'stalemate' … */
  reason?: string;
  /** Final scores by seat, when the game has them. */
  scores?: [number, number];
}

export interface MoveRecord<M = unknown> {
  /** 1-based number of this move in the match. */
  n: number;
  /** The seat that moved. For a simultaneous step: the seat whose move this record holds. */
  seat: Seat;
  move: M;
  /** Server-synchronised epoch ms. */
  at: number;
  /** Member id of the phone that wrote it ('ai' moves carry the id of the human whose phone computed them). */
  by: string;
}

/** The match document stored in `<game.id>.matches` — one document per match. */
export interface MatchDoc<S = unknown, M = unknown, C = unknown> {
  v: 1;
  /** `game.id`. */
  game: string;
  players: Players;
  state: S;
  turn: Turn;
  /** Moves applied so far (a simultaneous step counts once). */
  moveCount: number;
  status: MatchStatus;
  result: MatchResult | null;
  config: C;
  /** Seed for every random number in this match. */
  seed: string;
  /** Difficulty of the AI seat; null in a match between partners. */
  aiLevel: AiLevel | null;
  startedAt: number;
  startedBy: string;
  updatedAt: number;
  finishedAt: number | null;
  lastMove: MoveRecord<M> | null;
  /** The most recent moves, oldest first, capped at `game.historyLimit`. */
  history: MoveRecord<M>[];
  /** First match of this rematch chain (its own id for the first one). */
  seriesId: string;
  /** 1 for a fresh match, 2 for its rematch, … */
  seriesGame: number;
  /** The rematch started from this match, once there is one. */
  rematchId: string | null;
}

export interface SetupContext<C> {
  players: Players;
  rng: MatchRng;
  config: C;
}
export interface MoveContext {
  /** Deterministic for this match and move number. */
  rng: MatchRng;
  /** Server-synchronised epoch ms of the move. */
  now: number;
}

/** What the kit pays out when a match ends. Keep it small (PLATFORM section 11). */
export interface RewardRules {
  /** Shells for each partner who finished a match against the other. Default 5. */
  finish: number;
  /** Extra Shells for the winner of a match between partners. Default 5. */
  win: number;
  /** Shells for finishing a match against the otter AI. Default 2. */
  aiFinish: number;
  /** Extra Shells for beating the AI, by level. Default { easy: 0, medium: 1, hard: 3 }. */
  aiWin: Record<AiLevel, number>;
  /** Pearls for a co-op win with the partner (a together moment). Default 1. */
  coopWinPearls: number;
  /** Bond XP for each partner per finished match between partners. Default 5. */
  xp: number;
}

/** The words of an inbox item. `link` replaces the link to the match (an absolute in-app link from '@/core/nav'). */
export interface NoticeText {
  title: string;
  body?: string;
  link?: string;
}

/** What a game may look at when it words an inbox item of the kit. */
export interface NoticeContext<S, C> {
  /**
   * 'start': a new match (or rematch) in which the receiver moves first · 'turn': the turn is now the receiver's ·
   * 'half': the sender has locked in their half of a simultaneous turn · 'over': the match has ended.
   */
  event: 'start' | 'turn' | 'half' | 'over';
  matchId: string;
  /** The partner whose phone sends it. */
  from: { id: string; name: string };
  /** The seat of the partner who reads it. */
  toSeat: Seat;
  state: S;
  config: C;
  status: MatchStatus;
  result: MatchResult | null;
  /** What the kit would send. */
  standard: NoticeText;
}

export interface GameDef<S, M, C = Record<string, never>> {
  /**
   * The feature id ('table-four-in-a-row'), or '<feature-id>.<variant>' when one feature hosts several games.
   * Matches are stored in `<id>.matches`.
   */
  id: string;
  name: string;
  /** Initial state. Use only `rng` for randomness. */
  setup(ctx: SetupContext<C>): S;
  /** Whose move it is; null when the game is over. */
  turn(state: S): Turn;
  /** Pure: return the next state, never change `state`. Throw `new IllegalMove('why')` for an invalid move. */
  move(state: S, move: M, seat: Seat, ctx: MoveContext): S;
  /** null while the game is running. */
  result(state: S): MatchResult | null;
  /** Optional built-in opponent. */
  ai?(state: S, seat: Seat, level: AiLevel, rng: MatchRng): M;
  /** Optional one-liner for lobby rows and notifications ('Move 12', '3 – 2'). */
  summary?(state: S): string;

  // ---- optional extras -------------------------------------------------------------------------------------
  /** Every legal move of a seat. Used by `testGame` and as the AI's safety net; cheap to write, do write it. */
  moves?(state: S, seat: Seat): M[];
  /** Config used when a match is created without one. */
  defaultConfig?: C;
  /** Difficulty levels offered in the lobby. Default: all three when `ai` exists. */
  aiLevels?: readonly AiLevel[];
  /** One emoji used in notifications and the activity feed. Default '🎲'. */
  icon?: string;
  /** true = the partners play together; results use 'both' / 'nobody'. */
  coop?: boolean;
  /** How many recent moves a match document keeps. Default 60. */
  historyLimit?: number;
  /** A match resigned before this many moves is called off (no stats, no rewards). Default 2. */
  minMoves?: number;
  /** An unfinished match with no move for this many days is put away as abandoned. Default 21. */
  staleDays?: number;
  /** Override the default payouts; `false` when the feature pays by itself (the kit then grants nothing). */
  rewards?: Partial<RewardRules> | false;
  /** false = the kit posts no activity-feed item when a match ends (the feature tells the story itself). Default true. */
  feed?: boolean;
  /**
   * Your own words for that one item, from the view of `seat`, for a match played to its end. It follows the name of
   * whoever's phone posts it: "won Pebbles 12–9 against Blake". Resigned matches keep the kit's line.
   */
  feedText?(match: MatchDoc<S, M, C>, seat: Seat, opponentName: string): string;
  /** false = the kit does not call `stats.record` (the feature records its own plays). Default true. */
  stats?: boolean;
  /**
   * Word the kit's own inbox items ("your turn", "it is over"). Return null to send none. Both partners can read
   * notices before they open the match, so keep hidden information and spoilers out. Default: the kit's words.
   */
  notice?(ctx: NoticeContext<S, C>): NoticeText | null;
  /** How many finished matches are kept before the oldest are deleted; `Infinity` keeps them all. Default 40. */
  keepFinished?: number;
}

export interface Game<S, M, C = Record<string, never>> extends GameDef<S, M, C> {
  /** The feature that owns this game (the part of `id` before the first dot). */
  readonly feature: string;
  /** `<id>.matches`. */
  readonly collection: string;
  /** Where the game lives inside its feature: '' for a plain id, '/<variant>' for '<feature-id>.<variant>'. */
  readonly basePath: string;
  readonly aiLevels: readonly AiLevel[];
  readonly icon: string;
  readonly coop: boolean;
  readonly historyLimit: number;
  readonly minMoves: number;
  readonly staleDays: number;
  readonly rewardRules: RewardRules;
  readonly feed: boolean;
  readonly stats: boolean;
  readonly keepFinished: number;
}

/** A game whose type parameters do not matter (lists, registries). */
// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type AnyGame = Game<any, any, any>;

/** Thrown by `game.move` (and by the kit) for a move that is not allowed. The message is shown to the player. */
export class IllegalMove extends Error {
  constructor(message = 'That move is not allowed') {
    super(message);
    this.name = 'IllegalMove';
  }
}

/** True for an IllegalMove, also across module copies (hot reload). */
export function isIllegalMove(err: unknown): err is IllegalMove {
  return err instanceof IllegalMove || (err instanceof Error && err.name === 'IllegalMove');
}

export const DEFAULT_REWARDS: RewardRules = {
  finish: 5,
  win: 5,
  aiFinish: 2,
  aiWin: { easy: 0, medium: 1, hard: 3 },
  coopWinPearls: 1,
  xp: 5,
};

const NO_REWARDS: RewardRules = { finish: 0, win: 0, aiFinish: 0, aiWin: { easy: 0, medium: 0, hard: 0 }, coopWinPearls: 0, xp: 0 };

const ID_PATTERN = /^[a-z][a-z0-9]*(-[a-z0-9]+)+(\.[a-z0-9]+(-[a-z0-9]+)*)?$/;

/** Checks a game definition and fills in the defaults. Call it once per game at module level. */
export function defineGame<S, M, C = Record<string, never>>(def: GameDef<S, M, C>): Game<S, M, C> {
  if (!ID_PATTERN.test(def.id)) {
    throw new Error(
      `defineGame: id "${def.id}" must be the feature id (kebab-case with its domain prefix), optionally followed by ".variant"`,
    );
  }
  if (`${def.id}.match-marks`.length > 60) throw new Error(`defineGame: id "${def.id}" is too long`);
  if (!def.name) throw new Error(`defineGame(${def.id}): name is required`);
  for (const fn of ['setup', 'turn', 'move', 'result'] as const) {
    if (typeof def[fn] !== 'function') throw new Error(`defineGame(${def.id}): ${fn}() is required`);
  }
  const levels = def.ai ? (def.aiLevels && def.aiLevels.length > 0 ? def.aiLevels : AI_LEVELS) : [];
  return Object.freeze({
    ...def,
    feature: def.id.split('.')[0],
    collection: `${def.id}.matches`,
    basePath: def.id.includes('.') ? `/${def.id.slice(def.id.indexOf('.') + 1)}` : '',
    aiLevels: AI_LEVELS.filter((l) => levels.includes(l)),
    icon: def.icon ?? '🎲',
    coop: def.coop ?? false,
    historyLimit: Math.max(1, Math.floor(def.historyLimit ?? 60)),
    minMoves: Math.max(0, Math.floor(def.minMoves ?? 2)),
    staleDays: Math.max(1, def.staleDays ?? 21),
    rewardRules:
      def.rewards === false
        ? NO_REWARDS
        : { ...DEFAULT_REWARDS, ...def.rewards, aiWin: { ...DEFAULT_REWARDS.aiWin, ...def.rewards?.aiWin } },
    feed: def.feed ?? true,
    stats: def.stats ?? true,
    keepFinished: Math.max(1, def.keepFinished ?? 40),
  });
}
