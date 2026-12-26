// Key dates, days together and milestones — pure rules (spec 4.3).
import { addDays, addMonths, addYears, daysInMonth, diff, format, parse } from './days';
import { FUN_MILESTONES } from './content/funMilestones';
import type { Keepsake, KeyDate, LocalDay, Milestone, Occurrence } from './types';

export const TOGETHER_SINCE_ID = 'together-since';

/** The next time a key date happens, seen from `today`. */
export function nextOccurrence(d: Pick<KeyDate, 'day' | 'yearly' | 'noYear'>, today: LocalDay): Occurrence {
  const base = parse(d.day);
  const t = parse(today);
  if (!base || !t || !d.yearly) return { day: d.day, inDays: diff(today, d.day) };
  if (d.day > today) return withTurning({ day: d.day, inDays: diff(today, d.day) }, d, base.y, base.y);
  const inYear = (y: number): LocalDay => format(y, base.m, Math.min(base.d, daysInMonth(y, base.m)));
  let year = t.y;
  let candidate = inYear(year);
  if (candidate < today) candidate = inYear(++year);
  return withTurning({ day: candidate, inDays: diff(today, candidate) }, d, year, base.y);
}

function withTurning(o: Occurrence, d: Pick<KeyDate, 'noYear'>, year: number, baseYear: number): Occurrence {
  const turning = year - baseYear;
  return !d.noYear && turning >= 1 ? { ...o, turning } : o;
}

/** Whole calendar days elapsed since `since` (0 on the first day, never negative). */
export function daysTogether(since: LocalDay, today: LocalDay): number {
  const n = diff(since, today);
  return Number.isFinite(n) ? Math.max(0, n) : 0;
}

/** "Day one" on the first day, then "{n} days together". */
export function daysTogetherLabel(n: number): string {
  if (n <= 0) return 'Day one';
  return n === 1 ? '1 day together' : `${group(n)} days together`;
}

const group = (n: number): string => String(n).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

const KIND_PRIORITY: Record<Milestone['kind'], number> = { years: 0, months: 1, days: 2, fun: 3 };

function dayCounts(): number[] {
  const out: number[] = [];
  for (let n = 100; n <= 1000; n += 100) out.push(n);
  for (let n = 1500; n <= 5000; n += 500) out.push(n);
  for (let n = 6000; n <= 30000; n += 1000) out.push(n);
  return out;
}

function monthCounts(): number[] {
  const out = [1, 3, 6, 9];
  for (let m = 18; m <= 954; m += 12) out.push(m);
  return out;
}

function monthLabel(m: number): string {
  if (m === 1) return '1 month together';
  if (m === 6) return 'Half a year together';
  if (m < 12) return `${m} months together`;
  if (m === 18) return 'A year and a half together';
  return `${Math.floor(m / 12)}½ years together`;
}

const DAY_COUNTS = dayCounts();
const MONTH_COUNTS = monthCounts();

/** Every milestone of a relationship that started on `since`, unsorted. */
function allMilestones(since: LocalDay): Milestone[] {
  if (!parse(since)) return [];
  const out: Milestone[] = [];
  for (let y = 1; y <= 80; y++) {
    out.push({ id: `years-${y}`, day: addYears(since, y), label: y === 1 ? '1 year together' : `${y} years together`, kind: 'years' });
  }
  for (const m of MONTH_COUNTS) out.push({ id: `months-${m}`, day: addMonths(since, m), label: monthLabel(m), kind: 'months' });
  for (const n of DAY_COUNTS) out.push({ id: `days-${n}`, day: addDays(since, n), label: `${group(n)} days together`, kind: 'days' });
  for (const f of FUN_MILESTONES) out.push({ id: `fun-${f.slug}`, day: addDays(since, f.n), label: f.label, kind: 'fun' });
  return out;
}

/** Day first, then kind priority: years, months, days, fun. */
export const byDayThenKind = (a: Pick<Milestone, 'day' | 'kind'>, b: Pick<Milestone, 'day' | 'kind'>): number =>
  a.day < b.day ? -1 : a.day > b.day ? 1 : KIND_PRIORITY[a.kind] - KIND_PRIORITY[b.kind];

/** Every milestone with from ≤ day ≤ to, sorted by day, then years, months, days, fun. */
export function milestones(since: LocalDay, from: LocalDay, to: LocalDay): Milestone[] {
  return allMilestones(since).filter((m) => m.day >= from && m.day <= to).sort(byDayThenKind);
}

/** The first milestone on or after `today`, or null once every one has passed. */
export function nextMilestone(since: LocalDay, today: LocalDay): Milestone | null {
  return allMilestones(since).filter((m) => m.day >= today).sort(byDayThenKind)[0] ?? null;
}

/**
 * What the daily check should notice: every milestone of the last 7 days including today. All get a keepsake;
 * per day only the highest-priority one fires a moment (`fires`).
 */
export function milestonesToNotice(since: LocalDay, today: LocalDay): Array<Milestone & { fires: boolean }> {
  return markFiring(milestones(since, addDays(today, -6), today));
}

/** What to do about a kept milestone when "together since" is not what it was when it was kept. */
export type MilestoneRepair = { id: string; day: LocalDay } | { id: string; remove: true };

/**
 * Milestones the kit kept by itself follow the date: one that falls on another day moves there, one that has not come
 * yet goes, unless somebody has added a line, words or photos to it. Then it is theirs, and only its day can move.
 */
export function repairMilestones(kept: Array<Pick<Keepsake, 'id' | 'day' | 'source' | 'deletedAt' | 'sides' | 'photos' | 'body'>>, since: LocalDay, today: LocalDay): MilestoneRepair[] {
  const days = new Map(allMilestones(since).map((m) => [m.id, m.day]));
  const out: MilestoneRepair[] = [];
  for (const k of kept) {
    if (k.source?.module !== 'us-common-kit' || k.source.kind !== 'milestone' || k.deletedAt != null) continue;
    const day = days.get(k.source.id);
    if (!day || day === k.day) continue;
    if (day <= today) out.push({ id: k.id, day });
    else if (!k.body && !k.photos?.length && !Object.keys(k.sides ?? {}).length) out.push({ id: k.id, remove: true });
  }
  return out;
}

/** Flags the first (highest-priority) milestone of each day in an already sorted list. */
export function markFiring<M extends Pick<Milestone, 'day'>>(sorted: M[]): Array<M & { fires: boolean }> {
  const seen = new Set<LocalDay>();
  return sorted.map((m) => {
    const fires = !seen.has(m.day);
    seen.add(m.day);
    return { ...m, fires };
  });
}

/** Sort key dates by their next occurrence; one-off dates that have passed go last, most recent first. */
export function sortKeyDates(list: KeyDate[], today: LocalDay): KeyDate[] {
  const rank = (d: KeyDate): number => {
    const n = nextOccurrence(d, today).inDays;
    if (!Number.isFinite(n)) return Number.MAX_SAFE_INTEGER;
    return n >= 0 ? n : 1_000_000 - n;
  };
  return [...list].sort((a, b) => rank(a) - rank(b) || a.title.localeCompare(b.title) || (a.id < b.id ? -1 : 1));
}

/** The entry synthesized from profile.togetherSince. */
export function togetherSinceDate(day: LocalDay, createdBy = ''): KeyDate {
  return {
    id: TOGETHER_SINCE_ID, fixed: 'together-since', kind: 'anniversary', title: 'Together since', day,
    yearly: true, who: 'both', emoji: '🦦', createdBy,
  };
}
