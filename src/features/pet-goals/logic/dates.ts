// Local-day arithmetic on 'YYYY-MM-DD' strings. A day is a pure calendar date here: every key is parsed at
// UTC noon, so no time zone or daylight-saving change can shift it.

/** 'YYYY-MM-DD' */
export type LocalDay = string;

const DAY_MS = 86_400_000;

export const WEEKDAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;
export const WEEKDAY_SHORT = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'] as const;
export const MONTH_NAMES = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November',
  'December',
] as const;
export const MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;

/** Weekday numbers (0 = Sunday … 6 = Saturday) in display order, Monday first. */
export const WEEK_ORDER: readonly number[] = [1, 2, 3, 4, 5, 6, 0];

/** True for a well-formed key that names a real calendar date. */
export function isLocalDay(value: unknown): value is LocalDay {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return fromNoon(toNoon(value)) === value;
}

function toNoon(day: LocalDay): number {
  return Date.UTC(Number(day.slice(0, 4)), Number(day.slice(5, 7)) - 1, Number(day.slice(8, 10)), 12);
}

function fromNoon(ms: number): LocalDay {
  const d = new Date(ms);
  const pad = (n: number, w = 2): string => String(n).padStart(w, '0');
  return `${pad(d.getUTCFullYear(), 4)}-${pad(d.getUTCMonth() + 1)}-${pad(d.getUTCDate())}`;
}

/** The day `n` days after `day` (n may be negative). */
export function addDays(day: LocalDay, n: number): LocalDay {
  return fromNoon(toNoon(day) + Math.round(n) * DAY_MS);
}

/** Calendar days from `a` to `b` (b − a); negative when b is earlier. */
export function diffDays(a: LocalDay, b: LocalDay): number {
  return Math.round((toNoon(b) - toNoon(a)) / DAY_MS);
}

/** 0 = Sunday … 6 = Saturday, the JavaScript numbering used in stored schedules. */
export function weekdayOf(day: LocalDay): number {
  return new Date(toNoon(day)).getUTCDay();
}

/** The first day strictly after `day` whose weekday is in `weekdays`; null when the set is empty. */
export function nextWeekday(day: LocalDay, weekdays: readonly number[]): LocalDay | null {
  const set = new Set(weekdays.filter((w) => Number.isInteger(w) && w >= 0 && w <= 6));
  if (set.size === 0) return null;
  for (let i = 1; i <= 7; i++) {
    const candidate = addDays(day, i);
    if (set.has(weekdayOf(candidate))) return candidate;
  }
  return null;
}

/** The Monday of the Monday–Sunday week that holds `day`. */
export function mondayOf(day: LocalDay): LocalDay {
  return addDays(day, -((weekdayOf(day) + 6) % 7));
}

/** "Thursday" */
export function weekdayName(day: LocalDay): string {
  return WEEKDAY_NAMES[weekdayOf(day)];
}

/** "Thursday 14 January" */
export function formatLong(day: LocalDay): string {
  return `${weekdayName(day)} ${Number(day.slice(8, 10))} ${MONTH_NAMES[Number(day.slice(5, 7)) - 1]}`;
}

/** "14 Jan", or "14 Jan 2027" when that is not the year of `today`. */
export function formatShort(day: LocalDay, today?: LocalDay): string {
  const year = today && today.slice(0, 4) !== day.slice(0, 4) ? ` ${day.slice(0, 4)}` : '';
  return `${Number(day.slice(8, 10))} ${MONTH_SHORT[Number(day.slice(5, 7)) - 1]}${year}`;
}

/** The inclusive list of days from `from` to `to`, oldest first ([] when `to` is earlier). */
export function dayRange(from: LocalDay, to: LocalDay): LocalDay[] {
  const out: LocalDay[] = [];
  const n = diffDays(from, to);
  for (let i = 0; i <= n; i++) out.push(addDays(from, i));
  return out;
}
