// Day keys as words. Dates are built from their calendar parts, so no time zone can shift them.
import { format } from 'date-fns';
import { dayParts } from './dayMath';

function dateOf(raftDay: string): Date {
  const { year, month, day } = dayParts(raftDay);
  return new Date(year, month - 1, day, 12);
}

/** "Friday" */
export const weekday = (raftDay: string): string => format(dateOf(raftDay), 'EEEE');
/** "Fri" */
export const shortWeekday = (raftDay: string): string => format(dateOf(raftDay), 'EEE');
/** "Friday 25 December" */
export const longDay = (raftDay: string): string => format(dateOf(raftDay), 'EEEE d MMMM');
/** "25 December" */
export const dayAndMonth = (raftDay: string): string => format(dateOf(raftDay), 'd MMMM');
/** "December 2026" for a 'YYYY-MM' or a day key. */
export const monthName = (month: string): string => format(dateOf(`${month.slice(0, 7)}-01`), 'MMMM yyyy');
