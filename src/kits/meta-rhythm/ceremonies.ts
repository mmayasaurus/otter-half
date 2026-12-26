// Which moments still deserve a small celebration on this phone, and where it plays (spec 4.11).
// A device-local record remembers what was already observed; on a fresh install it is filled silently.
import { getPref, setPref } from '@/core/prefs';
import { hasDay } from './bits';
import { PREFS, RHYTHM } from './config';
import { addDays } from './daykey';
import type { PawState, RaftRhythmState, WeekDoc } from './docs';
import { addWeeks, isoWeekOf } from './isoweek';
import type { DayKey, MemberId, RewardReceipt } from './types';

export interface Seen {
  /** Raft and member this record belongs to. */
  who: string;
  /** Both-in days already observed (recent ones only). */
  days: DayKey[];
  paw: string | null;
  tiers: Record<string, number>;
  milestone: number;
}

export type Moment =
  | { kind: 'both'; day: DayKey; togetherDays: number; fresh: boolean; receipt?: RewardReceipt }
  | { kind: 'paw'; pairId: string; live: boolean; spin: boolean; fresh: boolean; receipt?: RewardReceipt }
  | { kind: 'tide'; week: string; tier: 1 | 2 | 3; fresh: boolean }
  | { kind: 'milestone'; n: number; day: DayKey; fresh: true };

export interface Observed {
  who: string;
  me: MemberId;
  today: DayKey;
  at: number;
  bothDays: readonly DayKey[];
  raft: RaftRhythmState;
  paw: PawState;
  weeks: readonly WeekDoc[];
}

const KEEP_DAYS = RHYTHM.windowBack + RHYTHM.windowAhead;

/** Compare what is there with what this phone has seen. Pure: returns the moments and the new record. */
export function observe(seen: Seen | null, now: Observed): { moments: Moment[]; seen: Seen } {
  const tiers: Record<string, number> = {};
  for (const week of now.weeks) if (week.reached > 0) tiers[week.week] = week.reached;
  const horizon = addDays(now.today, -KEEP_DAYS);
  // A day that is not counted yet waits for the run that counts it, so its line never names an old number.
  const recentDays = now.bothDays.filter((day) => day >= horizon && hasDay(now.raft.both, day));
  const reachedMilestones = Object.entries(now.raft.milestones).map(([n, m]) => ({ n: Number(n), day: m.day })).sort((a, b) => a.n - b.n);
  const topMilestone = reachedMilestones.at(-1)?.n ?? 0;
  const pairId = now.paw.last?.pairId ?? null;

  if (!seen || seen.who !== now.who) {
    return { moments: [], seen: { who: now.who, days: recentDays, paw: pairId, tiers, milestone: topMilestone } };
  }
  const moments: Moment[] = [];
  const yesterday = addDays(now.today, -1);
  for (const day of recentDays) {
    if (seen.days.includes(day)) continue;
    moments.push({ kind: 'both', day, togetherDays: now.raft.togetherDays, fresh: day >= yesterday });
  }
  const last = now.paw.last;
  if (last && last.pairId !== seen.paw && last.days[now.me]) {
    const age = now.at - last.at;
    moments.push({
      kind: 'paw', pairId: last.pairId, live: last.live, spin: last.live && age <= RHYTHM.paw.spinFreshMs,
      fresh: age <= RHYTHM.ceremonyFreshMs,
    });
  }
  const thisWeek = isoWeekOf(now.today);
  const lastWeek = addWeeks(thisWeek, -1);
  for (const [week, reached] of Object.entries(tiers).sort(([a], [b]) => (a < b ? -1 : 1))) {
    const before = seen.tiers[week] ?? 0;
    for (let tier = before + 1; tier <= reached; tier++) {
      // Two marks at once play as one swell: only the highest is fresh.
      moments.push({ kind: 'tide', week, tier: tier as 1 | 2 | 3, fresh: week >= lastWeek && tier === reached });
    }
  }
  for (const m of reachedMilestones) {
    if (m.n > seen.milestone) moments.push({ kind: 'milestone', n: m.n, day: m.day, fresh: true });
  }
  return {
    moments,
    seen: {
      who: now.who,
      days: [...new Set([...seen.days.filter((d) => d >= horizon), ...recentDays])].sort(),
      paw: pairId,
      tiers: { ...Object.fromEntries(Object.entries(seen.tiers).filter(([w]) => w >= isoWeekOf(horizon))), ...tiers },
      milestone: Math.max(seen.milestone, topMilestone),
    },
  };
}

export const readSeen = (): Seen | null => getPref<Seen | null>(PREFS.seen, null);
export const writeSeen = (seen: Seen): void => setPref(PREFS.seen, seen);

// --- The sheet that waits ------------------------------------------------------------------------------

/** Milestones reached but not yet shown on this phone (survives a closed app). */
export const waitingMilestone = (who: string): number | null => {
  const raw = getPref<{ who: string; n: number } | null>(PREFS.milestoneSheet, null);
  return raw && raw.who === who ? raw.n : null;
};
export const setWaitingMilestone = (who: string, n: number | null): void =>
  setPref(PREFS.milestoneSheet, n === null ? null : { who, n });

// --- Surfaces: a mounted chart, pad or card plays its own moment; otherwise it becomes a toast ------------

type Surface = 'both' | 'paw' | 'tide';
type SurfaceMoment<K extends Surface> = Extract<Moment, { kind: K }>;
const surfaces = new Map<Surface, Set<(m: Moment) => void>>();

export function onMoment<K extends Surface>(kind: K, play: (m: SurfaceMoment<K>) => void): () => void {
  let set = surfaces.get(kind);
  if (!set) surfaces.set(kind, (set = new Set()));
  const fn = (m: Moment): void => play(m as SurfaceMoment<K>);
  set.add(fn);
  return () => {
    set.delete(fn);
  };
}
/** True when a mounted component took the moment. */
export function playOnSurface(m: Moment): boolean {
  const set = surfaces.get(m.kind as Surface);
  if (!set || set.size === 0) return false;
  [...set].forEach((fn) => fn(m));
  return true;
}
