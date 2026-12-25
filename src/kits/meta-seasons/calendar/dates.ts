// Pure calendar arithmetic on DayKey labels ('YYYY-MM-DD'). No clock and no time zone in here (4.1).
import type { DayKey } from '../types';

const pad = (n: number): string => String(n).padStart(2, '0');

export interface Ymd { y: number; m: number; d: number }

export function ymd(day: DayKey): Ymd {
  const [y, m, d] = day.split('-').map(Number);
  return { y, m, d };
}
export function toDayKey(y: number, m: number, d: number): DayKey {
  return `${String(y).padStart(4, '0')}-${pad(m)}-${pad(d)}`;
}
/** Days since the epoch for a calendar date (via Date.UTC, never an instant in a zone). */
export function dayNumber(day: DayKey): number {
  const { y, m, d } = ymd(day);
  return Math.round(Date.UTC(y, m - 1, d) / 86_400_000);
}
export function fromDayNumber(n: number): DayKey {
  const t = new Date(n * 86_400_000);
  return toDayKey(t.getUTCFullYear(), t.getUTCMonth() + 1, t.getUTCDate());
}
export function addDays(day: DayKey, n: number): DayKey {
  return fromDayNumber(dayNumber(day) + n);
}
/** a - b in whole days. */
export function diffDays(a: DayKey, b: DayKey): number {
  return dayNumber(a) - dayNumber(b);
}
/** 0 = Sunday ... 6 = Saturday, from the calendar date. */
export function weekday(day: DayKey): number {
  return ((dayNumber(day) % 7) + 11) % 7; // 1970-01-01 was a Thursday (4)
}
export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}
/** m is 1-12. */
export function daysInMonth(y: number, m: number): number {
  if (m === 2) return isLeapYear(y) ? 29 : 28;
  return m === 4 || m === 6 || m === 9 || m === 11 ? 30 : 31;
}
/** The UTC calendar date of an instant, as a label. */
export function utcDayOf(ms: number): DayKey {
  return fromDayNumber(Math.floor(ms / 86_400_000));
}
export function isDayKey(v: unknown): v is DayKey {
  if (typeof v !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(v)) return false;
  const { y, m, d } = ymd(v);
  return m >= 1 && m <= 12 && d >= 1 && d <= daysInMonth(y, m);
}
/** 'YYYY-MM' of a day. */
export function monthKey(day: DayKey): string {
  return day.slice(0, 7);
}
/** Shift a 'YYYY-MM' by n months. */
export function addMonths(month: string, n: number): string {
  const [y, m] = month.split('-').map(Number);
  const idx = y * 12 + (m - 1) + n;
  return `${String(Math.floor(idx / 12)).padStart(4, '0')}-${pad((((idx % 12) + 12) % 12) + 1)}`;
}

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November',
  'December',
] as const;

export function monthName(m: number): string {
  return MONTHS[(((m - 1) % 12) + 12) % 12];
}
export function weekdayName(day: DayKey): string {
  return WEEKDAYS[weekday(day)];
}
/** "Saturday 14 June" — every date in the Almanac is written out in words (9). */
export function longDate(day: DayKey, withYear = false): string {
  const { y, m, d } = ymd(day);
  return `${weekdayName(day)} ${d} ${monthName(m)}${withYear ? ` ${y}` : ''}`;
}
/** "Fri 8 to Sun 10 January", or "Fri 31 January to Sun 2 February" across a month end. */
export function rangeLabel(start: DayKey, end: DayKey): string {
  if (start === end) return longDate(start);
  const a = ymd(start);
  const b = ymd(end);
  const short = (day: DayKey): string => weekdayName(day).slice(0, 3);
  if (a.m === b.m && a.y === b.y) return `${short(start)} ${a.d} to ${short(end)} ${b.d} ${monthName(b.m)}`;
  return `${short(start)} ${a.d} ${monthName(a.m)} to ${short(end)} ${b.d} ${monthName(b.m)}`;
}
