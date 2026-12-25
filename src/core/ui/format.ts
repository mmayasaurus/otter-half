// Pure text helpers for times, days, durations and counts. No React, no SDK: pass `now` in (use `now()` from
// '@/core/sdk' in app code so both phones agree) — tests pass fixed timestamps.

const SECOND = 1000;
const MINUTE = 60 * SECOND;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'] as const;
const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

function startOfLocalDay(ts: number): number {
  const d = new Date(ts);
  d.setHours(0, 0, 0, 0);
  return d.getTime();
}

/** Epoch ms, or a local-day key 'YYYY-MM-DD' as made by `day.today()` in '@/core/services'. */
export type When = number | string;

function toMs(when: When): number {
  if (typeof when === 'number') return when;
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(when);
  return m ? new Date(Number(m[1]), Number(m[2]) - 1, Number(m[3])).getTime() : new Date(when).getTime();
}

/** Whole local calendar days from `b` to `a` (positive when `a` is later). Safe across daylight-saving changes. */
export function calendarDayDiff(a: number, b: number): number {
  return Math.round((startOfLocalDay(a) - startOfLocalDay(b)) / DAY);
}

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

/** 'Mar 4' in the current year, 'Mar 4, 2025' otherwise. */
export function formatDate(when: When, now: number = Date.now()): string {
  const d = new Date(toMs(when));
  if (Number.isNaN(d.getTime())) return '';
  const base = `${MONTHS[d.getMonth()]} ${d.getDate()}`;
  return d.getFullYear() === new Date(now).getFullYear() ? base : `${base}, ${d.getFullYear()}`;
}

/**
 * A short, friendly distance from now: 'just now', '5 min ago', '2 hours ago', 'yesterday', '3 days ago',
 * then a date ('Mar 4', 'Mar 4, 2025'). Future times read 'in 5 min', 'in 2 hours', 'tomorrow', 'in 3 days'.
 */
export function formatRelative(ts: number, now: number = Date.now()): string {
  if (!Number.isFinite(ts)) return '';
  const diff = now - ts;
  const past = diff >= 0;
  const abs = Math.abs(diff);
  if (abs < 45 * SECOND) return 'just now';
  if (abs < 59.5 * MINUTE) {
    const m = Math.max(1, Math.round(abs / MINUTE));
    return past ? `${m} min ago` : `in ${m} min`;
  }
  const days = Math.abs(calendarDayDiff(now, ts));
  if (days === 0 || abs < 6 * HOUR) {
    const h = Math.max(1, Math.round(abs / HOUR));
    return past ? `${plural(h, 'hour', 'hours')} ago` : `in ${plural(h, 'hour', 'hours')}`;
  }
  if (days === 1) return past ? 'yesterday' : 'tomorrow';
  if (days < 7) return past ? `${days} days ago` : `in ${days} days`;
  return formatDate(ts, now);
}

/**
 * A day label for separators and calendars: 'Today', 'Yesterday', 'Tomorrow', the weekday within six days
 * either side ('Monday'), then 'Mon, Mar 4' in the current year and 'Mar 4, 2025' otherwise.
 */
export function formatDay(when: When, now: number = Date.now()): string {
  const ts = toMs(when);
  if (Number.isNaN(ts)) return '';
  const days = calendarDayDiff(ts, now);
  if (days === 0) return 'Today';
  if (days === -1) return 'Yesterday';
  if (days === 1) return 'Tomorrow';
  const d = new Date(ts);
  if (Math.abs(days) < 7) return WEEKDAYS[d.getDay()];
  if (d.getFullYear() === new Date(now).getFullYear()) {
    return `${WEEKDAYS[d.getDay()].slice(0, 3)}, ${MONTHS[d.getMonth()]} ${d.getDate()}`;
  }
  return formatDate(ts, now);
}

let timeFormat: Intl.DateTimeFormat | null = null;

