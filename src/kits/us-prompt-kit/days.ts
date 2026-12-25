// LocalDay math from the 'YYYY-MM-DD' string alone: no Date objects, no time zones (spec section 4.6).
import type { LocalDay } from './types';

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function isLocalDay(value: unknown): value is LocalDay {
  if (typeof value !== 'string') return false;
  const m = DAY_RE.exec(value);
  if (!m) return false;
  const mo = Number(m[2]);
  const d = Number(m[3]);
  return mo >= 1 && mo <= 12 && d >= 1 && d <= daysInMonth(Number(m[1]), mo);
}

export function isLeapYear(y: number): boolean {
  return (y % 4 === 0 && y % 100 !== 0) || y % 400 === 0;
}

export function daysInMonth(y: number, m: number): number {
  return [31, isLeapYear(y) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31][m - 1] ?? 30;
}

function parts(day: LocalDay): [number, number, number] {
  const m = DAY_RE.exec(day);
  if (!m) throw new Error(`not a local day: ${String(day)}`);
  return [Number(m[1]), Number(m[2]), Number(m[3])];
}

/** Days since 1970-01-01 (which is 0) in the proleptic Gregorian calendar. */
export function dayNumber(day: LocalDay): number {
  const [y0, m, d] = parts(day);
  const y = m <= 2 ? y0 - 1 : y0;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const doy = Math.floor((153 * (m + (m > 2 ? -3 : 9)) + 2) / 5) + d - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

export function dayFromNumber(n: number): LocalDay {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor((doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365);
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const d = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const m = mp < 10 ? mp + 3 : mp - 9;
  const y = yoe + era * 400 + (m <= 2 ? 1 : 0);
  return `${String(y).padStart(4, '0')}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

export function addDays(day: LocalDay, n: number): LocalDay {
  return dayFromNumber(dayNumber(day) + n);
}

/** Whole days from `from` to `to` (positive when `to` is later). */
export function diffDays(from: LocalDay, to: LocalDay): number {
  return dayNumber(to) - dayNumber(from);
}

/** Monday = 0 … Sunday = 6. */
export function weekday(day: LocalDay): number {
  return (((dayNumber(day) + 3) % 7) + 7) % 7;       // 1970-01-01 was a Thursday (3)
}

/** ISO-8601 week key, e.g. '2026-W53'. The week belongs to the year of its Thursday. */
export function isoWeekKey(day: LocalDay): string {
  const n = dayNumber(day);
  const thursday = n - weekday(day) + 3;
  const year = Number(dayFromNumber(thursday).slice(0, 4));
  const jan1 = dayNumber(`${String(year).padStart(4, '0')}-01-01`);
  const week = Math.floor((thursday - jan1) / 7) + 1;
  return `${String(year).padStart(4, '0')}-W${String(week).padStart(2, '0')}`;
}

/** 'YYYY-MM' — picks the monthly deal shard. */
export function monthOf(day: LocalDay): string {
  return day.slice(0, 7);
}

const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October',
  'November', 'December'];

/** '14 March' (with the year when it differs from `today`'s). */
export function sayDay(day: LocalDay, today?: LocalDay): string {
  const [y, m, d] = parts(day);
  const base = `${d} ${MONTHS[m - 1]}`;
  return today && today.slice(0, 4) !== day.slice(0, 4) ? `${base} ${y}` : base;
}
