// Public types of the Tide Chart kit (`@/core/days`). Document shapes live in ./docs.ts.

/** A member id, as in `Member.id` of the SDK. */
export type MemberId = string;
/** An in-app path, e.g. '/' or '/f/us-lists/list/abc'. */
export type DeepLink = string;
/** One emoji (PLATFORM.md section 5). */
export type IconSpec = string;

/** 'YYYY-MM-DD', member-local, 04:00 rollover. */
export type DayKey = string;

export type StampKind = 'care' | 'ritual' | 'play' | 'tool' | 'quest';

export type DayMark = 'both' | 'one' | 'none' | 'ashore';

export interface ChartDay {
  day: DayKey;
  mark: DayMark;
  isToday: boolean;
  /** Earlier than the Raft's first day. */
  before: boolean;
  /** How many members stamped the day. A count, never who. */
  stamps: 0 | 1 | 2;
  /** A Paw Hold was completed on this day. */
  held: boolean;
}

export interface TideChartView {
  /** Exactly 7, oldest first, last is my today. */
  days: ChartDay[];
  togetherDays: number;
  /** 10, 25, 50, 100, 200, 365, 730, ... */
  nextMilestone: number;
  loading: boolean;
}

/** Counts only, never identities. For seasons, recap and keepsakes. */
export interface DayRecord {
  day: DayKey;
  stamps: 0 | 1 | 2;
  both: boolean;
  /** A hold was completed on this day. */
  pawHold: boolean;
  game: boolean;
  /** Either partner was ashore. */
  ashore: boolean;
  mark: DayMark;
}

export type PawPadState = 'open' | 'theirs-waiting' | 'mine-waiting' | 'complete';

export interface PawHoldView {
  /** I have used today's hold. */
  mine: boolean;
  /** A partner print is on the pad (waiting for me, or part of today's hold). */
  theirs: boolean;
  /** My hold today met a partner print. */
  complete: boolean;
  /** Both pads are being held right now (channel). */
  live: boolean;
  /** Commit my hold; the pad calls this after 2 s; also the accessible path. */
  press(): Promise<void>;
  state: PawPadState;
  /** False once I have held today. */
  canPress: boolean;
  /** A hold completed during my today (even if my print was from an earlier day). */
  metToday: boolean;
  /** Partner's pad is down right now. */
  partnerHolding: boolean;
  /** My hold is saved on this phone and not yet on the Raft. */
  pending: boolean;
  /** Lifetime completed holds. */
  holds: number;
}

export interface TideGoalView {
  /** Default: ISO week of my today. */
  week: string;
  /** Pooled, 0..28. */
  points: number;
  /** [4, 9, 16] */
  tiers: readonly [number, number, number];
  reached: 0 | 1 | 2 | 3;
  /** False until the unlock rule opens it. */
  open: boolean;
  /** Next mark, null after the third. */
  next: number | null;
  /** Monday..Sunday, for a dated caption. */
  range: { from: DayKey; to: DayKey };
}

export interface AshoreView {
  ashore: boolean;
  /** Last ashore day, inclusive. */
  until?: DayKey;
  /** 1..14 from today, or null = I'm back. Mine only. */
  set(days: number | null): Promise<void>;
  from?: DayKey;
  /** until + 1 */
  backOn?: DayKey;
  /** 1..14: the `set(days)` that would keep the present date. Start a "stay longer" stepper just above it; never show it. */
  length?: number;
}

export type Pace = 'light' | 'regular' | 'lots';
export interface PaceCounts {
  todayItems: 3 | 4 | 5;
  suggestedGoals: 2 | 3 | 5;
}

export type TuckReason = 'set-done' | 'ceiling' | 'manual';

export interface TuckedInView {
  tuckedIn: boolean;
  /** Default 'manual'; idempotent per day. */
  tuckIn(why?: TuckReason): Promise<void>;
  partnerTuckedIn: boolean;
  bothTuckedIn: boolean;
}

export interface GentleTally {
  /** Cumulative, never decreases. */
  total: number;
  /** Distinct days with at least one bump. */
  daysTakenPart: number;
  /** Oldest first, my today last. */
  last7: DayMark[];
  /** Default 1; n >= 1. */
  bump(n?: number): Promise<void>;
}

/**
 * What the economy hands back for a grant. Structural twin of `RewardReceipt` in `@/core/rewards`, so a real
 * receipt can be passed wherever this type is expected.
 */
export interface RewardReceipt {
  grantId: string;
  shells: number;
  pearls: number;
  bondXp: number;
  duplicate: boolean;
  resting: boolean;
  levelUp?: { from: number; to: number };
  pending?: boolean;
  pair?: 'half' | 'complete';
  quiet?: boolean;
}

export type RhythmEvent =
  | { type: 'rollover'; day: DayKey }
  | { type: 'stamp'; day: DayKey; first: boolean }
  | { type: 'both-in'; day: DayKey; togetherDays: number; receipt?: RewardReceipt }
  | { type: 'milestone'; n: number; day: DayKey }
  | { type: 'paw-complete'; pairId: string; live: boolean; receipt?: RewardReceipt }
  | { type: 'tide-tier'; week: string; tier: 1 | 2 | 3 }
  | { type: 'ashore'; memberId: MemberId; ashore: boolean; until?: DayKey }
  | { type: 'tucked'; day: DayKey; why: TuckReason };

export interface RhythmPorts {
  /** notify.toast */
  toast?(t: { title: string; body?: string; link?: DeepLink; icon?: IconSpec }): void;
  /** feed.post */
  postFeed?(p: {
    kind: string;
    line: string;
    actors: MemberId[] | 'raft';
    weight?: 1 | 2 | 3;
    dedupeKey?: string;
    link?: DeepLink;
    /** The same moment without its subject ("held paws ..."), for feeds that add "You two" themselves. */
    predicate?: string;
  }): void;
  /** notify.send, class 'partner' */
  notifyPartner?(n: {
    kind: string;
    title: string;
    body?: string;
    link: DeepLink;
    tag?: string;
    actionable?: boolean;
  }): void;
  /** notify.resolve */
  resolveNotice?(tag: string): void;
  /** Raft counters for Keystones: `pawHolds`, `pawHoldLive`, `tideGoalTiers`, each prefixed `meta-rhythm.`. Off by default. */
  bumpStat?(name: string, n: number, opts?: { for: 'raft' }): void;
  /** Ask the economy to rest repeatable Shells for the day (optional; see README). */
  restRewards?(day: DayKey): void;
}
