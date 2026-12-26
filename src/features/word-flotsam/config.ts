// Every number of the game that is a decision rather than a consequence (spec section 4).
export const ID = 'word-flotsam';

export const RACK_LENGTH = 7;
export const MIN_WORD = 3;
export const RACK_SECONDS = 90;
/** From tapping Start to the letters turning over. */
export const COUNTDOWN_MS = 3000;
/** A thumb that was already on its way when time ran out still counts. */
export const SUBMIT_GRACE_MS = 250;
/** The water starts to rise. */
export const TIDE_MS = 10_000;
/** A rack must hold a whole everyday word; if the generator ever slips, try this many other seeds. */
export const RACK_RETRIES = 5;

export const FLOATS = 3;
export const SOLO_ROWS = 40;
export const SOLO_KEPT = 20;
/** Solo runs whose racks can still be sent to the partner from this phone. */
export const SENDABLE_RUNS = 3;

export const UNTANGLE_LENGTHS = [5, 5, 5, 5, 6, 6, 6, 7, 7, 7] as const;
export const SKIP_AFTER_MS = 5000;
export const SKIP_PENALTY_MS = 20_000;
export const UNTANGLE_CEILING_MS = 300_000;
export const STEM_RETRIES = 20;

export const MAX_OPEN = 5;
export const BANK_AFTER_MS = 72 * 3_600_000;
export const KEEP_FINISHED = 30;
export const HISTORY_ROWS = 10;
export const FIRST_MISSED = 12;
/** The sealed envelope of the kit holds 2000 bytes; this leaves room for its own fields. */
export const ENTRY_BYTES = 1800;
export const REELS_KEPT = 50;

export const COLL = {
  rounds: `${ID}.rounds`,
  runs: `${ID}.runs`,
  solo: `${ID}.solo`,
  records: `${ID}.records`,
} as const;

/** One item per round: a challenge replaces the plain notice. Ends with the recipient, because clearing a key clears it in both inboxes. */
export const noticeKey = (roundId: string, to: string): string => `${ID}:ghost:${roundId}:${to}`;

export const LOCAL = {
  draft: (roundId: string): string => `${ID}:draft:${roundId}`,
  solo: `${ID}:solo`,
  sendable: `${ID}:sendable`,
  seenHauls: `${ID}:seenHauls`,
} as const;

export const SETTING = {
  lastSetup: `${ID}.lastSetup`,
  confirmEndEarly: `${ID}.confirmEndEarly`,
  toldGhost: `${ID}.toldGhost`,
} as const;
