// isDue, the rhythm score and beads (spec 4.10, 4.11). Pure: entries, days and rest days are passed in.
import { COVE } from '../constants';
import type { Bead, CareEntry, CareItem, LocalDay, MemberId, PauseSpan } from '../types';
import { addDays, diffDays, localDayOf, mondayOf, sundayOf, weekdayOf } from './dates';

/** Extra context the pure functions cannot read from the item alone. All optional. */
export interface DueCtx {
  /** Whose list this is: picks `per[viewer]` sizes and pauses. Default: the author of the first matching entry. */
  viewer?: MemberId;
  /** The item's creation day on the viewer's calendar. Default: the device-local day of `createdAt`. */
  createdDay?: LocalDay;
  /** Quiet days of pauses that are over (`pausedDays`). `pausedFrom`..`pausedUntil` of the item itself counts anyway. */
  paused?: ReadonlySet<LocalDay>;
}

/** Entries that belong to an item: `refId` is the item's id or one it had before a privacy change. */
export function entriesFor(item: Pick<CareItem, 'id' | 'prevIds'>, entries: readonly CareEntry[]): CareEntry[] {
  const prev = item.prevIds;
  return entries.filter((e) => e.refId !== undefined && (e.refId === item.id || (prev?.includes(e.refId) ?? false)));
}

/** The day an entry counts for on a list. A paw added after midnight belongs to the day it was asked for. */
export const countedDay = (e: Pick<CareEntry, 'day' | 'confirmsDay'>): LocalDay => e.confirmsDay ?? e.day;
/** When a one-off was done: for everybody who has it, or per person when each does their own. */
export const doneOnOf = (item: CareItem, viewer?: MemberId): LocalDay | undefined =>
  (item.mode === 'parallel' ? (viewer ? item.per?.[viewer]?.doneOn : undefined) : item.doneOn);

function viewerOf(item: CareItem, mine: readonly CareEntry[], ctx?: DueCtx): MemberId | undefined {
  return ctx?.viewer ?? (item.owner !== 'raft' ? item.owner : mine[0]?.by);
}
export function targetOf(item: CareItem, viewer?: MemberId): number {
  if (item.schedule.kind === 'anytime') return 0;
  const raw = (viewer ? item.per?.[viewer]?.perDay : undefined) ?? item.schedule.perDay ?? 1;
  return Math.min(COVE.perDayMax, Math.max(1, Math.floor(Number.isFinite(raw) ? raw : 1)));
}
export function pausedUntilOf(item: CareItem, viewer?: MemberId): LocalDay | undefined {
  const own = viewer ? item.per?.[viewer]?.pausedUntil : undefined;
  if (own && item.pausedUntil) return own > item.pausedUntil ? own : item.pausedUntil;
  return own ?? item.pausedUntil;
}

type Pausing = Pick<CareItem, 'pausedUntil' | 'pausedFrom' | 'pauses'>;
/** Older items do not say when their pause began: then nothing before `today` is taken for a quiet day. */
const spanOf = (p: Pausing | undefined, today: LocalDay): PauseSpan[] =>
  (p?.pausedUntil ? [{ from: p.pausedFrom ?? today, until: p.pausedUntil }] : []);
const partsOf = (item: CareItem, viewer?: MemberId): (Pausing | undefined)[] => [item, viewer ? item.per?.[viewer] : undefined];

function pauseCheck(item: CareItem, viewer: MemberId | undefined, today: LocalDay, ctx?: DueCtx): (d: LocalDay) => boolean {
  const spans = partsOf(item, viewer).flatMap((p) => spanOf(p, today));
  return (d) => spans.some((s) => s.from <= d && d < s.until) || (ctx?.paused?.has(d) ?? false);
}
/** Every day in [from, to] this item was paused for `viewer`, earlier pauses included. */
export function pausedDays(item: CareItem, viewer: MemberId | undefined, from: LocalDay, to: LocalDay): Set<LocalDay> {
  const out = new Set<LocalDay>();
  for (const s of partsOf(item, viewer).flatMap((p) => [...(Array.isArray(p?.pauses) ? p.pauses : []), ...spanOf(p, to)])) {
    for (let d = s.from > from ? s.from : from; d < s.until && d <= to; d = addDays(d, 1)) out.add(d);
  }
  return out;
}
/**
 * The pause fields to store when `pausedUntil` becomes `until` (spec 4.11). A new pause begins today, a longer one keeps its
 * first day, and one that is over (or ended early) moves to `pauses`, so its days stay known.
 */
