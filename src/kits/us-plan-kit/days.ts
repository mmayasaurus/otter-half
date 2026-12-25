// Local-day arithmetic. Pure: no clock, no SDK. All maths runs on UTC midnights so daylight saving can never
// shift a day; `localInstant` is the single function in the kit that touches the device time zone.
import type { ClockTime, LocalDay } from './types';

const DAY_MS = 86_400_000;
const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})$/;

function pad(n: number, width: number): string {
  return String(n).padStart(width, '0');
}

function fromUtc(ms: number): LocalDay {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1, 2)}-${pad(d.getUTCDate(), 2)}`;
}

/** Internal: y, m (1–12), d of a valid day. Throws RangeError('bad day') otherwise. */
export function partsOf(d: LocalDay): { y: number; m: number; d: number } {
  if (!isLocalDay(d)) throw new RangeError('bad day');
  return { y: Number(d.slice(0, 4)), m: Number(d.slice(5, 7)), d: Number(d.slice(8, 10)) };
}

function utcOf(d: LocalDay): number {
  const p = partsOf(d);
  return utcFromParts(p.y, p.m, p.d);
}

function utcFromParts(y: number, m: number, d: number): number {
  // Date.UTC maps years 0–99 to 1900–1999; setUTCFullYear does not.
  const date = new Date(Date.UTC(2000, m - 1, d));
  date.setUTCFullYear(y);
  return date.getTime();
}

/** Internal: build a day string from numeric parts without validating the calendar. */
export function dayFromParts(y: number, m: number, d: number): LocalDay {
  return `${pad(y, 4)}-${pad(m, 2)}-${pad(d, 2)}`;
}

/** Strict 'YYYY-MM-DD' shape and a real calendar date (rejects 2027-02-30). */
export function isLocalDay(s: unknown): s is LocalDay {
  if (typeof s !== 'string') return false;
  const m = DAY_RE.exec(s);
  if (!m) return false;
  const y = Number(m[1]);
  const mo = Number(m[2]);
  const d = Number(m[3]);
  if (mo < 1 || mo > 12 || d < 1) return false;
  return d <= daysInMonthRaw(y, mo);
}

function daysInMonthRaw(year: number, month: number): number {
  if (month === 2) return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 29 : 28;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

/** `n` may be negative. */
export function addDays(d: LocalDay, n: number): LocalDay {
  if (!Number.isInteger(n)) throw new RangeError('bad count');
  return fromUtc(utcOf(d) + n * DAY_MS);
}

/** a minus b: positive when a is later. */
export function diffDays(a: LocalDay, b: LocalDay): number {
  return Math.round((utcOf(a) - utcOf(b)) / DAY_MS);
}

/** 0 = Sunday. */
export function weekdayOf(d: LocalDay): 0 | 1 | 2 | 3 | 4 | 5 | 6 {
  return new Date(utcOf(d)).getUTCDay() as 0 | 1 | 2 | 3 | 4 | 5 | 6;
}

/** The Monday (1) or Sunday (0) on or before `d`. */
export function startOfWeek(d: LocalDay, weekStartsOn: 0 | 1): LocalDay {
  if (weekStartsOn !== 0 && weekStartsOn !== 1) throw new RangeError('bad week start');
  const back = (weekdayOf(d) - weekStartsOn + 7) % 7;
  return addDays(d, -back);
}

/** `month` is 1–12. */
export function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(year) || year < 0 || year > 9999) throw new RangeError('bad year');
  if (!Number.isInteger(month) || month < 1 || month > 12) throw new RangeError('bad month');
  return daysInMonthRaw(year, month);
}

/** The given day of that month, clamped to the month's length: (2027, 2, 31) → '2027-02-28'. */
export function clampMonthDay(year: number, month: number, day: number | 'last'): LocalDay {
  const len = daysInMonth(year, month);
  if (day === 'last') return dayFromParts(year, month, len);
  if (!Number.isInteger(day) || day < 1 || day > 31) throw new RangeError('bad day of month');
  return dayFromParts(year, month, Math.min(day, len));
}

/** Keeps the day of month, clamped: addMonths('2027-01-31', 1) → '2027-02-28'. */
export function addMonths(d: LocalDay, n: number): LocalDay {
  if (!Number.isInteger(n)) throw new RangeError('bad count');
  const p = partsOf(d);
  const index = p.y * 12 + (p.m - 1) + n;
  const year = Math.floor(index / 12);
  const month = index - year * 12 + 1;
  return clampMonthDay(year, month, p.d);
}

/** Epoch ms of that wall-clock moment on this device (the only zone-dependent function in the kit). */
export function localInstant(d: LocalDay, t: ClockTime): number {
  const p = partsOf(d);
  const m = typeof t === 'string' ? TIME_RE.exec(t) : null;
  if (!m) throw new RangeError('bad time');
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh > 23 || mm > 59) throw new RangeError('bad time');
  const date = new Date(p.y, p.m - 1, p.d, hh, mm);
  if (p.y < 100) date.setFullYear(p.y); // the Date constructor maps years 0–99 to 1900–1999
  return date.getTime();
}

/** Internal: today on a Saturday or Sunday, else the coming Saturday. */
export function weekendOf(today: LocalDay): LocalDay {
  const wd = weekdayOf(today);
  return wd === 0 || wd === 6 ? today : addDays(today, 6 - wd);
}

/** Internal: the first day of next week. */
export function nextWeekOf(today: LocalDay, weekStartsOn: 0 | 1): LocalDay {
  return addDays(startOfWeek(today, weekStartsOn), 7);
}
