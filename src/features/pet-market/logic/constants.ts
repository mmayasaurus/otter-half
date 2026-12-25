// Starting values for tuning (spec section 4.1). Prices are never set here: they come from the goods kit.
export const MAX_TABLES = 3;
export const MAX_WISHES = 3;
export const NOTE_MAX = 140;
export const GIFTS_PER_DAY = 3;
export const GIFT_AT_MIN_MIN = 10;
export const GIFT_AT_MAX_DAYS = 60;
export const WELCOME_SHELLS = 30;
export const SEEN_MAX = 24;
export const ROUND_HORIZON_DAYS = 28;
export const STAPLE_MAX = 16;
/** A pending gift whose purchase never completed is dropped after this long. */
export const PENDING_STALE_MS = 120_000;
/** Private "you wrapped this" marks are kept this many days. */
export const WRAPPED_KEEP_DAYS = 60;
/** First table things already owned before the fresh table button is promoted. */
export const FAMILIAR_AT = 5;
export const LONG_PRESS_MS = 500;
export const LONG_PRESS_MOVE_PX = 10;
export const REACTION_MS = 4000;

export const MINUTE_MS = 60_000;
export const DAY_MS = 86_400_000;
