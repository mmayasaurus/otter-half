// Every number the rules use (spec 4.1). Change a rule here and the tests in logic/ will tell you what moved.
import type { ClimbCfg } from './logic/types';

export const MODULE_ID = 'party-trivia';

/** Daily Six: difficulty of each question, in play order. */
export const DAILY_PATTERN = [1, 1, 2, 2, 2, 3] as const;
export const DAILY_N = DAILY_PATTERN.length;
/** A daily my partner started stays offered to me this many days after its own day. */
export const DAILY_OPEN_DAYS = 1;

/** Difficulty by Duel round; the double round is a medium. */
export const DUEL_PATTERN = [1, 1, 2, 2, 2, 3, 2] as const;
export const DUEL_ROUNDS = DUEL_PATTERN.length;
export const TIEBREAK_ROUND = DUEL_ROUNDS + 1;
export const BASE = 100;
export const SPEED_MAX = 50;
export const FINAL_MULT = 2;
/** Duels with fewer scored rounds than this earn the quick tier. */
export const DUEL_FULL_ROUNDS = 5;
export const GUESS_MAX = 9_999_999;

/** My own Duel legs that may be open at once. */
export const MAX_LEGS = 1;

export type Pace = 'brisk' | 'easy' | 'untimed';
export const WINDOW_MS: Record<Pace, number> = { brisk: 20_000, easy: 40_000, untimed: 0 };
export const TB_WINDOW_MS: Record<Pace, number> = { brisk: 30_000, easy: 60_000, untimed: 0 };
export const PICK_MS = 15_000;
export const COUNTDOWN_MS = 3_000;
export const LEAD_MS = 2_000;
export const DWELL_MS = 4_000;
export const AUTO_NEXT_MS = 15_000;
export const GRACE_MS = 3_000;
export const DROP_MS = 15_000;
/** Seat 1's phone performs an automatic step only if seat 0's has not after this long. */
export const DRIVER_LAG_MS = 3_000;
export const MAX_VOIDS = 2;
export const ROOM_IDLE_MS = 30 * 60_000;
/** How long I wait alone in a live lobby before the leg is offered instead. */
export const LOBBY_PATIENCE_MS = 60_000;
export const WASHED_MS = 2_000;

export const CLIMB: ClimbCfg = {
  steps: 12, ropes: 3, ledges: [4, 8], stars: [6, 9, 12], tiers: [1, 1, 1, 1, 2, 2, 2, 2, 3, 3, 3, 3],
};
export const MAX_CLIMBS = 2;
export const NOTE_MAX = 80;
/** Climbs with fewer questions than this earn the quick tier. */
export const CLIMB_FULL_QUESTIONS = 4;
export const CLIMB_BEST_MIN = 4;
export const CLIMB_FEED_MIN = 6;

export const SOLO_PAID_RUNS = 3;
export const MIN_CATEGORIES = 6;
