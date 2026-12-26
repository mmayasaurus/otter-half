// Every number of Quick Catch in one place (spec 4.1).
export const MODULE_ID = 'word-quick-catch';

export const GAME_V = 1;
export const ROUNDS = 3;
export const CATS_PER_ROUND = 6;
export const TOTAL_CATS = ROUNDS * CATS_PER_ROUND;

/** Seconds; 0 = no clock. */
export const CLOCKS = [75, 120, 0] as const;

export const ANSWER_MAX = 40;
export const PLEA_MAX = 60;

export const CLASH_UNIQUE = 2;
export const NET_SAME = 3;
export const NET_DIFFERENT = 1;
export const BONUS_ALL_LETTER = 1;

export const OPEN_CASTS_MAX = 3;
export const CUSTOM_MIN = 3;
export const CUSTOM_MAX_LEN = 60;
export const CUSTOM_MAX = 200;
export const CUSTOM_PER_CAST = 3;
/** Categories from one pack in a round, when three or more packs are on. */
export const PACK_PER_ROUND_MAX = 2;
/** Recently used categories stay out of the draw while at least this many others are left. */
export const FRESH_POOL_MIN = 36;

/** Matches that make a Same Net cast a co-op clear. */
export const NET_CLEAR_AT = 6;

export const DRAFT_SAVE_MS = 5000;
/** "Time!" stays this long before the net goes in. */
export const TIME_UP_MS = 600;
/** One net as JSON; the kit takes 2,000. */
export const NET_MAX_BYTES = 1900;

export const FEED_MAX = 90;
export const PAST_SHOWN = 10;
/** Finished casts that get a line in the feed. */
export const CAST_MILESTONES: readonly number[] = [10, 25, 50, 100];
/** After a wrap-up the server did not answer. */
export const WRAP_RETRY_MS = 15_000;
