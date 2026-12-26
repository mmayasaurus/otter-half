// Local-day arithmetic on calendar fields (spec 4.0). Never divides local millisecond differences:
// everything goes through UTC midnights, so daylight-saving changes cannot affect a result.
import type { LocalDay } from './types';

const DAY_MS = 86_400_000;
const RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export interface Ymd { y: number; m: number; d: number }

export function isLeap(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return m === 2 ? (isLeap(y) ? 29 : 28) : [4, 6, 9, 11].includes(m) ? 30 : 31;
}

/** Calendar fields of a local day, or null when the string is not a real date. */
export function parse(day: LocalDay): Ymd | null {
  const hit = typeof day === 'string' ? RE.exec(day) : null;
  if (!hit) return null;
  const y = Number(hit[1]);
  const m = Number(hit[2]);
  const d = Number(hit[3]);
  if (m < 1 || m > 12 || d < 1 || d > daysInMonth(y, m)) return null;
  return { y, m, d };
}

export function isValidDay(day: unknown): day is LocalDay {
  return typeof day === 'string' && parse(day) !== null;
}

const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

export function format(y: number, m: number, d: number): LocalDay {
  return `${pad(y, 4)}-${pad(m)}-${pad(d)}`;
}

/** UTC midnight of a day. Not Date.UTC(y, …), which reads the years 0 to 99 as 1900 to 1999. */
const utc = ({ y, m, d }: Ymd): number => new Date(0).setUTCFullYear(y, m - 1, d);

/** Day number on a continuous scale (days since 1970-01-01). Invalid input → NaN. */
export function ordinal(day: LocalDay): number {
  const p = parse(day);
  return p ? Math.round(utc(p) / DAY_MS) : NaN;
}

export function fromOrdinal(n: number): LocalDay {
  const t = new Date(n * DAY_MS);
  return format(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}

export function addDays(day: LocalDay, n: number): LocalDay {
  return fromOrdinal(ordinal(day) + n);
}

/** Whole calendar days from `a` to `b` (positive when b is later). */
export function diff(a: LocalDay, b: LocalDay): number {
  return ordinal(b) - ordinal(a);
}

/** Same day-of-month `n` months later, clamped to the last day of the target month. */
export function addMonths(day: LocalDay, n: number): LocalDay {
  const p = parse(day);
  if (!p) return day;
  const total = p.y * 12 + (p.m - 1) + n;
  const y = Math.floor(total / 12);
  const m = (total % 12 + 12) % 12 + 1;
  return format(y, m, Math.min(p.d, daysInMonth(y, m)));
}

/** Same month and day `n` years later; 29 February lands on 28 February in non-leap years. */
export function addYears(day: LocalDay, n: number): LocalDay {
  const p = parse(day);
  if (!p) return day;
  return format(p.y + n, p.m, Math.min(p.d, daysInMonth(p.y + n, p.m)));
}

/** 0 Sunday … 6 Saturday. */
export function weekday(day: LocalDay): number {
  const p = parse(day);
  return p ? new Date(utc(p)).getUTCDay() : NaN;
}

/** The first day on or after `day` whose weekday is `wd`. */
export function nextWeekday(day: LocalDay, wd: number): LocalDay {
  return addDays(day, ((wd - weekday(day)) % 7 + 7) % 7);
}
