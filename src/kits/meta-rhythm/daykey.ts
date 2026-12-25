// Pure day-label maths. A DayKey is a member's wall-clock date with a 04:00 rollover (overview D4).
import { RHYTHM } from './config';
import type { DayKey } from './types';

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat | null>();

function formatterFor(timeZone: string): Intl.DateTimeFormat | null {
  if (formatters.has(timeZone)) return formatters.get(timeZone) ?? null;
  let f: Intl.DateTimeFormat | null = null;
  try {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit',
      minute: '2-digit', second: '2-digit',
    });
  } catch {
    f = null; // not an IANA zone this engine knows
  }
  formatters.set(timeZone, f);
  return f;
}

/** True when `timeZone` is a zone name this engine can format with. */
export function isValidZone(timeZone: unknown): timeZone is string {
  return typeof timeZone === 'string' && timeZone.length > 0 && formatterFor(timeZone) !== null;
}

/** The device's IANA zone, or 'UTC' when the engine cannot tell. */
export function deviceZone(): string {
  try {
    const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
    return isValidZone(zone) ? zone : 'UTC';
  } catch {
    return 'UTC';
  }
}

interface Wall { y: number; m: number; d: number; h: number; min: number; s: number }

/** The wall-clock reading in `timeZone` at instant `ms`. An invalid zone reads as UTC. */
export function wallAt(ms: number, timeZone: string): Wall {
  const f = formatterFor(timeZone) ?? formatterFor('UTC');
  const out: Wall = { y: 1970, m: 1, d: 1, h: 0, min: 0, s: 0 };
  if (!f) return out;
  for (const part of f.formatToParts(new Date(ms))) {
    if (part.type === 'year') out.y = Number(part.value);
    else if (part.type === 'month') out.m = Number(part.value);
    else if (part.type === 'day') out.d = Number(part.value);
    else if (part.type === 'hour') out.h = Number(part.value) % 24;
    else if (part.type === 'minute') out.min = Number(part.value);
    else if (part.type === 'second') out.s = Number(part.value);
  }
  return out;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

function dayNumber(day: DayKey): number {
  return Math.round(Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10))) / DAY_MS);
}
function fromDayNumber(n: number): DayKey {
  const d = new Date(n * DAY_MS);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** True for a well-formed label naming a real calendar date. */
export function isDayKey(value: unknown): value is DayKey {
  return typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value) && fromDayNumber(dayNumber(value)) === value;
}

/** Pure. Wall-clock date in `timeZone` at `ms`; if the wall-clock hour is < 4, the previous date. */
export function dayKeyAt(ms: number, timeZone: string): DayKey {
  const w = wallAt(ms, timeZone);
  const n = Math.round(Date.UTC(w.y, w.m - 1, w.d) / DAY_MS);
  return fromDayNumber(w.h < RHYTHM.rolloverHour ? n - 1 : n);
}

/** Label arithmetic, no zones involved. */
export function addDays(day: DayKey, n: number): DayKey {
  return fromDayNumber(dayNumber(day) + n);
}

/** a - b in whole days. */
export function diffDays(a: DayKey, b: DayKey): number {
  return dayNumber(a) - dayNumber(b);
}

/** 0 = Monday ... 6 = Sunday. */
export function weekdayOf(day: DayKey): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  return ((((dayNumber(day) + 3) % 7) + 7) % 7) as 0 | 1 | 2 | 3 | 4 | 5 | 6; // 1970-01-01 was a Thursday
}

/** Every label from `from` to `to`, inclusive; empty when `to` is earlier. */
export function dayRange(from: DayKey, to: DayKey): DayKey[] {
  const out: DayKey[] = [];
  for (let n = dayNumber(from), end = dayNumber(to); n <= end; n++) out.push(fromDayNumber(n));
  return out;
}

/** The instant at which label `day` begins in `timeZone`: 04:00 wall-clock on that date. */
export function dayStartMs(day: DayKey, timeZone: string): number {
  const target = Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), RHYTHM.rolloverHour);
  let guess = target;
  // Two passes settle the zone offset, including on daylight-saving days (04:00 always exists and is unique).
  for (let i = 0; i < 3; i++) {
    const w = wallAt(guess, timeZone);
    const shown = Date.UTC(w.y, w.m - 1, w.d, w.h, w.min, w.s);
    const offset = shown - Math.floor(guess / 1000) * 1000;
    const next = target - offset;
    if (next === guess) break;
    guess = next;
  }
  return guess;
}

/** The instant of the next rollover after `ms` in `timeZone`. */
export function nextRolloverMs(ms: number, timeZone: string): number {
  return dayStartMs(addDays(dayKeyAt(ms, timeZone), 1), timeZone);
}

/** A Date at noon UTC of the label: safe to hand to date formatters in any zone without slipping a day. */
export function dayToDate(day: DayKey): Date {
  return new Date(dayNumber(day) * DAY_MS + 12 * 3_600_000);
}
