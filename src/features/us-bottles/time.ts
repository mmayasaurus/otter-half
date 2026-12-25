// Dates, times and zones for the composer. Pure: the instant and the zone always come in as arguments.
import type { LocalDay } from './model';
import { DAY } from './model';

const formats = new Map<string, Intl.DateTimeFormat>();
function formatFor(tz: string): Intl.DateTimeFormat {
  let f = formats.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric',
      hour: 'numeric', minute: 'numeric', second: 'numeric',
    });
    formats.set(tz, f);
  }
  return f;
}

/** The wall clock in `tz` at an instant, written as if it were UTC. */
function wallClock(utcMs: number, tz: string): number {
  const part: Record<string, number> = {};
  for (const p of formatFor(tz).formatToParts(new Date(utcMs))) if (p.type !== 'literal') part[p.type] = Number(p.value);
  return Date.UTC(part.year, part.month - 1, part.day, part.hour % 24, part.minute, part.second);
}

/** Wall-clock time in `tz` minus UTC at that instant. */
export function tzOffsetMs(utcMs: number, tz: string): number {
  return wallClock(utcMs, tz) - Math.floor(utcMs / 1000) * 1000;
}

const DAY_RE = /^(\d{4})-(\d{2})-(\d{2})$/;
const TIME_RE = /^(\d{2}):(\d{2})(?::\d{2})?$/;

export function isDay(day: unknown): day is LocalDay {
  const m = typeof day === 'string' ? DAY_RE.exec(day) : null;
  if (!m) return false;
  const d = new Date(Date.UTC(Number(m[1]), Number(m[2]) - 1, Number(m[3])));
  return d.toISOString().slice(0, 10) === day;
}
export function isTime(time: unknown): time is string {
  const m = typeof time === 'string' ? TIME_RE.exec(time) : null;
  return !!m && Number(m[1]) < 24 && Number(m[2]) < 60;
}

/** The instant a clock in `tz` shows that day and time. Skipped hours land earlier; repeated ones take the first. */
export function zonedInstant(day: LocalDay, time: string, tz: string): number {
  const [y, m, d] = day.split('-').map(Number);
  const [hh, mm] = time.split(':').map(Number);
  const wall = Date.UTC(y, m - 1, d, hh, mm);
  const t = wall - tzOffsetMs(wall, tz);
  return wall - tzOffsetMs(t, tz);
}

const utc = (day: LocalDay): number => Date.parse(`${day}T00:00:00Z`);
const key = (ms: number): LocalDay => new Date(ms).toISOString().slice(0, 10);
export const addDays = (day: LocalDay, n: number): LocalDay => key(utc(day) + n * DAY);
/** Calendar days from `a` to `b`. */
export const dayDiff = (a: LocalDay, b: LocalDay): number => Math.round((utc(b) - utc(a)) / DAY);
export const weekdayOf = (day: LocalDay): number => new Date(utc(day)).getUTCDay();
/** The same date next month, or that month's last day. */
export function nextMonth(day: LocalDay): LocalDay {
  const [y, m, d] = day.split('-').map(Number);
  const last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return key(Date.UTC(y, m, Math.min(d, last)));
}

/** The calendar day and minute of day on a clock in `tz`. */
export function clockIn(utcMs: number, tz: string): { day: LocalDay; minute: number } {
  const wall = wallClock(utcMs, tz);
  const day = key(wall);
  return { day, minute: Math.floor((wall - utc(day)) / 60_000) };
}

export type QuickTime = { id: 'tonight' | 'tomorrow' | 'saturday' | 'week' | 'month'; label: string; day: LocalDay; time: string };
/** One-tap moments on a clock in `tz` (spec 4.4). */
export function quickTimes(nowMs: number, tz: string): QuickTime[] {
  const { day: today, minute } = clockIn(nowMs, tz);
  const out: QuickTime[] = [];
  if (minute < 20 * 60 + 30) out.push({ id: 'tonight', label: 'Tonight', day: today, time: '21:00' });
  out.push({ id: 'tomorrow', label: 'Tomorrow morning', day: addDays(today, 1), time: '08:00' });
  const ahead = (6 - weekdayOf(today) + 7) % 7;
  const saturday = ahead === 0 && minute >= 9 * 60 + 30 ? 7 : ahead;
  out.push({ id: 'saturday', label: 'Saturday morning', day: addDays(today, saturday), time: '10:00' });
  out.push({ id: 'week', label: 'In a week', day: addDays(today, 7), time: '09:00' });
  out.push({ id: 'month', label: 'In a month', day: nextMonth(today), time: '09:00' });
  return out;
}

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
/** "Sat 14 Feb", with the year when it is not `today`'s: the same order the seal kit uses on a tag. */
export function dayWords(day: LocalDay, today: LocalDay): string {
  const [y, m, d] = day.split('-').map(Number);
  const text = `${WEEKDAYS[weekdayOf(day)]} ${d} ${MONTHS[m - 1]}`;
  return day.slice(0, 4) === today.slice(0, 4) ? text : `${text} ${y}`;
}
/** "in 12 days", "today", "tomorrow". */
export function inDaysWords(n: number): string {
  return n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
}
