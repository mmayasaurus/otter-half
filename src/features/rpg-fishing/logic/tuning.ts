// Every number of the game. Change them here, then run logic/reel.test.ts: it plays 1,500 fish with three kinds of thumb.
export const STEP = 1 / 60;

export const CAST = {
  /** The meter runs 0 to 100 in this many seconds, and back in as many. */
  rise: 1.1, near: 34, middle: 67, tap: 0.12, tapAt: 50, flight: 0.6,
} as const;

export const BITE = {
  base: { common: 10, uncommon: 6, shy: 3 }, zone: 3, time: 3,
  oddityAfter: 4, oddityIn: 12, promiseAfter: 11,
} as const;

export const WAIT = {
  min: 2500, spread: 3501, tells: 3, tell: 0.7, gap: 0.6, window: 1.5,
  /** After an early press the tell starts over; after a passed window there is one more. */
  early: 1.2, again: 1.5, passes: 2,
  first: { wait: 2500, tells: 1, window: 4 },
} as const;

export const REEL = {
  wind: 55, ease: -50, accel: 220,
  start: 50, grace: 1, limit: 1.8, recover: 2, easeCost: 20, warn: 0.5, shake: 0.9,
  /** The very first time a member reels, the band waits this long. */
  frozen: 1.5,
  W: [0, 18, 16, 14, 12], land: [0, 4.5, 5.5, 6.5, 8],
} as const;

export const BAND = {
  drifter: { speed: 14, low: 30, high: 70 },
  darter: { first: 1, every: 1.1, more: 701, jump: 18, spread: 15, low: 25, high: 75, speed: 90 },
  sulker: { first: 1, drop: 30, floor: 25, down: 60, up: 20, top: 62, rest: 1.4, more: 1001 },
  diver: { down: 14, low: 28, up: 42, high: 70 },
} as const;

export const RELAXED = { W: 1.6, speed: 0.75, outside: 0.25 } as const;

/** The landing plays out before the card is there; the thumb is not heard until a moment after that. */
export const LANDED = { stop: 0.08, swing: 0.62, shy: 0.5, deaf: 0.35 } as const;
export const LEAD_IN = 1;
export const GULL_AFTER = 40;

export const PARCELS = [
  { k: '1', at: 1, n: 1, xp: 5 }, { k: '3', at: 3, n: 2, xp: 0 }, { k: '6', at: 6, n: 2, xp: 0 },
] as const;
export const RECENT_MAX = 12;
export const KEEP_CRATES_DAYS = 7;
