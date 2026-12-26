// Calendar arithmetic on day keys and ISO week keys. Pure: no clock, no time zone.
import type { LocalDay, Round, Weekday } from '../types';

const DAY_MS = 86_400_000;
const two = (n: number): string => String(n).padStart(2, '0');
const toMs = (d: LocalDay): number => {
  const [y, m, dd] = d.split('-').map(Number);
  return Date.UTC(y, m - 1, dd);
};
const toKey = (ms: number): LocalDay => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}-${two(d.getUTCMonth() + 1)}-${two(d.getUTCDate())}`;
};

export const addDays = (d: LocalDay, n: number): LocalDay => toKey(toMs(d) + n * DAY_MS);
/** Days from a to b (b − a). */
export const diffDays = (a: LocalDay, b: LocalDay): number => Math.round((toMs(b) - toMs(a)) / DAY_MS);
/** 0 = Sunday … 6 = Saturday */
export const weekdayOf = (d: LocalDay): Weekday => new Date(toMs(d)).getUTCDay() as Weekday;
/** Days after Monday: Monday 0 … Sunday 6. */
const afterMonday = (wd: number): number => (wd + 6) % 7;

/** The ISO week of a day: the week belongs to the year that holds its Thursday. */
export function weekOf(d: LocalDay): Round {
  const thursday = addDays(d, 3 - afterMonday(weekdayOf(d)));
  const year = thursday.slice(0, 4);
  return `${year}-W${two(1 + Math.floor(diffDays(`${year}-01-01`, thursday) / 7))}`;
}
export function mondayOf(round: Round): LocalDay {
  const jan4 = `${round.slice(0, 4)}-01-04`; // always in week 1
  return addDays(jan4, (Number(round.slice(6)) - 1) * 7 - afterMonday(weekdayOf(jan4)));
}
/** The date of weekday T inside that ISO week. */
export const dayInWeek = (round: Round, T: number): LocalDay => addDays(mondayOf(round), afterMonday(T));
export const nextRound = (round: Round, n = 1): Round => weekOf(addDays(mondayOf(round), 7 * n));

export const isRound = (s: string): boolean => /^\d{4}-W\d{2}$/.test(s) && weekOf(mondayOf(s)) === s;
export const isMonth = (s: string | null | undefined): s is string => typeof s === 'string' && /^\d{4}-(0[1-9]|1[0-2])$/.test(s);
export const isDay = (s: string | null | undefined): s is LocalDay => typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && toKey(toMs(s)) === s;

export const monthOf = (d: LocalDay): string => d.slice(0, 7);
export function addMonths(month: string, n: number): string {
  const total = Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7)) - 1 + n;
  return `${Math.floor(total / 12)}-${two((total % 12) + 1)}`;
}
export function monthsBetween(from: string, to: string): string[] {
  const out: string[] = [];
  for (let m = from; m <= to; m = addMonths(m, 1)) out.push(m);
  return out;
}
export const daysInMonth = (month: string): number => diffDays(`${month}-01`, `${addMonths(month, 1)}-01`);
