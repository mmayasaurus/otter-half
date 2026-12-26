// Pure rules: marks, day records, Together Days counting, milestones, Tide Goal points and tiers.
import { countDays, hasDay, withDay } from './bits';
import { RHYTHM } from './config';
import { addDays, diffDays } from './daykey';
import { daysOfIsoWeek } from './isoweek';
import type { DayDoc, RaftRhythmState } from './docs';
import type { ChartDay, DayKey, DayMark, DayRecord, MemberId } from './types';

type Days = (day: DayKey) => DayDoc | undefined;

/** How many of `members` stamped the day (0, 1 or 2). */
export function stampCount(doc: DayDoc | undefined, members: readonly MemberId[]): 0 | 1 | 2 {
  let n = 0;
  for (const id of members.slice(0, 2)) if (doc?.stamps?.[id] === true) n++;
  return n as 0 | 1 | 2;
}

/** Both-in: a stamp from each of the two members. Never true on a solo float. */
export function isBoth(doc: DayDoc | undefined, members: readonly MemberId[]): boolean {
  return members.length >= 2 && stampCount(doc, members) === 2;
}

export function anyAshore(doc: DayDoc | undefined, members: readonly MemberId[]): boolean {
  return members.some((id) => doc?.ashore?.[id] === true);
}

/** Precedence: both > ashore > one > none (spec 4.4). */
export function markFor(doc: DayDoc | undefined, members: readonly MemberId[]): DayMark {
  if (isBoth(doc, members)) return 'both';
  if (anyAshore(doc, members)) return 'ashore';
  return stampCount(doc, members) >= 1 ? 'one' : 'none';
}

export function dayRecord(day: DayKey, doc: DayDoc | undefined, members: readonly MemberId[]): DayRecord {
  return {
    day,
    stamps: stampCount(doc, members),
    both: isBoth(doc, members),
    pawHold: Boolean(doc?.pawHold),
    game: doc?.game === true,
    ashore: anyAshore(doc, members),
    mark: markFor(doc, members),
  };
}

/** The seven chart entries: my today and the six labels before it, oldest first. */
export function chartDays(
  today: DayKey, docOf: Days, members: readonly MemberId[], raftFirstDay: DayKey | null,
): ChartDay[] {
  const out: ChartDay[] = [];
  for (let i = RHYTHM.chartDays - 1; i >= 0; i--) {
    const day = addDays(today, -i);
    const doc = docOf(day);
    out.push({
      day,
      mark: markFor(doc, members),
      isToday: i === 0,
      before: raftFirstDay !== null && diffDays(day, raftFirstDay) < 0,
      stamps: stampCount(doc, members),
      held: Boolean(doc?.pawHold),
    });
  }
  return out;
}

// --- Together Days --------------------------------------------------------------------------------------

export function isMilestone(n: number): boolean {
  if ((RHYTHM.milestones.fixed as readonly number[]).includes(n)) return true;
  return n > RHYTHM.milestones.every && n % RHYTHM.milestones.every === 0;
}

/** The smallest milestone strictly above `n`: 10, 25, 50, 100, 200, 365, 730, ... */
export function nextMilestone(n: number): number {
  for (const m of RHYTHM.milestones.fixed) if (m > n) return m;
  return (Math.floor(n / RHYTHM.milestones.every) + 1) * RHYTHM.milestones.every;
}

/** The economy key of a Together Days milestone (`@/core/rewards`, amounts in its config). */
export function milestoneKey(n: number): `milestone.${string}` {
  return (RHYTHM.milestones.fixed as readonly number[]).includes(n) ? `milestone.days.${n}` : 'milestone.days.year';
}

/**
 * The counting step as a pure function: the state with `day` counted. Returns the same object when the day's
 * bit is already set, so applying it twice (or from both phones) changes nothing.
 */
export function countBothDay(state: RaftRhythmState, day: DayKey, at: number): RaftRhythmState {
  if (hasDay(state.both, day)) return state;
  const both = withDay(state.both, day);
  const togetherDays = countDays(both);
  const milestones = { ...state.milestones };
  if (isMilestone(togetherDays) && !milestones[String(togetherDays)]) milestones[String(togetherDays)] = { day, at };
  return {
    togetherDays,
    both,
    firstBothDay: !state.firstBothDay || day < state.firstBothDay ? day : state.firstBothDay,
    lastBothDay: !state.lastBothDay || day > state.lastBothDay ? day : state.lastBothDay,
    milestones,
  };
}

// --- Tide Goal -------------------------------------------------------------------------------------------

/** min(4, stamps + (both ? 1 : 0) + (game ? 1 : 0)) */
export function dayPoints(doc: DayDoc | undefined, members: readonly MemberId[]): number {
  const stamps = stampCount(doc, members);
  const points = stamps + (isBoth(doc, members) ? 1 : 0) + (doc?.game === true ? 1 : 0);
  return Math.min(RHYTHM.tide.maxPerDay, points);
}

/** Sum over the week's seven labels, Monday to Sunday. Always derived; there is no counter to drift. */
export function weekPoints(week: string, docOf: Days, members: readonly MemberId[]): number {
  let total = 0;
  for (const day of daysOfIsoWeek(week)) total += dayPoints(docOf(day), members);
  return total;
}

export function tierFor(points: number): 0 | 1 | 2 | 3 {
  const [t1, t2, t3] = RHYTHM.tide.tiers;
  return points >= t3 ? 3 : points >= t2 ? 2 : points >= t1 ? 1 : 0;
}

export function nextTideMark(points: number): number | null {
  for (const t of RHYTHM.tide.tiers) if (points < t) return t;
  return null;
}

// --- Notices ---------------------------------------------------------------------------------------------

/** True for class `app` notice kinds that belong to a shared loop (spec 4.8.9). */
export function isSharedLoopKind(kind: string): boolean {
  return RHYTHM.sharedLoopKinds.some((prefix) => kind.startsWith(prefix));
}

/** Clamp an ashore length to 1..14 whole days. */
export function clampAshoreDays(n: number): number {
  const whole = Math.floor(Number.isFinite(n) ? n : 1);
  return Math.max(1, Math.min(RHYTHM.ashore.maxDays, whole));
}

/** What `set()` would take today to land on the same date again. For pre-filling a stepper, never shown as a countdown. */
export const ashoreLength = (until: DayKey, now: DayKey): number => clampAshoreDays(diffDays(until, now) + 1);
/** Where "Stay longer" starts: one day past the present date, as far as the longest break allows. */
export const longerBy = (length: number): number => clampAshoreDays(length + 1);