/** The time of day in the phone's own 12 or 24 hour style: '3:45 PM' or '15:45'. */
export function formatTime(ts: number): string {
  try {
    timeFormat ??= new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit' });
    return timeFormat.format(new Date(ts));
  } catch {
    const d = new Date(ts);
    return `${d.getHours()}:${String(d.getMinutes()).padStart(2, '0')}`;
  }
}

export type DurationStyle = 'clock' | 'short' | 'long';

/**
 * A length of time.
 *  - 'clock' (default): '0:07', '4:05', '1:02:03' — and '2d 3h' from 100 hours up
 *  - 'short': '12s', '4m 5s', '3h 12m', '2d 3h'
 *  - 'long':  '12 seconds', '4 minutes', '3 hours 12 minutes', '2 days 3 hours'
 * Negative values count as zero. `round` decides what happens to a part second: 'floor' (default, for elapsed
 * time) or 'ceil' (for countdowns, so the last second shows as 0:01 rather than 0:00).
 */
export function formatDuration(ms: number, style: DurationStyle = 'clock', round: 'floor' | 'ceil' = 'floor'): string {
  const safe = Number.isFinite(ms) ? Math.max(0, ms) : 0;
  const total = round === 'ceil' ? Math.ceil(safe / SECOND) : Math.floor(safe / SECOND);
  const d = Math.floor(total / 86400);
  const h = Math.floor((total % 86400) / 3600);
  const m = Math.floor((total % 3600) / 60);
  const s = total % 60;

  if (style === 'clock') {
    const hours = d * 24 + h;
    if (hours >= 100) return `${d}d ${h}h`;
    const ss = String(s).padStart(2, '0');
    if (hours > 0) return `${hours}:${String(m).padStart(2, '0')}:${ss}`;
    return `${m}:${ss}`;
  }
  if (style === 'short') {
    if (d > 0) return h > 0 ? `${d}d ${h}h` : `${d}d`;
    if (h > 0) return m > 0 ? `${h}h ${m}m` : `${h}h`;
    if (m > 0) return s > 0 ? `${m}m ${s}s` : `${m}m`;
    return `${s}s`;
  }
  if (d > 0) return h > 0 ? `${plural(d, 'day', 'days')} ${plural(h, 'hour', 'hours')}` : plural(d, 'day', 'days');
  if (h > 0) {
    return m > 0 ? `${plural(h, 'hour', 'hours')} ${plural(m, 'minute', 'minutes')}` : plural(h, 'hour', 'hours');
  }
  if (m > 0) return plural(m, 'minute', 'minutes');
  return plural(s, 'second', 'seconds');
}

/** Anything at or above this is an epoch timestamp (it is 1973 in epoch ms, and three years as a duration). */
const EPOCH_THRESHOLD = 1e11;

/**
 * A clock reading. Give it an epoch timestamp and you get the time of day ('3:45 PM'); give it a duration in
 * milliseconds (anything under about three years) and you get a timer reading ('4:05'). Use `formatTime` or
 * `formatDuration` when you want to be explicit.
 */
export function formatClock(tsOrMs: number): string {
  return Math.abs(tsOrMs) >= EPOCH_THRESHOLD ? formatTime(tsOrMs) : formatDuration(tsOrMs);
}

/** A compact count: 950 → '950', 1234 → '1,234', 12345 → '12.3k', 1250000 → '1.3M'. */
export function formatCount(n: number): string {
  if (!Number.isFinite(n)) return '0';
  const sign = n < 0 ? '-' : '';
  const abs = Math.abs(Math.trunc(n));
  if (abs < 10_000) return sign + String(abs).replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  if (abs < 999_500) {
    const k = abs / 1000;
    return `${sign}${k < 100 ? trimZero(k.toFixed(1)) : Math.round(k)}k`;
  }
  const m = abs / 1_000_000;
  return `${sign}${m < 100 ? trimZero(m.toFixed(1)) : Math.round(m)}M`;
}

function trimZero(s: string): string {
  return s.endsWith('.0') ? s.slice(0, -2) : s;
}
