// Every number of the kit in one place (spec 4.9) and the reward table (spec 4.7).
import type { MomentReason } from './types';

// Raft day
export const ROLLOVER_HOUR = 4;
export const CLOSE_GRACE_MS = 30 * 60_000;

// Stored puzzles
export const PUZZLE_KEY_MAX = 60;
export const PUZZLE_MAX_BYTES = 16_000;
export const TEASE_MAX = 60;
/** How long a phone that lost the create race waits for the winner's copy to arrive. */
export const PUZZLE_ADOPT_MS = 5_000;

// Sealed compare
export const ROUND_ID_MAX = 40;
export const SEALED_MAX_BYTES = 2_000;
/** A pair older than this opens without its curtain. */
export const FRESH_WINDOW_MS = 7 * 86_400_000;

// Ghost runs
export const GHOST_MAX_EVENTS = 300;
export const GHOST_MAX_BYTES = 3_800;
export const GHOST_SAVE_MAX_BYTES = 4_000;
export const GHOST_MAX_MS = 30 * 60_000;
export const GHOST_VALUE_MAX = 24;
export const GHOST_KEEP_DAYS = 14;
export const GHOST_PRUNE_BATCH = 20;

// Hint gifts
export const HINT_MAX_PER_PUZZLE = 5;
export const HINT_PAYLOAD_MAX = 1_000;
export const HINT_NOTE_MAX = 80;
export const KIND_MAX = 24;

// Puzzle mail
export const MAIL_PUB_MAX = 8_000;
export const MAIL_SECRET_MAX = 8_000;
export const MAIL_TITLE_MAX = 60;
export const MAIL_RESULT_MAX = 1_000;
export const MAIL_OPEN_MAX = 20;

// Moments
export const FEED_TEXT_MAX = 90;

// Device ledger
export const LEDGER_MAX = 400;

/**
 * The reveal, in milliseconds. `fade` replaces everything before the verdict when the curtain is skipped. `settle` is
 * how long the fingers must have been still, after a tap skipped the curtain, before Done appears under them.
 */
export const REVEAL = { lead: 400, count: 700, curtain: 600, verdict: 350, fade: 200, settle: 450 } as const;

/**
 * What each moment pays. The platform still applies its daily caps. XP is always given explicitly so that a
 * row marked "no XP" does not fall back to the platform's default.
 */
export const REWARDS: Record<MomentReason, { shells: number; pearls: number; xp: number }> = {
  'play.finish': { shells: 5, pearls: 0, xp: 4 },
  'play.win': { shells: 5, pearls: 0, xp: 0 },
  'play.best': { shells: 5, pearls: 0, xp: 0 },
  'pair.play': { shells: 0, pearls: 1, xp: 10 },
};
