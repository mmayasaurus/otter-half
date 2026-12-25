// Every number of the game (spec 4.1).
import type { Tier } from './logic/types';

export const ID = 'party-doodle';
export const TITLE = 'Doodle Drift';

export const MAX_FLOATING = 5;
export const OFFER_SIZE = 3;
export const TIER_VALUE: Record<'easy' | 'medium' | 'hard' | 'bottle' | 'own', Tier> = {
  easy: 1, medium: 2, hard: 3, bottle: 2, own: 2,
};
export const TIER_LABEL: Record<Tier, string> = { 1: 'Easy', 2: 'Medium', 3: 'Hard' };
export const MAX_GUESSES = 3;
export const GUESS_MAX_LEN = 40;

export type TimerSetting = 'standard' | 'relaxed' | 'off';
export const TIMER_MS: Record<TimerSetting, number | undefined> = { standard: 75_000, relaxed: 150_000, off: undefined };

export const LIVE_LEAD_MS = 3_000;
export const SET_SIZES = [2, 4, 6] as const;
export const SET_DEFAULT = 4;
export const SET_IDLE_MS = 30 * 60_000;
export const GATHER_ALONE_MS = 20_000;
export const HERE_MS = 10_000;
export const HERE_TTL_MS = 25_000;
export const TYPING_EVERY_MS = 2_000;
export const TYPING_TTL_MS = 4_000;
/** how long a missing live drawing may stay missing before the guesser's phone steps in */
export const LIVE_RESCUE_MS = 6_000;
export const LAUNCH_WAIT_MS = 4_000;

export const DAILY_PAID = 4;
export const BEST_MIN = 3;
export const isMilestone = (run: number): boolean =>
  [5, 10, 15, 20, 30, 40, 50, 75, 100].includes(run) || (run > 100 && run % 50 === 0);

export const THUMB_CHARS = 900;
export const OWN_WORD_MAX = 30;
export const CLUE_WORDS = 3;
export const CLUE_WORD_MAX = 16;

export const DAY_MS = 86_400_000;
export const STALE_DAYS = 30;
export const KEEP_MATCH_DAYS = 7;
export const KEEP_SET_DAYS = 7;
export const MISSING_INK_GRACE_MS = DAY_MS;
export const HOUSEKEEPING_WRITES = 10;
/** the drawer's phone lets the guesser's phone settle first */
export const SETTLE_YIELD_MS = 1_500;

export const COLL = {
  matches: `${ID}.matches`,
  drafts: `${ID}.drafts`,
  sets: `${ID}.sets`,
  tallies: `${ID}.tallies`,
} as const;
export const DECK_ID = `${ID}.words`;

export const KEY = {
  timer: `${ID}.timer`,
  input: `${ID}.input`,
  replaySpeed: `${ID}.replaySpeed`,
  cluesFor: (memberId: string): string => `${ID}.cluesFor.${memberId}`,
  deviceDraft: (rid: string): string => `${ID}.draft.${rid}`,
  inkChannel: (rid: string): string => `${ID}.ink.${rid}`,
  rtChannel: (id: string): string => `${ID}.rt.${id}`,
} as const;