export function pauseNote(before: Pausing | undefined, until: LocalDay | undefined, today: LocalDay): Pick<CareItem, 'pausedFrom' | 'pauses'> {
  const past = Array.isArray(before?.pauses) ? before.pauses : [];
  const was = before?.pausedUntil;
  const running = was !== undefined && today < was;
  if (running && until !== undefined && today < until) return { pausedFrom: before?.pausedFrom ?? today, pauses: before?.pauses };
  if (was !== undefined && was === until) return { pausedFrom: before?.pausedFrom, pauses: before?.pauses };
  const from = before?.pausedFrom;
  const end = running ? today : was;
  const all = from !== undefined && end !== undefined && from < end ? [...past, { from, until: end }] : past;
  const kept: PauseSpan[] = [];
  for (const s of all) {
    const near = kept.at(-1);
    if (near && s.from <= near.until) near.until = s.until > near.until ? s.until : near.until;
    else kept.push({ ...s });
  }
  return {
    pausedFrom: until !== undefined && today < until ? today : undefined,
    pauses: kept.length ? kept.slice(-COVE.pausesKept) : undefined,
  };
}
export const createdDayOf = (item: CareItem, ctx?: DueCtx): LocalDay => ctx?.createdDay ?? localDayOf(item.createdAt);

function doneDays(mine: readonly CareEntry[]): Set<LocalDay> {
  return new Set(mine.map(countedDay));
}
function lastBefore(days: Set<LocalDay>, day: LocalDay): LocalDay | undefined {
  let last: LocalDay | undefined;
  for (const d of days) if (d < day && (last === undefined || d > last)) last = d;
  return last;
}

/** Is this item asking for attention on `day`? `entries` are the ones that count for the viewer. */
export function isDue(item: CareItem, day: LocalDay, entries: CareEntry[], ctx?: DueCtx): boolean {
  const mine = entriesFor(item, entries);
  const viewer = viewerOf(item, mine, ctx);
  if (item.archivedAt) return false;
  if (day < createdDayOf(item, ctx)) return false;
  const paused = pausedUntilOf(item, viewer);
  if (paused && day < paused) return false;
  const s = item.schedule;
  if (s.kind === 'anytime') return false;
  const count = mine.filter((e) => countedDay(e) === day).length;
  if (count >= targetOf(item, viewer)) return false;
  const done = doneDays(mine);
  const doneOn = doneOnOf(item, viewer);
  switch (s.kind) {
    case 'daily':
      return true;
    case 'weekdays':
      return (s.weekdays ?? []).includes(weekdayOf(day));
    case 'times-per-week': {
      const from = mondayOf(day);
      const to = sundayOf(day);
      let n = 0;
      for (const d of done) if (d >= from && d <= to && d !== day) n++;
      return n < Math.min(7, Math.max(1, s.times ?? 1));
    }
    case 'every-n-days': {
      const last = lastBefore(done, day);
      return last === undefined || diffDays(last, day) >= Math.max(1, s.n ?? 2);
    }
    case 'once':
      return lastBefore(done, day) === undefined && !(doneOn && doneOn < day) && (!s.date || day >= s.date);
    default:
      return false;
  }
}

const ALPHA = Math.pow(0.5, 1 / COVE.rhythmHalfLife);
const ANYTIME_ALPHA = Math.pow(0.5, 1 / COVE.rhythmAnytimeHalfLife);
const round3 = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 1000) / 1000;

/**
 * How settled an item is, 0..1: exponential smoothing over opportunities with a half-life of 13. Rest days are frozen,
 * paused days too unless something was done on them; today never counts against. There is no counter and no reset.
 */
