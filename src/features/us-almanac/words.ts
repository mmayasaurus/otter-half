// Small text helpers shared by the page: figures, plurals and dates. Pure; "today" is passed in.
import { formatDate } from '@/core/ui';
import type { LocalDay } from '@/kits/us-common-kit';
import { ord, weekday } from './days';

const figures = new Intl.NumberFormat();

/** 1234 → '1,234', grouped the way this phone groups. */
export const figure = (n: number): string => figures.format(n);

export const plural = (n: number, one: string, many = `${one}s`): string => (n === 1 ? one : many);

/** The local noon of a day, for formatters that take a timestamp. */
export function noonOf(day: LocalDay): number {
  const [y, m, d] = day.split('-').map(Number);
  return new Date(y, m - 1, d, 12).getTime();
}

function names(style: 'long' | 'short'): string[] {
  const format = new Intl.DateTimeFormat(undefined, { weekday: style, timeZone: 'UTC' });
  // 4 January 1970 was a Sunday.
  return Array.from({ length: 7 }, (_, i) => format.format(new Date((3 + i) * 86_400_000)));
}
const LONG = names('long');
const SHORT = names('short');

/** 'Saturday' */
export const weekdayName = (day: LocalDay): string => LONG[weekday(day)];
/** By number, 0 Sunday: 'Sat' */
export const shortWeekday = (n: number): string => SHORT[n];
export const longWeekday = (n: number): string => LONG[n];

const long = new Intl.DateTimeFormat(undefined, { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });

/** With its month in full and always its year: 'March 12, 2021'. */
export const longDay = (day: LocalDay): string => long.format(new Date(ord(day) * 86_400_000));

/** 'Sat, Mar 4', with the year when it is not this one. */
export function weekdayDate(day: LocalDay, today: LocalDay): string {
  return `${SHORT[weekday(day)]}, ${formatDate(day, noonOf(today))}`;
}
