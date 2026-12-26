// Document shapes of the kit's collections (spec section 5). All small; shared unless marked private.
import type { MonthMasks } from './bits';
import type { DayKey, MemberId, Pace, StampKind } from './types';

/** `meta-rhythm.days/{dayKey}` — merge only; each member writes their own keys. */
export interface DayDoc {
  day: DayKey;
  stamps?: Partial<Record<MemberId, true>>;
  /** A shared game was finished on this label. */
  game?: true;
  /** This member used their hold on this label. */
  pawPressed?: Partial<Record<MemberId, true>>;
  /** A hold completed on this label (the joiner's label). */
  pawHold?: { at: number; live: boolean };
  tucked?: Partial<Record<MemberId, true>>;
  /** false = was planned, then shortened. */
  ashore?: Partial<Record<MemberId, boolean>>;
}

/** `meta-rhythm.state/raft` — compare-and-set for the counting step. */
export interface RaftRhythmState {
  /** == number of set bits in `both`. */
  togetherDays: number;
  both: MonthMasks;
  firstBothDay?: DayKey;
  lastBothDay?: DayKey;
  milestones: Record<string, { day: DayKey; at: number; paid?: true }>;
}

export interface PawWaiting { by: MemberId; day: DayKey; at: number; touchedAt?: number; pairId: string }
export interface PawLast { pairId: string; at: number; live: boolean; days: Record<MemberId, DayKey> }

/** `meta-rhythm.state/paw` — compare-and-set only, always the result of `resolvePress`. */
export interface PawState {
  waiting: PawWaiting | null;
  /** Latest label whose press has been resolved, per member. */
  seen: Partial<Record<MemberId, DayKey>>;
  /** Lifetime completed holds. */
  holds: number;
  last: PawLast | null;
}

/** `meta-rhythm.state/counts` — cumulative Raft counters behind the stats in spec 7.4 (atomic increments). */
export interface RhythmCounts { pawHoldsLive?: number; tideMarks?: number; highTides?: number }

export type TierKey = '1' | '2' | '3';

/** `meta-rhythm.weeks/{isoWeek}` — compare-and-set to raise `reached`; the rest are merges. */
export interface WeekDoc {
  week: string;
  /** Snapshot of the derived value. */
  points: number;
  reached: 0 | 1 | 2 | 3;
  tiers: Partial<Record<TierKey, { at: number }>>;
  /** The tier's grant went through; one grant pays the Raft and both partners. */
  raftPaid?: Partial<Record<TierKey, true>>;
}

/** `meta-rhythm.away/{memberId}` — written only by its member. */
export interface AwayDoc { from: DayKey; until: DayKey; untilMs: number; setAt: number }

/** `meta-rhythm.pace/{memberId}` — private to its author. */
export interface MyRhythm {
  pace?: Pace;
  lastStampDay?: DayKey;
  /** First-stamp-of-day counts, for the diagnostics screen. */
  kinds?: Partial<Record<StampKind, number>>;
  health?: { days?: number; tucked?: number; ceiling?: number };
}

/** `meta-rhythm.tally/{scope}.raft` or `{scope}.{memberId}` — the member form is private to its author. */
export interface TallyDoc {
  total?: number;
  /**
   * One key per day ('01' to '31') under member and 'YYYY-MM'. A bump merges its own key and nothing else, so a phone
   * that has not read the document yet, or a second device, can only ever add days.
   */
  days?: Partial<Record<MemberId, TallyDays>>;
}
export type TallyDays = Record<string, Record<string, number>>;

/** `meta-rhythm.zones/{memberId}` — the member's IANA zone, refreshed by their own phone on start and resume. */
export interface ZoneDoc { tz: string; at: number }

export const EMPTY_RAFT_STATE: RaftRhythmState = { togetherDays: 0, both: {}, milestones: {} };
export const EMPTY_PAW_STATE: PawState = { waiting: null, seen: {}, holds: 0, last: null };
