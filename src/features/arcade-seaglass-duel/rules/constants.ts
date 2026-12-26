// Every number of the game in one place (spec 4.1).
import { SG_RULES_VERSION } from '@/kits/arcade-seaglass-kit';

export const GAME_ID = 'arcade-seaglass-duel';
/** Match kit game id: its matches live at /pass/m/:id. */
export const PASS_GAME_ID = 'arcade-seaglass-duel.pass';
export const VARIANT_ID = 'same-tide';
/** Bump when anything in the rules changes results. */
export const DUEL_RULES = 1;
/** An engine bump is a bump here too. */
export const RULES_VERSION = SG_RULES_VERSION * 100 + DUEL_RULES;

/** Pieces that take the knot. */
export const TARGET = 60;
/** Pieces, to the seat that plays second. Measured, see rules/balance.test.ts. */
export const HEAD_START = 1;
export const SWAPS_PER_TURN = 2;
export const MAX_ROUNDS = 12;
export const DUEL_GLASSES = 6;
/** Four swaps a round, so the current drifts as each round closes. */
export const CURRENT_EVERY = 4;
/** The engine's own move budget; 48 swaps at most are ever made. */
export const DUEL_LEVEL_MOVES = 60;

/** Swaps in a Same Tide dip. */
export const TIDE_MOVES = 20;

export const BOT_SKILL = { easy: 0.35, medium: 0.6, hard: 0.9 } as const;
/** Bot and hint: what clearing my own colour is worth, and what clearing the other side's costs. */
export const OWN_WEIGHT = 2;
export const THEIR_WEIGHT = -1;
export const HINT_MS = { calm: 5000, rolling: 7000, choppy: null } as const;

/** A swap that pays the other side this many pieces gets a gift line. */
export const GIFT_FROM = 4;
/** A finished match older than this never moves the rope (arcade-kit forgets its outcome keys after 30 days). */
export const ROPE_DAYS = 14;
