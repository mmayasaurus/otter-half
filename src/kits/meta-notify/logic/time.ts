// Local-time helpers for routing and day labels (spec 4, 4.6). Pure, Intl only: usable in the Worker.
import type { DayKey } from '../types';

interface Wall { y: number; m: number; d: number; h: number; min: number }

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23',
    };
    try {
      f = new Intl.DateTimeFormat('en-US', { ...options, timeZone: tz });
    } catch {
      f = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' }); // unknown zone name
    }
    formatters.set(tz, f);
  }
  return f;
}

/** The wall-clock reading in `tz` at instant `ms`. */
export function wallAt(ms: number, tz: string): Wall {
  const out: Wall = { y: 1970, m: 1, d: 1, h: 0, min: 0 };
  for (const part of formatter(tz).formatToParts(new Date(ms))) {
    if (part.type === 'year') out.y = Number(part.value);
    else if (part.type === 'month') out.m = Number(part.value);
    else if (part.type === 'day') out.d = Number(part.value);
    else if (part.type === 'hour') out.h = Number(part.value) % 24;
    else if (part.type === 'minute') out.min = Number(part.value);
  }
  return out;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

function isoDate(y: number, m: number, d: number): DayKey {
  const date = new Date(Date.UTC(y, m - 1, d));
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/**
 * The member-local date label of an instant, with a 04:00 rollover: 03:59 still belongs to the day before.
 * Must stay identical to meta-rhythm's `localDay` (shared vectors in __tests__/time.test.ts).
 */
export function dayKeyAt(ms: number, tz: string, rolloverHour = 4): DayKey {
  const w = wallAt(ms, tz);
  return isoDate(w.y, w.m, w.h < rolloverHour ? w.d - 1 : w.d);
}

/** Calendar days from a to b (b − a). */
export function dayDiff(a: DayKey, b: DayKey): number {
  const num = (k: DayKey): number => Date.UTC(Number(k.slice(0, 4)), Number(k.slice(5, 7)) - 1, Number(k.slice(8, 10)));
  return Math.round((num(b) - num(a)) / 86_400_000);
}

export function addDays(key: DayKey, n: number): DayKey {
  return isoDate(Number(key.slice(0, 4)), Number(key.slice(5, 7)), Number(key.slice(8, 10)) + n);
}

/** 'HH:MM' → minutes since midnight; null when malformed. */
export function parseClock(text: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(text);
  if (!m) return null;
  const h = Number(m[1]);
  const min = Number(m[2]);
  return h < 24 && min < 60 ? h * 60 + min : null;
}

/** Is local time inside [start, end)? Ranges may cross midnight; start === end means never. */
export function inQuietHours(nowMs: number, tz: string, start: string, end: string): boolean {
  const s = parseClock(start);
  const e = parseClock(end);
  if (s === null || e === null || s === e) return false;
  const w = wallAt(nowMs, tz);
  const cur = w.h * 60 + w.min;
  return s < e ? cur >= s && cur < e : cur >= s || cur < e;
}

/** The next instant (strictly after now) at which the local clock in `tz` reads `clock` ('HH:MM'). */
export function nextTimeOfDay(nowMs: number, tz: string, clock: string): number {
  const target = parseClock(clock) ?? 0;
  const w = wallAt(nowMs, tz);
  const cur = w.h * 60 + w.min;
  let delta = (target - cur + 1440) % 1440;
  if (delta === 0) delta = 1440;
  const minuteStart = nowMs - (nowMs % 60_000);
  let at = minuteStart + delta * 60_000;
  // One correction pass for a daylight-saving shift between now and then.
  const got = wallAt(at, tz);
  let off = target - (got.h * 60 + got.min);
  if (off > 720) off -= 1440;
  if (off < -720) off += 1440;
  if (off !== 0) at += off * 60_000;
  if (at <= nowMs) at += 86_400_000;
  return at;
}

/** A clock reading such as '4:10 pm' for an instant in `tz` (labels only; never a countdown). */
export function clockLabel(ms: number, tz: string): string {
  const w = wallAt(ms, tz);
  const h12 = w.h % 12 === 0 ? 12 : w.h % 12;
  return `${h12}:${pad(w.min)} ${w.h < 12 ? 'am' : 'pm'}`;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export function weekdayName(key: DayKey): string {
  return WEEKDAYS[new Date(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10)))).getUTCDay()];
}

/** A soft date label relative to `today`: "Today", "Yesterday", a weekday within the week, else "12 March". */
export function softDayLabel(key: DayKey, today: DayKey): string {
  const back = dayDiff(key, today);
  if (back === 0) return 'Today';
  if (back === 1) return 'Yesterday';
  if (back > 1 && back < 7) return weekdayName(key);
  const month = MONTHS[Number(key.slice(5, 7)) - 1];
  const dayOfMonth = Number(key.slice(8, 10));
  return key.slice(0, 4) === today.slice(0, 4) ? `${dayOfMonth} ${month}` : `${dayOfMonth} ${month} ${key.slice(0, 4)}`;
}
