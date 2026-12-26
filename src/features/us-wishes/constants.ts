// Limits and timings (spec 4.0).
export const FEATURE = 'us-wishes';
/** The shared collections and the drafts. The two private ones are named only in private/store.ts. */
export const COLL = { dreams: 'us-wishes.someday', wishes: 'us-wishes.wishlist', gifts: 'us-wishes.gifts', drafts: 'us-wishes.drafts' } as const;
export const KEY = {
  cover: 'us-wishes.cover', spotlight: 'us-wishes.spotlight', notMe: 'us-wishes.notMe', occHide: 'us-wishes.occHide',
  credited: 'us-wishes.credited', told: 'us-wishes.told', unwrapped: 'us-wishes.unwrapped', onitIntro: 'us-wishes.onitIntro',
} as const;

export const TITLE_MAX = 80;
export const WHY_MAX = 240;
export const WISH_NOTE_MAX = 300;
export const WHERE_MAX = 120;
export const STASH_NOTE_MAX = 500;
export const THOUGHT_DRAFT_MAX = 300;
export const THOUGHT_MAX = 500;
export const LINE_MAX = 140;
export const PASTE_MAX = 20;
export const HINTS_MAX = 3;
export const SKY_STARS_MAX = 60;
export const OCCASION_WINDOW_DAYS = 45;
export const OCCASION_PICK_DAYS = 400;
export const OCCASION_GRACE_DAYS = 14;
export const DONE_CARD_DAYS = 14;
export const CREDIT_WINDOW_DAYS = 14;
export const CREDIT_KEEP_DAYS = 60;
export const QUIET_AFTER_DAYS = 30;
export const SPOTLIGHT_MIN = 3;
export const SPOTLIGHT_RECENT = 5;
export const SPOTLIGHT_REST_DAYS = 30;
export const DIGEST_WAIT_MS = 90_000;
export const DIGEST_GAP_MS = 3 * 3_600_000;
export const LID_IDLE_MS = 120_000;
export const PHOTO_EDGE = 1600;
export const UNWRAPPED_KEEP = 100;
export const PRIVATE_PURGE_DAYS = 90;
export const UNDO_MS = 6_000;
export const DAY_MS = 86_400_000;
