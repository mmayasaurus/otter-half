// Pure calendar helpers on 'YYYY-MM-DD' day keys. No clock, no zone except where one is passed in.
import type { LocalDay } from '../types';

const DAY_MS = 86_400_000;
const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

/** Whole days since 1970-01-01. */
export function dayNum(key: LocalDay): number {
  return Math.round(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / DAY_MS);
}
export function fromDayNum(n: number): LocalDay {
  const d = new Date(n * DAY_MS);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
export function isLocalDay(v: unknown): v is LocalDay {
  return typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && fromDayNum(dayNum(v)) === v;
}
export const addDays = (key: LocalDay, n: number): LocalDay => fromDayNum(dayNum(key) + n);
/** Calendar days from a to b (b − a). */
export const diffDays = (a: LocalDay, b: LocalDay): number => dayNum(b) - dayNum(a);
/** 0 = Sunday .. 6 = Saturday (1970-01-01 was a Thursday). */
export const weekdayOf = (key: LocalDay): number => (((dayNum(key) + 4) % 7) + 7) % 7;
/** The Monday of the Monday–Sunday week holding `key`. */
export const mondayOf = (key: LocalDay): LocalDay => addDays(key, -((weekdayOf(key) + 6) % 7));
export const sundayOf = (key: LocalDay): LocalDay => addDays(mondayOf(key), 6);
/** ISO-8601 week key 'YYYY-Www' (Monday start) — the same key `day.weekKey` of the platform produces. */
export function weekOf(key: LocalDay): string {
  const thursday = dayNum(mondayOf(key)) + 3;
  const isoYear = Number(fromDayNum(thursday).slice(0, 4));
  const week = Math.floor((thursday - dayNum(`${pad(isoYear, 4)}-01-01`)) / 7) + 1;
  return `${pad(isoYear, 4)}-W${pad(week)}`;
}
/** The Monday that starts an ISO week key. */
export function weekStart(week: string): LocalDay {
  const year = Number(week.slice(0, 4));
  const n = Number(week.slice(6));
  return addDays(mondayOf(`${pad(year, 4)}-01-04`), (n - 1) * 7);
}
export const prevWeek = (week: string): string => weekOf(addDays(weekStart(week), -7));
/** The seven day keys of an ISO week, Monday first. */
export function daysOfWeek(week: string): LocalDay[] {
  const start = weekStart(week);
  return Array.from({ length: 7 }, (_, i) => addDays(start, i));
}
export const monthOf = (key: LocalDay): string => key.slice(0, 7);
export function addMonths(month: string, n: number): string {
  const index = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + n;
  return `${pad(Math.floor(index / 12), 4)}-${pad((((index % 12) + 12) % 12) + 1)}`;
}
/** Every 'YYYY-MM' from the month of `from` to the month of `to`, ascending. */
export function monthsBetween(from: LocalDay, to: LocalDay): string[] {
  const out: string[] = [];
  for (let m = monthOf(from); m <= monthOf(to) && out.length < 240; m = addMonths(m, 1)) out.push(m);
  return out;
}

const formatters = new Map<string, Intl.DateTimeFormat>();
function fmt(zone: string | undefined): Intl.DateTimeFormat {
  const key = zone ?? '';
  let f = formatters.get(key);
  if (!f) {
    const o: Intl.DateTimeFormatOptions = { year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
    try { f = new Intl.DateTimeFormat('en-US', zone ? { ...o, timeZone: zone } : o); }
    catch { f = new Intl.DateTimeFormat('en-US', { ...o, timeZone: 'UTC' }); }
    formatters.set(key, f);
  }
  return f;
}
/** Wall-clock reading of an instant in a zone (default: the device zone). */
export function wallClock(ts: number, zone?: string): { day: LocalDay; hour: number; minute: number } {
  let y = 1970, m = 1, d = 1, h = 0, min = 0;
  for (const p of fmt(zone).formatToParts(new Date(ts))) {
    if (p.type === 'year') y = Number(p.value);
    else if (p.type === 'month') m = Number(p.value);
    else if (p.type === 'day') d = Number(p.value);
    else if (p.type === 'hour') h = Number(p.value) % 24;
    else if (p.type === 'minute') min = Number(p.value);
  }
  return { day: `${pad(y, 4)}-${pad(m)}-${pad(d)}`, hour: h, minute: min };
}
/** The local calendar day of an instant in a zone (default: the device zone). */
export const localDayOf = (ts: number, zone?: string): LocalDay => wallClock(ts, zone).day;

/** Which part of the day an hour belongs to: morning 05–11, afternoon 12–16, evening 17–04. */
export function partOfDay(hour: number): 'morning' | 'afternoon' | 'evening' {
  return hour >= 5 && hour < 12 ? 'morning' : hour >= 12 && hour < 17 ? 'afternoon' : 'evening';
}
/** Scene light from the local hour: dawn 5–7, day 8–16, dusk 17–19, night 20–4. */
export function timeOfDayAt(hour: number): 'dawn' | 'day' | 'dusk' | 'night' {
  return hour >= 5 && hour <= 7 ? 'dawn' : hour >= 8 && hour <= 16 ? 'day' : hour >= 17 && hour <= 19 ? 'dusk' : 'night';
}
