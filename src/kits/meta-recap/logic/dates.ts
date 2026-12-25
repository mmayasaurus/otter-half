// Calendar arithmetic on 'YYYY-MM-DD' labels, and the two schedules of the kit: which report is due, and which
// Raft Day is the latest one. No clock, no locale: weekday and month names come from fixed English tables.
import type { DayKey } from '../types';
import { RECAP_CONFIG } from '../config';

const DAY_MS = 86_400_000;
const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;

/** Server ms of 00:00 UTC of a label. */
export function utcMidnight(day: DayKey): number {
  const [y, m, d] = day.split('-').map(Number);
  return Date.UTC(y, m - 1, d);
}
function labelOf(ms: number): DayKey {
  const d = new Date(ms);
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

export function addDays(day: DayKey, n: number): DayKey {
  return labelOf(utcMidnight(day) + n * DAY_MS);
}
/** Whole days from b to a: dayDiff('2026-12-27', '2026-12-20') === 7. */
export function dayDiff(a: DayKey, b: DayKey): number {
  return Math.round((utcMidnight(a) - utcMidnight(b)) / DAY_MS);
}
/** 0 = Sunday ... 6 = Saturday. */
export function weekdayOf(day: DayKey): number {
  return new Date(utcMidnight(day)).getUTCDay();
}
export function weekdayName(day: DayKey): string {
  return WEEKDAYS[weekdayOf(day)];
}
/** ISO 8601 week 'YYYY-Www': Monday start; week 1 holds the year's first Thursday. */
export function isoWeekOf(day: DayKey): string {
  const thursday = addDays(day, 3 - ((weekdayOf(day) + 6) % 7));
  const year = thursday.slice(0, 4);
  return `${year}-W${pad(Math.floor(dayDiff(thursday, `${year}-01-01`) / 7) + 1)}`;
}
export function daysInMonth(year: number, month: number): number {
  return new Date(Date.UTC(year, month, 0)).getUTCDate();
}

/** "20 to 26 December", "28 December to 3 January"; with `year` the year of the last day follows. */
export function rangeLabel(from: DayKey, to: DayKey, year = false): string {
  const [, fm, fd] = from.split('-').map(Number);
  const [ty, tm, td] = to.split('-').map(Number);
  const start = fm === tm ? `${fd}` : `${fd} ${MONTHS[fm - 1]}`;
  return `${start} to ${td} ${MONTHS[tm - 1]}${year ? ` ${ty}` : ''}`;
}
/** "20 December" */
export function dayLabel(day: DayKey, year = false): string {
  const [y, m, d] = day.split('-').map(Number);
  return `${d} ${MONTHS[m - 1]}${year ? ` ${y}` : ''}`;
}

export interface DueInput {
  /** Today on the Raft. */
  today: DayKey;
  /** 0 = Sunday ... 6 = Saturday. */
  dow: number;
  weekly: boolean;
  /** The Raft's first day. */
  createdDay: DayKey;
  /** The latest report day so far, ready or skipped. */
  lastReportDay: DayKey | null;
}
export interface DueReport {
  reportDay: DayKey;
  week: string;
  days: DayKey[];
}

/**
 * The report for the most recent report day, or null when none is due: the weekly switch is off, the Raft has
 * not had a full window yet, or fewer than 7 days separate it from the last report (after a weekday change).
 */
export function nextDueReport(a: DueInput): DueReport | null {
  if (!a.weekly) return null;
  const reportDay = addDays(a.today, -((weekdayOf(a.today) - a.dow + 7) % 7));
  if (dayDiff(reportDay, a.createdDay) < RECAP_CONFIG.weekly.minRaftAgeDays) return null;
  if (a.lastReportDay !== null && a.lastReportDay !== reportDay && dayDiff(reportDay, a.lastReportDay) < 7) return null;
  return {
    reportDay,
    week: isoWeekOf(addDays(reportDay, -1)),
    days: [7, 6, 5, 4, 3, 2, 1].map((back) => addDays(reportDay, -back)),
  };
}

/** Where the window of a Raft Day starts: the Raft Day before it (a short month clamps), or the pairing day. */
export function previousRaftDay(day: DayKey, pairedDay: DayKey): DayKey {
  const [y, m] = day.split('-').map(Number);
  const year = m === 1 ? y - 1 : y;
  const month = m === 1 ? 12 : m - 1;
  const dom = Math.min(Number(pairedDay.slice(8)), daysInMonth(year, month));
  const before = `${pad(year, 4)}-${pad(month)}-${pad(dom)}`;
  return before > pairedDay ? before : pairedDay;
}
