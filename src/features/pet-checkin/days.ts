// Calendar-day arithmetic on 'YYYY-MM-DD' keys. Pure (no clock, no time zone): callers pass day keys in.
import type { LocalDay } from './types';

const DAY_MS = 86_400_000;
const pad = (n: number, w = 2): string => String(n).padStart(w, '0');

export function dayNumber(key: LocalDay): number {
  return Math.round(Date.UTC(Number(key.slice(0, 4)), Number(key.slice(5, 7)) - 1, Number(key.slice(8, 10))) / DAY_MS);
}
export function fromDayNumber(n: number): LocalDay {
  const d = new Date(n * DAY_MS);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
/** Days from a to b (b − a). */
export const daysBetween = (a: LocalDay, b: LocalDay): number => dayNumber(b) - dayNumber(a);
export const addDays = (key: LocalDay, n: number): LocalDay => fromDayNumber(dayNumber(key) + n);
/** 0 = Sunday … 6 = Saturday. */
export const weekdayOf = (key: LocalDay): number => (((dayNumber(key) + 4) % 7) + 7) % 7;

export const monthOf = (key: LocalDay): string => key.slice(0, 7);
export function addMonths(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + n;
  return `${pad(Math.floor(total / 12), 4)}-${pad((total % 12) + 1)}`;
}
export function daysInMonth(month: string): number {
  return new Date(Date.UTC(Number(month.slice(0, 4)), Number(month.slice(5, 7)), 0)).getUTCDate();
}
/** Every month from `from` to `to`, inclusive, oldest first. */
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to && out.length < 600; m = addMonths(m, 1)) out.push(m);
  return out;
}
/** ISO week key 'YYYY-Www' of a day (weeks start on Monday). Mirrors the platform's day.weekKey. */
export function weekKeyOf(key: LocalDay): string {
  const n = dayNumber(key);
  const monday0 = (((n + 3) % 7) + 7) % 7;
  const thursday = n - monday0 + 3;
  const isoYear = Number(fromDayNumber(thursday).slice(0, 4));
  const week = Math.floor((thursday - dayNumber(`${pad(isoYear, 4)}-01-01`)) / 7) + 1;
  return `${pad(isoYear, 4)}-W${pad(week)}`;
}
/** The seven day keys (Monday first) of the ISO week that contains `key`. */
export function weekDays(key: LocalDay): LocalDay[] {
  const n = dayNumber(key);
  const monday = n - ((((n + 3) % 7) + 7) % 7);
  return Array.from({ length: 7 }, (_, i) => fromDayNumber(monday + i));
}
