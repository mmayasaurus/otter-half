// Every tunable number of the Holdfast Garden (spec 4.1). Tuning is a one-file change.
const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

export const ID = 'pet-holdfasts';
export const STALKS = 'pet-holdfasts.stalks';
/** Private to each of us: what I have already been shown. */
export const MINE = 'pet-holdfasts.me';

/** Live (not archived) holdfasts per Raft. */
export const MAX_LIVE = 12;
/** The kit's 10-minute undo plus one minute: older entries can no longer be taken back. */
export const SETTLE_MS = 11 * MINUTE;
/** How long a side-by-side mark stays open for a paw. */
export const PAW_WINDOW_MS = 24 * HOUR;
/** How long a join card (and later an invitation) is offered. */
export const INVITE_MS = 7 * 24 * HOUR;
/** Remembered day keys per member, and lit days. */
export const RING = 14;
/** A holdfast without a stalk document may simply still be arriving; after this it gets a new one. */
export const ORPHAN_MS = MINUTE;

export const GOAL = { weeks: 6, min: 8, max: 60 } as const;

export const TITLE_MAX = 60;
export const TINY_MAX = 80;
export const PER_DAY_MAX = 6;
export const LONG_PRESS_MS = 450;
export const HISTORY_DAYS = 28;

export const PASS = {
  /** a checkpoint pass this long after the entries last changed */
  quietMs: 2000,
  everyMs: 60_000,
  /** never wait longer than this for the kit before the first "since you were here" */
  readyMs: 1500,
} as const;

export const REWARD = {
  lantern: { shells: 3, xp: 2 },
  canopy: { shells: 15, xp: 10 },
  twin: { pearls: 1, xp: 5 },
  frond: { shells: 5 },
} as const;
