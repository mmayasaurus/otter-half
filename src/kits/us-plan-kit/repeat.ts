// Repeat rules: one way to make a thing repeat. Pure: no clock, no SDK. "Today" is always passed in.
//
// Two modes. A `schedule` rule lives on a fixed grid counted from its anchor ("bin day stays bin day").
// An `after-done` rule counts from the last completion ("water the plants ten days after the last time").
import { addDays, addMonths, clampMonthDay, diffDays, isLocalDay, partsOf, weekdayOf } from './days';
import type { AfterDoneRule, LocalDay, RepeatRule, ScheduleRule } from './types';

const MAX_YEAR = 9999;

function bad(message: string): never {
  throw new RangeError(message);
}

function needDay(d: unknown): LocalDay {
  if (!isLocalDay(d)) bad('bad day');
  return d;
}

/** Sorts weekdays, drops unusable fields, validates. Every repeat function calls this on entry. */
export function normalizeRepeat(rule: RepeatRule): RepeatRule {
  if (rule === null || typeof rule !== 'object') bad('bad rule');
  const every = rule.every;
  if (typeof every !== 'number' || !Number.isInteger(every) || every < 1 || every > 999) bad('bad interval');
  if (rule.mode === 'after-done') {
    if (rule.unit !== 'day' && rule.unit !== 'week' && rule.unit !== 'month') bad('bad unit');
    return { mode: 'after-done', every, unit: rule.unit };
  }
  if (rule.mode !== 'schedule') bad('bad mode');
  const { unit } = rule;
  if (unit !== 'day' && unit !== 'week' && unit !== 'month' && unit !== 'year') bad('bad unit');
  const anchor = needDay(rule.anchor);
  const until = rule.until === undefined || rule.until === null ? undefined : needDay(rule.until);
  const tail = until === undefined ? { anchor } : { anchor, until };
  if (unit === 'week') {
    let weekdays: number[];
    if (rule.weekdays === undefined || rule.weekdays === null || rule.weekdays.length === 0) {
      weekdays = [weekdayOf(anchor)];
    } else {
      if (!Array.isArray(rule.weekdays)) bad('bad weekdays');
      for (const w of rule.weekdays) if (!Number.isInteger(w) || w < 0 || w > 6) bad('bad weekdays');
      weekdays = [...new Set(rule.weekdays)].sort((a, b) => a - b);
    }
    if (every === 1 && weekdays.length === 7) return { mode: 'schedule', every: 1, unit: 'day', ...tail };
    return { mode: 'schedule', every, unit, weekdays, ...tail };
  }
  if (unit === 'month') {
    let monthDay: number | 'last';
    if (rule.monthDay === undefined || rule.monthDay === null) monthDay = partsOf(anchor).d;
    else if (rule.monthDay === 'last') monthDay = 'last';
    else if (Number.isInteger(rule.monthDay) && rule.monthDay >= 1 && rule.monthDay <= 31) monthDay = rule.monthDay;
    else bad('bad month day');
    return { mode: 'schedule', every, unit, monthDay, ...tail };
  }
  return { mode: 'schedule', every, unit, ...tail };
}

function monthIndex(d: LocalDay): number {
  const p = partsOf(d);
  return p.y * 12 + (p.m - 1);
}

function monthCandidate(rule: ScheduleRule, index: number): LocalDay | null {
  const year = Math.floor(index / 12);
  if (year > MAX_YEAR) return null;
  return clampMonthDay(year, index - year * 12 + 1, rule.monthDay ?? partsOf(rule.anchor).d);
}

function yearCandidate(rule: ScheduleRule, year: number): LocalDay | null {
  if (year > MAX_YEAR) return null;
  const p = partsOf(rule.anchor);
  return clampMonthDay(year, p.m, p.d);
}

function safeAdd(d: LocalDay, n: number): LocalDay | null {
  const p = partsOf(d);
  // Stay inside four-digit years; anything further out is "never".
  if (p.y + Math.ceil(n / 365) > MAX_YEAR) return null;
  const out = addDays(d, n);
  return isLocalDay(out) ? out : null;
}

