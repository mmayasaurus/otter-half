// Numbers and names of Same Wave (spec section 4): the only place they live.
export const MODULE_ID = 'party-same-wave';
export const PAIRS_ID = 'party-same-wave.pairs';
export const SEEDS_ID = 'party-same-wave.seeds';

/** Lines each partner gives in a full run; 1, 2 or 3. */
export const PER_GIVER_DEFAULT = 3;
export const BANDS = [{ max: 4, points: 4 }, { max: 9, points: 3 }, { max: 14, points: 2 }] as const;
export const TARGET_MIN = 5;
export const TARGET_MAX = 95;
export const TARGET_GAP = 12;
export const TARGET_TRIES = 20;
export const MARK_MIN = 0;
export const MARK_MAX = 100;
export const MARK_START = 50;
export const CLUE_MAX_WORDS = 5;
export const CLUE_MAX_CHARS = 40;
/** Characters in one end of a line. */
export const END_MIN = 2;
export const END_MAX = 32;
export const FULL_LINES = 6;
/** Stars mean little on a very short run, so they appear from this many scored lines on. */
export const STARS_FROM_LINES = 4;

export const ECHO_SEEDS = 5;
export const ECHO_SEEDS_LAUNCH = 3;
export const ECHO_WORDS = 3;
export const ECHO_WORD_MAX = 24;
export const ECHO_WORD_TOKENS = 3;
export const NEAR_MIN_LENGTH = 6;
export const STARS_FROM_SEEDS = 3;

export const DRAG_SEND_MS = 80;
export const GHOST_STALE_MS = 3000;
export const HERE_EVERY_MS = 10_000;
export const THINKING_MS = 15_000;
export const PRESENT_MS = 25_000;
/** A giver whose partner takes their time may move on to their own next marker after this long. */
export const SKIP_AHEAD_MS = 20_000;

export const WARMUP_LINES = 3;
export const WARMUP_OF = 12;

export const DRAFTS = 'party-same-wave.drafts';
export const MARKS = 'party-same-wave.marks';
export const VIEWS = 'party-same-wave.views';
export const TALLIES = 'party-same-wave.tallies';
export const TALLIES_ID = 'raft';
export const COUNTED = 'party-same-wave.counted';
/** Finished sessions whose totals the lobby tries to add again on one visit. */
export const COUNT_RETRY_MAX = 5;

export const OURS_SETTING = 'party-same-wave.ours';
export const NUMBER_SETTING = 'party-same-wave.showNumber';
export const WARM_SEEN_SETTING = 'party-same-wave.warmSeen';
export const WARM_BEST_SETTING = 'party-same-wave.warmBest';
