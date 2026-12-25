// Arithmetic on local days ('YYYY-MM-DD'). Calendar fields only, through Date.UTC, so no clock change ever
// makes a day 23 or 25 hours long. No clock is read here: "today" is always passed in.
import type { LocalDay } from '@/kits/us-common-kit';

const DAY_MS = 86_400_000;

function parts(day: LocalDay): [year: number, month: number, date: number] {
  const [y, m, d] = day.split('-').map(Number);
  return [y, m, d];
}

function toDay(ordinal: number): LocalDay {
  return new Date(ordinal * DAY_MS).toISOString().slice(0, 10);
}

/** Whole days since 1 January 1970. */
export function ord(day: LocalDay): number {
  const [y, m, d] = parts(day);
  return Date.UTC(y, m - 1, d) / DAY_MS;
}

export function addDays(day: LocalDay, n: number): LocalDay {
  return toDay(ord(day) + n);
}

/** Days from `a` to `b`; negative when `b` is earlier. */
export function diff(a: LocalDay, b: LocalDay): number {
  return ord(b) - ord(a);
}

/** The same date `n` months on, clamped to the last day of a shorter month. */
export function addMonths(day: LocalDay, n: number): LocalDay {
  const [y, m, d] = parts(day);
  const lastOfMonth = new Date(Date.UTC(y, m + n, 0)).getUTCDate();
  return toDay(Date.UTC(y, m - 1 + n, Math.min(d, lastOfMonth)) / DAY_MS);
}

/** 29 February becomes 28 February in ordinary years. */
export function addYears(day: LocalDay, n: number): LocalDay {
  return addMonths(day, n * 12);
}

/** 0 Sunday … 6 Saturday. */
export function weekday(day: LocalDay): number {
  return (((ord(day) + 4) % 7) + 7) % 7;
}

/** A well-formed day that exists in the calendar (no 31 June). */
export function isRealDay(day: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const [y, m, d] = parts(day);
  return y >= 1000 && m >= 1 && m <= 12 && d >= 1 && toDay(ord(day)) === day;
}
