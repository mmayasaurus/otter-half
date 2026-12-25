// Day arithmetic the platform day helper does not offer. Pure: only Date.UTC, never the local clock.
// A Raft day is a calendar label 'YYYY-MM-DD'.

const DAY_KEY = /^(\d{4})-(\d{2})-(\d{2})$/;
const MS_PER_DAY = 86_400_000;

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

/** True for a real calendar date written 'YYYY-MM-DD' ('2026-02-30' is not one). */
export function isDayKey(s: unknown): s is string {
  if (typeof s !== 'string') return false;
  const m = DAY_KEY.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  const date = new Date(Date.UTC(y, mo - 1, d));
  return date.getUTCFullYear() === y && date.getUTCMonth() === mo - 1 && date.getUTCDate() === d;
}

/** Whole days since 1970-01-01 for a day key. */
export function dayNumber(key: string): number {
  const m = DAY_KEY.exec(key);
  if (!m) return Number.NaN;
  return Math.round(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])) / MS_PER_DAY);
}

/** The day key for a day number (inverse of `dayNumber`). */
export function keyOfDayNumber(n: number): string {
  const date = new Date(n * MS_PER_DAY);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1, 2)}-${pad(date.getUTCDate(), 2)}`;
}

/** The label before `key`. */
export function prevDay(key: string): string {
  return keyOfDayNumber(dayNumber(key) - 1);
}

/** `a - b` in whole days: 0 the same label, 1 when `a` is the day after `b`. */
export function diffDays(a: string, b: string): number {
  return dayNumber(a) - dayNumber(b);
}

/** 'YYYY-MM' of a day key. */
export function monthOf(key: string): string {
  return key.slice(0, 7);
}

/** Calendar parts, for building a local Date to hand to a formatter (never for arithmetic). */
export function dayParts(key: string): { year: number; month: number; day: number } {
  const m = DAY_KEY.exec(key);
  if (!m) return { year: 1970, month: 1, day: 1 };
  return { year: Number(m[1]), month: Number(m[2]), day: Number(m[3]) };
}