export function rhythm(entries: CareEntry[], item: CareItem, day: LocalDay, restDays?: ReadonlySet<LocalDay>, ctx?: DueCtx): number {
  const mine = entriesFor(item, entries);
  const viewer = viewerOf(item, mine, ctx);
  const done = doneDays(mine);
  const s = item.schedule;
  const doneOn = doneOnOf(item, viewer);
  if (s.kind === 'once') return (doneOn && doneOn <= day) || [...done].some((d) => d <= day) ? 1 : 0;

  const created = createdDayOf(item, ctx);
  const earliest = addDays(day, -COVE.rhythmLookbackDays);
  const start = created > earliest ? created : earliest;
  if (start > day) return 0;
  const paused = pauseCheck(item, viewer, day, ctx);
  const n = Math.max(1, s.n ?? 2);
  const times = Math.min(7, Math.max(1, s.times ?? 1));

  let score = 0;
  let lastDone: LocalDay | undefined = lastBefore(done, start);
  if (s.kind === 'every-n-days' && lastDone === undefined) lastDone = addDays(start, -n);
  let weekActive = 0;
  let weekDone = 0;

  for (let d = start; d <= day; d = addDays(d, 1)) {
    const resting = restDays?.has(d) ?? false;
    const isDone = !resting && done.has(d);
    const isFrozen = resting || (!isDone && paused(d));
    if (!isFrozen) {
      weekActive++;
      if (isDone) {
        score = score * ALPHA + (1 - ALPHA);
        weekDone++;
        lastDone = d;
      } else if (d < day) {
        if (s.kind === 'daily') score *= ALPHA;
        else if (s.kind === 'weekdays' && (s.weekdays ?? []).includes(weekdayOf(d))) score *= ALPHA;
        else if (s.kind === 'every-n-days' && lastDone !== undefined) {
          const gap = diffDays(lastDone, d);
          if (gap >= n && (gap - n) % n === 0) score *= ALPHA;
        } else if (s.kind === 'anytime') score *= ANYTIME_ALPHA;
      }
    }
    if (weekdayOf(d) === 0) {
      // Sunday closes a Monday–Sunday week; only a finished week (before today) can count against.
      if (s.kind === 'times-per-week' && d < day) {
        const passes = Math.max(0, Math.min(times, weekActive) - weekDone);
        if (passes > 0) score *= Math.pow(ALPHA, passes);
      }
      weekActive = 0;
      weekDone = 0;
    }
  }
  return round3(score);
}

export function rhythmLabel(score: number): string {
  return score < 0.2 ? 'just starting' : score < 0.5 ? 'finding its feet' : score < 0.8 ? 'steady' : 'second nature';
}

/** `days` beads ending at `day`. There is deliberately no state for an undone scheduled day. */
export function beadsFor(
  item: CareItem, entries: CareEntry[], day: LocalDay, days: number, restDays?: ReadonlySet<LocalDay>, ctx?: DueCtx,
): Bead[] {
  const mine = entriesFor(item, entries);
  const viewer = viewerOf(item, mine, ctx);
  const paused = pauseCheck(item, viewer, day, ctx);
  const byDay = new Map<LocalDay, { full: boolean }>();
  for (const e of mine) {
    const cur = byDay.get(countedDay(e)) ?? { full: false };
    if (!e.tiny) cur.full = true;
    byDay.set(countedDay(e), cur);
  }
  const count = Math.max(0, Math.min(366, Math.floor(days)));
  const out: Bead[] = [];
  for (let i = count - 1; i >= 0; i--) {
    const d = addDays(day, -i);
    const hit = byDay.get(d);
    const state: Bead['state'] = hit
      ? (hit.full ? 'done' : 'tiny')
      : (restDays?.has(d) ?? false) || paused(d) ? 'rest' : 'open';
    out.push({ day: d, state });
  }
  return out;
}

/** "9 of the last 14 days, 2 resting" */
export function beadSummary(beads: readonly Bead[]): string {
  const done = beads.filter((b) => b.state === 'done' || b.state === 'tiny').length;
  const rest = beads.filter((b) => b.state === 'rest').length;
  const span = beads.length === 1 ? 'the last day' : `the last ${beads.length} days`;
  return `${done} of ${span}${rest > 0 ? `, ${rest} resting` : ''}`;
}

type Rest = { from: LocalDay; to: LocalDay; visible?: boolean };
/** Old periods plus a new one. Periods of the same kind (shown or not) that overlap or touch become one. Oldest first. */
export function withRest(rests: readonly Rest[], added: Rest): Rest[] {
  const out: Rest[] = [];
  for (const r of [...rests, added].sort((a, b) => (a.from < b.from ? -1 : a.from > b.from ? 1 : 0))) {
    const near = out.findLast((x) => Boolean(x.visible) === Boolean(r.visible));
    if (near && r.from <= addDays(near.to, 1)) near.to = r.to > near.to ? r.to : near.to;
    else out.push({ ...r });
  }
  return out;
}

/** Every local day inside my Low Tide periods (closed and current), clipped to [from, to]. */
export function restDaySet(
  state: { lowTide?: { on: boolean; since: LocalDay; until?: LocalDay }; rests?: { from: LocalDay; to: LocalDay }[] } | undefined,
  from: LocalDay, to: LocalDay,
): Set<LocalDay> {
  const out = new Set<LocalDay>();
  const add = (a: LocalDay, b: LocalDay): void => {
    const lo = a > from ? a : from;
    const hi = b < to ? b : to;
    for (let d = lo; d <= hi && out.size < 800; d = addDays(d, 1)) out.add(d);
  };
  for (const r of state?.rests ?? []) add(r.from, r.to);
  const lt = state?.lowTide;
  if (lt?.on) add(lt.since, lt.until && lt.until < to ? lt.until : to);
  return out;
}
