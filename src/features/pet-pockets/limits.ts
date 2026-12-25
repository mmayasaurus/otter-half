// Every number of the module (spec section 4.1).
export const NOTE_MAX = 140;
export const COUPON_MAX = 80;
export const MEANING_MAX = 24;
export const JAR_LINE_MAX = 120;

/** Waiting things shown at once. */
export const POCKET_SHOWN = 3;
/** Paper parcels per sender and local day. Wrapped things have the goods kit's own limit. */
export const PAPER_PER_DAY = 3;

export const CHIRPS_PER_MINUTE = 6;
export const CHIRP_WINDOW_MS = 60_000;
export const REEL_MAX = 5;
export const CHIRP_KEEP_MS = 48 * 3_600_000;
export const CHIRP_DELETE_MS = 72 * 3_600_000;
export const CHIRP_DELETE_BATCH = 50;
export const REEL_GAP_MS = 300;
/** The caption stays this long after the call itself is over. */
export const CAPTION_LINGER_MS = 1_500;
/** An answer counts as one when it leaves within this time of hearing the call. */
export const ANSWER_WINDOW_MS = 8_000;
/** A call this young when it starts playing was heard live. */
export const LIVE_AGE_MS = 30_000;
export const ANSWER_CHEER_MS = 800;

export const JAR_LINES_MAX = 40;
export const JAR_DRAWS_PER_DAY = 3;
export const JAR_PARTNER_BIAS = 0.8;

export const KEPT_MAX = 300;
export const FAV_MAX = 3;
export const DRAFT_KEEP_MS = 24 * 3_600_000;
export const BATCH_MAX = 100;
