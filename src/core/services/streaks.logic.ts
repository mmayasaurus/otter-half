// Streak maths with a kind one-day grace. Pure.
//
// A streak counts days on which something was marked. Missing a single day does not end it: the streak simply
// carries on at the next mark (the missed day is not counted). That grace is available again once a week has
// passed since the last forgiven day, so a streak still means "most days" rather than "every other day".
// A streak that does lapse starts again at 1 with no fuss; `best` and `total` are never taken away.
import { addDays, dayDiff, isDayKey } from './day';
import type { DayKey } from './day';

/** Days that must pass after a forgiven day before another missed day can be forgiven. */
export const GRACE_COOLDOWN_DAYS = 7;
/** How many recent marked days a document remembers (enough to reconcile together-streaks after time apart). */
export const RECENT_DAYS = 21;

/** One streak (document `core.streaks/<memberId>.<key>`; the couple's shared one uses the owner 'both'). */
export interface StreakState {
  /** Current run in days, as of `last`. */
  count: number;
  /** Longest run ever. */
  best: number;
  /** Every day ever marked. */
  total: number;
  /** The latest marked day; null before the first mark. */
  last: DayKey | null;
  /** The latest missed day that was forgiven; null if none. */
  graceOn: DayKey | null;
  /** The most recent marked days, oldest first (at most RECENT_DAYS). */
  recent: DayKey[];
}

export interface StreakView {
  /** Current run. 0 once the streak has lapsed (or never started). */
  count: number;
  best: number;
  /** Marked today. */
  doneToday: boolean;
  /** Every day ever marked. */
  total: number;
  /** True while the run is being carried over a missed day by the grace. */
  resting: boolean;
  /** Latest marked day. */
  last: DayKey | null;
}

export function emptyStreak(): StreakState {
  return { count: 0, best: 0, total: 0, last: null, graceOn: null, recent: [] };
}

/**
 * A complete StreakState from whatever is stored. Days in the optional `days` map (marks made on a phone that had
 * not read the document yet) that come after `last` are counted on top.
 */
export function normalizeStreak(raw: unknown): StreakState {
  const r = (raw && typeof raw === 'object' ? raw : {}) as Record<string, unknown>;
  const n = (v: unknown): number => (typeof v === 'number' && Number.isFinite(v) && v > 0 ? Math.floor(v) : 0);
  const last = isDayKey(r.last) ? r.last : null;
  const recent = Array.isArray(r.recent) ? r.recent.filter(isDayKey).sort().slice(-RECENT_DAYS) : [];
  const days = r.days && typeof r.days === 'object' ? Object.keys(r.days).filter(isDayKey).sort() : [];
  const base: StreakState = {
    count: last ? Math.max(1, n(r.count)) : 0,
    best: Math.max(n(r.best), last ? Math.max(1, n(r.count)) : 0),
    total: Math.max(n(r.total), last ? 1 : 0),
    last,
    graceOn: isDayKey(r.graceOn) ? r.graceOn : null,
    recent,
  };
  return days.reduce(markStreak, base);
}

function graceAvailable(state: StreakState, missed: DayKey): boolean {
  return state.graceOn === null || dayDiff(state.graceOn, missed) >= GRACE_COOLDOWN_DAYS;
}

/** The streak after marking `today`. Marking the same day twice (or an earlier day) changes nothing. */
export function markStreak(state: StreakState, today: DayKey): StreakState {
  if (state.last !== null && dayDiff(state.last, today) <= 0) return state;
  const gap = state.last === null ? Number.POSITIVE_INFINITY : dayDiff(state.last, today);
  let count = 1;
  let graceOn = state.graceOn;
  if (gap === 1) {
    count = state.count + 1;
  } else if (gap === 2 && state.last !== null) {
    const missed = addDays(state.last, 1);
    if (graceAvailable(state, missed)) {
      count = state.count + 1;
      graceOn = missed;
    }
  }
  return {
    count,
    best: Math.max(state.best, count),
    total: state.total + 1,
    last: today,
    graceOn,
    recent: [...state.recent.filter((d) => d !== today), today].sort().slice(-RECENT_DAYS),
  };
}

/** How the streak looks on `today`. */
export function viewStreak(state: StreakState, today: DayKey): StreakView {
  const base = { best: state.best, total: state.total, last: state.last };
  if (state.last === null) return { ...base, count: 0, doneToday: false, resting: false };
  const gap = dayDiff(state.last, today);
  if (gap <= 0) return { ...base, count: state.count, doneToday: gap === 0, resting: false };
  if (gap === 1) return { ...base, count: state.count, doneToday: false, resting: false };
  if (gap === 2 && graceAvailable(state, addDays(state.last, 1))) {
    return { ...base, count: state.count, doneToday: false, resting: true };
  }
  return { ...base, count: 0, doneToday: false, resting: false };
}

/**
 * Bring the couple's shared streak up to date: every day both partners marked, later than the shared streak's
 * last day, is applied in order. Either phone can run this at any time and both arrive at the same answer.
 */
export function syncTogether(together: StreakState, mine: readonly DayKey[], theirs: readonly DayKey[]): StreakState {
  const theirSet = new Set(theirs);
  const shared = [...new Set(mine)].filter((d) => theirSet.has(d)).sort();
  let state = together;
  for (const d of shared) {
    if (state.last === null || d > state.last) state = markStreak(state, d);
  }
  return state;
}
