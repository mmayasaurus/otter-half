// Calendar arithmetic on 'YYYY-MM-DD' days. Pure: today is always passed in.
import type { LocalDay } from '../types';

const toUtc = (d: LocalDay): number => Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10)));

/** Whole days from a to b; negative when b is earlier. */
export const daysBetween = (a: LocalDay, b: LocalDay): number => Math.round((toUtc(b) - toUtc(a)) / 86_400_000);

export const addDays = (d: LocalDay, n: number): LocalDay => new Date(toUtc(d) + n * 86_400_000).toISOString().slice(0, 10);

export const isDay = (d: unknown): d is LocalDay =>
  typeof d === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && addDays(d, 0) === d;

/** The next Saturday or Sunday that is not already offered as Tonight or Tomorrow. */
export function comingWeekendDay(today: LocalDay): LocalDay {
  for (let n = 2; n < 8; n++) {
    const d = addDays(today, n);
    const weekday = new Date(toUtc(d)).getUTCDay();
    if (weekday === 6 || weekday === 0) return d;
  }
  return addDays(today, 7);
}

/** "12 · 06 · 26", as inked on a stamp. */
export const inkedDay = (d: LocalDay): string => `${d.slice(8, 10)} · ${d.slice(5, 7)} · ${d.slice(2, 4)}`;
