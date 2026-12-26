// Every number of the Tide Chart kit. Nothing else in the kit holds a threshold or a duration.
export const RHYTHM = {
  rolloverHour: 4,
  chartDays: 7,
  windowBack: 34,
  windowAhead: 15,
  paw: { holdMs: 2000, slopPx: 24, drainMs: 300, liveWindowMs: 60_000, spinFreshMs: 120_000, downTimeoutMs: 3500 },
  tide: { tiers: [4, 9, 16] as const, maxPerDay: 4, unlockId: 'meta.tide-goal', unlockLevel: 5, unlockDay: 7 },
  ashore: { maxDays: 14, presets: [3, 7, 14] as const },
  pace: {
    light: { todayItems: 3, suggestedGoals: 2 },
    regular: { todayItems: 4, suggestedGoals: 3 },
    lots: { todayItems: 5, suggestedGoals: 5 },
  },
  milestones: { fixed: [10, 25, 50, 100, 200, 365] as const, every: 365 },
  /** Longest the kit waits for the server before it carries on with what this phone has cached. */
  loadLimitMs: 4000,
  /** Longest an observer waits for a receipt that is on its way, so chips can show with the ceremony. */
  receiptWaitMs: 2500,
  /** The connection must be open and quiet this long before the phone counts as caught up. */
  caughtUpMs: 600,
  /** The wallet must read "resting" this long before the day is tucked in for that reason. */
  ceilingSettleMs: 3000,
  ceremonyFreshMs: 36 * 3_600_000,
  casTries: 4,
  reconcileDebounceMs: 300,
  /** How long after a refused hold the phone tries again by itself. */
  retryMs: 20_000,
  sharedLoopKinds: ['rhythm.', 'tidegoal.', 'season.', 'recap.week'] as const,
} as const;

/** Collection, document and channel names. Everything the kit stores lives under `meta-rhythm.`. */
export const COLL = {
  days: 'meta-rhythm.days',
  state: 'meta-rhythm.state',
  weeks: 'meta-rhythm.weeks',
  away: 'meta-rhythm.away',
  pace: 'meta-rhythm.pace',
  tally: 'meta-rhythm.tally',
  zones: 'meta-rhythm.zones',
} as const;
export const STATE_RAFT = 'raft';
export const STATE_PAW = 'paw';
export const STATE_COUNTS = 'counts';
export const PAW_CHANNEL = 'meta-rhythm.paw';
export const MODULE_ID = 'meta-rhythm';

/** Device-local preference keys (`@/core/prefs`, never synced). */
export const PREFS = {
  seen: 'meta-rhythm.seen',
  pawPending: 'meta-rhythm.pawPending',
  pawSent: 'meta-rhythm.pawSent',
  /** Days whose pair half this phone has sent. */
  daySent: 'meta-rhythm.daySent',
  pawOneTap: 'meta-rhythm.pawOneTap',
  tideIntro: 'meta-rhythm.tideIntroSeen',
  /** A milestone sheet that still waits for a quiet moment on home. */
  milestoneSheet: 'meta-rhythm.milestoneSheet',
} as const;
