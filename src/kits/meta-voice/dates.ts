// Dates and clock times as words (spec 4.13, 4.14). A date is shown as a date and a time as a clock
// time. Nothing in here ever returns a countdown or a duration in numbers.
import { hour12, isDev, monthFirst } from './env';
import { CopyError } from './text';
import type { DayKey, DayPart } from './types';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
const WEEKDAYS_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
const MONTHS = [
  'January', 'February', 'March', 'April', 'May', 'June',
  'July', 'August', 'September', 'October', 'November', 'December',
] as const;
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

const ROLLOVER_HOURS = 4;
const pad = (n: number): string => String(n).padStart(2, '0');

interface Ymd { y: number; m: number; d: number }

const ymdOf = (date: Date): Ymd => ({ y: date.getFullYear(), m: date.getMonth(), d: date.getDate() });
/** Whole days since the epoch for a calendar date; time zones and summer time cannot skew it. */
const dayNumber = (ymd: Ymd): number => Math.round(Date.UTC(ymd.y, ymd.m, ymd.d) / 86_400_000);
const weekdayOf = (ymd: Ymd): number => new Date(Date.UTC(ymd.y, ymd.m, ymd.d)).getUTCDay();

function parseDayKey(key: string): Ymd | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(key);
  if (!match) return null;
  const ymd = { y: Number(match[1]), m: Number(match[2]) - 1, d: Number(match[3]) };
  const check = new Date(Date.UTC(ymd.y, ymd.m, ymd.d));
  return check.getUTCMonth() === ymd.m && check.getUTCDate() === ymd.d ? ymd : null;
}

/**
 * The device's own day as 'YYYY-MM-DD', with the 04:00 rollover: 01:30 on the 15th still belongs to
 * the 14th. This is the default seed for personal lines, so a greeting holds still all day.
 */
export function deviceDay(now: Date = new Date()): DayKey {
  const shifted = new Date(now.getFullYear(), now.getMonth(), now.getDate(), now.getHours() - ROLLOVER_HOURS);
  return `${shifted.getFullYear()}-${pad(shifted.getMonth() + 1)}-${pad(shifted.getDate())}`;
}

/** By the device's own clock: morning 04:00, midday 12:00, evening 17:00, late 21:30 to 03:59. */
export function timeOfDay(d: Date = new Date()): DayPart {
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes < 4 * 60) return 'late';
  if (minutes < 12 * 60) return 'morning';
  if (minutes < 17 * 60) return 'midday';
  if (minutes < 21 * 60 + 30) return 'evening';
  return 'late';
}

function dayMonth(ymd: Ymd, months: readonly string[], withYear: boolean): string {
  if (monthFirst()) return `${months[ymd.m]} ${ymd.d}${withYear ? `, ${ymd.y}` : ''}`;
  return `${ymd.d} ${months[ymd.m]}${withYear ? ` ${ymd.y}` : ''}`;
}

/**
 * A day as words. `soft` (the default): "today", "tomorrow", "Saturday", "last Sunday", "18 March".
 * `short`: "Sat 14 Mar". `long`: "Saturday 14 March". The year appears only when it is not this year.
 * A DayKey is compared with the device day (04:00 rollover); a Date with today's calendar date.
 */
export function dateLabel(d: DayKey | Date, style: 'short' | 'long' | 'soft' = 'soft', now: Date = new Date()): string {
  let target: Ymd;
  let today: Ymd;
  if (typeof d === 'string') {
    const parsed = parseDayKey(d);
    if (!parsed) {
      if (isDev()) throw new CopyError(`dateLabel() needs a 'YYYY-MM-DD' day key, got "${d}"`);
      return d;
    }
    target = parsed;
    today = parseDayKey(deviceDay(now)) ?? ymdOf(now);
  } else {
    target = ymdOf(d);
    today = ymdOf(now);
  }
  const diff = dayNumber(target) - dayNumber(today);
  const withYear = target.y !== today.y;
  const weekday = weekdayOf(target);

  if (style === 'soft') {
    if (diff === 0) return 'today';
    if (diff === 1) return 'tomorrow';
    if (diff === -1) return 'yesterday';
    if (diff >= 2 && diff <= 6) return WEEKDAYS[weekday]!;
    if (diff <= -2 && diff >= -6) return `last ${WEEKDAYS[weekday]}`;
    return dayMonth(target, MONTHS, withYear);
  }
  if (style === 'short') {
    const date = dayMonth(target, MONTHS_SHORT, withYear);
    if (withYear) return date;
    return monthFirst() ? `${WEEKDAYS_SHORT[weekday]}, ${date}` : `${WEEKDAYS_SHORT[weekday]} ${date}`;
  }
  const date = dayMonth(target, MONTHS, withYear);
  return monthFirst() ? `${WEEKDAYS[weekday]}, ${date}` : `${WEEKDAYS[weekday]} ${date}`;
}

/** A clock time the way this device shows time: "6:30 pm" and "6 pm", or "18:30". */
export function timeLabel(d: Date): string {
  const hours = d.getHours();
  const minutes = d.getMinutes();
  if (!hour12()) return `${pad(hours)}:${pad(minutes)}`;
  const hour = hours % 12 === 0 ? 12 : hours % 12;
  const suffix = hours < 12 ? 'am' : 'pm';
  return minutes === 0 ? `${hour} ${suffix}` : `${hour}:${pad(minutes)} ${suffix}`;
}

function tomorrowPart(d: Date): string {
  const minutes = d.getHours() * 60 + d.getMinutes();
  if (minutes >= 4 * 60 && minutes < 12 * 60) return 'morning';
  if (minutes >= 12 * 60 && minutes < 17 * 60) return 'afternoon';
  if (minutes >= 17 * 60 && minutes < 21 * 60 + 30) return 'evening';
  return 'night';
}

/**
 * When something timed will be ready, without a countdown: "now", "in a little while",
 * "around 6:30 pm", "later tonight", "tomorrow morning", or a soft date.
 */
export function whenLabel(at: Date | number, now: Date = new Date()): string {
  const target = typeof at === 'number' ? new Date(at) : at;
  const ms = target.getTime() - now.getTime();
  if (!(ms > 0)) return 'now';
  const dayDiff = dayNumber(ymdOf(target)) - dayNumber(ymdOf(now));
  if (dayDiff === 0) {
    if (ms < 45 * 60_000) return 'in a little while';
    const halfHour = 30 * 60_000;
    // Round on the wall clock, so 18:20 reads "around 6:30 pm" in every time zone.
    const wall = target.getHours() * 3_600_000 + target.getMinutes() * 60_000;
    const rounded = Math.round(wall / halfHour) * halfHour;
    const shown = new Date(target.getFullYear(), target.getMonth(), target.getDate(), 0, 0, 0, rounded);
    return `around ${timeLabel(shown)}`;
  }
  if (dayDiff === 1) {
    if (target.getHours() < ROLLOVER_HOURS && ms < 8 * 3_600_000) return 'later tonight';
    return `tomorrow ${tomorrowPart(target)}`;
  }
  return dateLabel(target, 'soft', now);
}