/** First grid day >= from (a normalised schedule rule), ignoring `until`. */
function gridFrom(rule: ScheduleRule, from: LocalDay): LocalDay | null {
  const start = from > rule.anchor ? from : rule.anchor;
  const { every } = rule;
  if (rule.unit === 'day') {
    const n = diffDays(start, rule.anchor);
    return safeAdd(rule.anchor, Math.ceil(n / every) * every);
  }
  if (rule.unit === 'week') {
    const weekdays = rule.weekdays ?? [weekdayOf(rule.anchor)];
    const n = diffDays(start, rule.anchor);
    let block = Math.floor(n / 7);
    let offset = n - block * 7;
    if (block % every !== 0) {
      block += every - (block % every);
      offset = 0;
    }
    for (let pass = 0; pass < 2; pass++) {
      for (let i = offset; i < 7; i++) {
        const d = safeAdd(rule.anchor, block * 7 + i);
        if (d === null) return null;
        if (weekdays.includes(weekdayOf(d))) return d;
      }
      block += every;
      offset = 0;
    }
    return null;
  }
  if (rule.unit === 'month') {
    const a = monthIndex(rule.anchor);
    let k = Math.max(0, Math.ceil((monthIndex(start) - a) / every));
    for (let tries = 0; tries < 3; tries++, k++) {
      const c = monthCandidate(rule, a + k * every);
      if (c === null) return null;
      if (c >= start) return c;
    }
    return null;
  }
  const ya = partsOf(rule.anchor).y;
  let k = Math.max(0, Math.ceil((partsOf(start).y - ya) / every));
  for (let tries = 0; tries < 3; tries++, k++) {
    const c = yearCandidate(rule, ya + k * every);
    if (c === null) return null;
    if (c >= start) return c;
  }
  return null;
}

/** Latest grid day <= day (a normalised schedule rule), ignoring `until`; null when `day` is before the grid. */
function gridUpTo(rule: ScheduleRule, day: LocalDay): LocalDay | null {
  if (day < rule.anchor) return null;
  const { every } = rule;
  if (rule.unit === 'day') {
    const n = diffDays(day, rule.anchor);
    return addDays(rule.anchor, Math.floor(n / every) * every);
  }
  if (rule.unit === 'week') {
    const weekdays = rule.weekdays ?? [weekdayOf(rule.anchor)];
    const n = diffDays(day, rule.anchor);
    let block = Math.floor(n / 7);
    let offset = n - block * 7;
    if (block % every !== 0) {
      block -= block % every;
      offset = 6;
    }
    for (let pass = 0; pass < 2 && block >= 0; pass++) {
      for (let i = offset; i >= 0; i--) {
        const d = addDays(rule.anchor, block * 7 + i);
        if (weekdays.includes(weekdayOf(d))) return d;
      }
      block -= every;
      offset = 6;
    }
    return null;
  }
  if (rule.unit === 'month') {
    const a = monthIndex(rule.anchor);
    let k = Math.floor((monthIndex(day) - a) / every);
    for (let tries = 0; tries < 3 && k >= 0; tries++, k--) {
      const c = monthCandidate(rule, a + k * every);
      if (c !== null && c <= day) return c >= rule.anchor ? c : null;
    }
    return null;
  }
  const ya = partsOf(rule.anchor).y;
  let k = Math.floor((partsOf(day).y - ya) / every);
  for (let tries = 0; tries < 3 && k >= 0; tries++, k--) {
    const c = yearCandidate(rule, ya + k * every);
    if (c !== null && c <= day) return c >= rule.anchor ? c : null;
  }
  return null;
}

function onOrAfter(rule: ScheduleRule, from: LocalDay): LocalDay | null {
  const d = gridFrom(rule, from);
  if (d === null) return null;
  return rule.until !== undefined && d > rule.until ? null : d;
}

function plusInterval(rule: AfterDoneRule, d: LocalDay): LocalDay {
  if (rule.unit === 'day') return addDays(d, rule.every);
  if (rule.unit === 'week') return addDays(d, 7 * rule.every);
  return addMonths(d, rule.every);
}

function later(a: LocalDay, b: LocalDay): LocalDay {
  return a > b ? a : b;
}

/** schedule → the first grid day on or after `from` (null past `until`); after-done → `from`. */
export function firstOccurrence(rule: RepeatRule, from: LocalDay): LocalDay | null {
  const r = normalizeRepeat(rule);
  needDay(from);
  return r.mode === 'schedule' ? onOrAfter(r, from) : from;
}

/**
 * schedule → the first grid day strictly after `after` (`lastDone` is ignored), null past `until`.
 * after-done → `lastDone` plus the interval, or `after` when it has never been done. That result may be on or
 * before `after`: it is the single overdue occurrence.
 */
