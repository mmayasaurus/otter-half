// Month shards and the "chat day". Everything here is UTC so both phones always agree.
import type { MonthKey } from '../model';

const pad = (n: number): string => (n < 10 ? `0${n}` : String(n));

/** UTC month of a timestamp: 'YYYY-MM'. */
export function monthKey(at: number): MonthKey {
  const d = new Date(at);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}`;
}

export function isMonthKey(s: unknown): s is MonthKey {
  return typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
}

function parts(m: MonthKey): [number, number] {
  return [Number(m.slice(0, 4)), Number(m.slice(5, 7))];
}

export function addMonths(m: MonthKey, n: number): MonthKey {
  const [y, mo] = parts(m);
  const index = y * 12 + (mo - 1) + n;
  return `${Math.floor(index / 12)}-${pad((((index % 12) + 12) % 12) + 1)}`;
}
export const prevMonth = (m: MonthKey): MonthKey => addMonths(m, -1);
export const nextMonth = (m: MonthKey): MonthKey => addMonths(m, 1);

/** Every month from `from` to `to` inclusive, oldest first. Empty when `from` is after `to`. */
export function monthsBetween(from: MonthKey, to: MonthKey): MonthKey[] {
  const out: MonthKey[] = [];
  for (let m = from; m <= to && out.length < 1200; m = nextMonth(m)) out.push(m);
  return out;
}

const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
];
/** 'December 2026' */
export function monthLabel(m: MonthKey): string {
  const [y, mo] = parts(m);
  return `${MONTH_NAMES[mo - 1] ?? ''} ${y}`;
}

/** The UTC date of a timestamp, 'YYYY-MM-DD'. Never shown to anyone; chosen so both phones agree. */
export function chatDay(at: number): string {
  const d = new Date(at);
  return `${d.getUTCFullYear()}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}
