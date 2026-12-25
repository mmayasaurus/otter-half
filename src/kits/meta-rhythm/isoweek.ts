// ISO 8601 weeks: Monday start; week 1 is the week containing the year's first Thursday.
import { addDays, diffDays, weekdayOf } from './daykey';
import type { DayKey } from './types';

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** 'YYYY-Www' of a label. */
export function isoWeekOf(day: DayKey): string {
  const thursday = addDays(day, 3 - weekdayOf(day));
  const year = thursday.slice(0, 4);
  const week = Math.floor(diffDays(thursday, `${year}-01-01`) / 7) + 1;
  return `${year}-W${pad(week)}`;
}

/** The 7 labels of an ISO week, Monday first. */
export function daysOfIsoWeek(week: string): DayKey[] {
  const m = /^(\d{4})-W(\d{2})$/.exec(week);
  const year = m ? Number(m[1]) : 1970;
  const n = m ? Number(m[2]) : 1;
  const jan4 = `${pad(year, 4)}-01-04`; // always in week 1
  const monday = addDays(jan4, -weekdayOf(jan4) + (n - 1) * 7);
  return [0, 1, 2, 3, 4, 5, 6].map((i) => addDays(monday, i));
}

/** The ISO week `n` weeks away (n may be negative). */
export function addWeeks(week: string, n: number): string {
  return isoWeekOf(addDays(daysOfIsoWeek(week)[0], n * 7));
}