export function nextOccurrence(rule: RepeatRule, after: LocalDay, lastDone?: LocalDay): LocalDay | null {
  const r = normalizeRepeat(rule);
  needDay(after);
  if (r.mode === 'schedule') {
    const from = safeAdd(after, 1);
    return from === null ? null : onOrAfter(r, from);
  }
  if (lastDone === undefined || lastDone === null) return after;
  return plusInterval(r, needDay(lastDone));
}

/** Ascending grid days in [from, to], at most `cap` (default 400). after-done rules have no future grid: []. */
export function occurrencesBetween(rule: RepeatRule, from: LocalDay, to: LocalDay, cap = 400): LocalDay[] {
  const r = normalizeRepeat(rule);
  needDay(from);
  needDay(to);
  if (!Number.isInteger(cap) || cap < 0) bad('bad cap');
  const out: LocalDay[] = [];
  if (r.mode !== 'schedule' || from > to) return out;
  let d = onOrAfter(r, from);
  while (d !== null && d <= to && out.length < cap) {
    out.push(d);
    const from2 = safeAdd(d, 1);
    d = from2 === null ? null : onOrAfter(r, from2);
  }
  return out;
}

/**
 * What a feature calls when someone ticks a repeating thing. `cycle` names the occurrence that was done (use it
 * in the completion document id); `next` is the new due day, or null when a schedule has run past its `until`.
 */
export function completeRepeat(rule: RepeatRule, due: LocalDay, doneDay: LocalDay): { cycle: string; next: LocalDay | null } {
  const r = normalizeRepeat(rule);
  needDay(due);
  needDay(doneDay);
  const cycle = cycleKey(r, due);
  if (r.mode === 'schedule') return { cycle, next: nextOccurrence(r, later(due, doneDay)) };
  return { cycle, next: plusInterval(r, doneDay) };
}

/** "Skip this one": the next due day with no completion written. */
export function skipRepeat(rule: RepeatRule, due: LocalDay, today: LocalDay): LocalDay | null {
  const r = normalizeRepeat(rule);
  needDay(due);
  needDay(today);
  if (r.mode === 'schedule') return nextOccurrence(r, later(due, today));
  return plusInterval(r, today);
}

/**
 * An id-safe name for one cycle, from the occurrence's due day (never "today"). Matches /^[sd]\d{8}$/, so
 * `<thingId>.<cycleKey>` is a legal document id and two phones completing the same cycle write the same document.
 */
export function cycleKey(rule: RepeatRule, day: LocalDay): string {
  const r = normalizeRepeat(rule);
  needDay(day);
  if (r.mode === 'after-done') return 'd' + day.replace(/-/g, '');
  const capped = r.until !== undefined && day > r.until ? r.until : day;
  const grid = gridUpTo(r, capped) ?? gridFrom(r, r.anchor) ?? day;
  return 's' + grid.replace(/-/g, '');
}

/** day 1, week 7, month 30, year 365, times `every`. For freshness and sorting only, never for dates. */
export function intervalDaysOf(rule: RepeatRule): number {
  const r = normalizeRepeat(rule);
  const per = r.unit === 'day' ? 1 : r.unit === 'week' ? 7 : r.unit === 'month' ? 30 : 365;
  return r.every * per;
}

/**
 * How far through its interval a routine is: 0 just done, 1 due, above 1 past due (not capped).
 * Never done counts as 1. `pausedDays` are days it was paused since `lastDone`.
 */
export function freshness(lastDone: LocalDay | null, intervalDays: number, today: LocalDay, pausedDays = 0): number {
  if (typeof intervalDays !== 'number' || !(intervalDays >= 1)) bad('bad interval');
  if (typeof pausedDays !== 'number' || !(pausedDays >= 0)) bad('bad pause');
  needDay(today);
  if (lastDone === null || lastDone === undefined) return 1;
  return Math.max(0, diffDays(today, needDay(lastDone)) - pausedDays) / intervalDays;
}

/** Deliberately not "late" or "overdue". */
export function freshnessBand(f: number): 'fresh' | 'fading' | 'ready' | 'calling' {
  if (typeof f !== 'number' || Number.isNaN(f)) bad('bad freshness');
  if (f < 0.6) return 'fresh';
  if (f < 1) return 'fading';
  if (f < 1.5) return 'ready';
  return 'calling';
}
