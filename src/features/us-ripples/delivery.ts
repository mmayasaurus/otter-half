// Time-zone math and "their morning / their evening" delivery (spec 4.7). Pure: time is always a parameter.
import { AM_RANGE, DEFAULT_HOURS, HOURS_STEP, PM_RANGE } from './constants';
import type { Hours } from './types';

export interface LocalParts {
  year: number;
  month: number; // 1..12
  day: number;
  hour: number;
  minute: number;
  second: number;
}

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatterFor(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatters.set(tz, f);
  }
  return f;
}

export function isValidTz(tz: unknown): tz is string {
  if (typeof tz !== 'string' || tz.length === 0) return false;
  try {
    formatterFor(tz);
    return true;
  } catch {
    return false;
  }
}

/** The zone to use for a member: their profile zone when valid, else the fallback (the device zone). */
export function safeTz(tz: unknown, fallback: string): string {
  if (isValidTz(tz)) return tz;
  return isValidTz(fallback) ? fallback : 'UTC';
}

export function deviceTz(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** Wall-clock parts of an instant in a zone. */
export function localParts(ts: number, tz: string): LocalParts {
  const out: LocalParts = { year: 1970, month: 1, day: 1, hour: 0, minute: 0, second: 0 };
  for (const part of formatterFor(tz).formatToParts(new Date(ts))) {
    if (part.type === 'year' || part.type === 'month' || part.type === 'day' || part.type === 'hour' || part.type === 'minute' || part.type === 'second') {
      out[part.type] = Number(part.value);
    }
  }
  if (out.hour === 24) out.hour = 0;
  return out;
}

export function minutesOfDay(ts: number, tz: string): number {
  const p = localParts(ts, tz);
  return p.hour * 60 + p.minute;
}

const pad = (n: number, width = 2): string => String(n).padStart(width, '0');

/** 'YYYY-MM-DD' of an instant in a zone. */
export function dayInTz(ts: number, tz: string): string {
  const p = localParts(ts, tz);
  return `${pad(p.year, 4)}-${pad(p.month)}-${pad(p.day)}`;
}

/** Local wall time minus UTC, in ms, at an instant. */
export function zoneOffsetMs(ts: number, tz: string): number {
  const p = localParts(ts, tz);
  const wall = Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
  return wall - Math.floor(ts / 1000) * 1000;
}

/** The instant at which a zone's wall clock reads `minutes` after midnight on a calendar day. */
export function wallToUtc(year: number, month: number, dayOfMonth: number, minutes: number, tz: string): number {
  const wall = Date.UTC(year, month - 1, dayOfMonth, 0, minutes);
  // First guess with the offset at the wall time read as UTC, then re-check once at the guess (DST edges).
  const guess = wall - zoneOffsetMs(wall, tz);
  return wall - zoneOffsetMs(guess, tz);
}

/** The first instant strictly after `after` at which the zone's wall clock reads `minutes`. */
export function nextLocalTime(after: number, tz: string, minutes: number): number {
  const p = localParts(after, tz);
  for (let add = 0; add <= 2; add++) {
    const candidate = wallToUtc(p.year, p.month, p.day + add, minutes, tz);
    if (candidate > after) return candidate;
  }
  return after + 24 * 3_600_000;
}

/** Shift a 'YYYY-MM-DD' by whole days. */
export function shiftDay(dayKey: string, by: number): string {
  const [y, m, d] = dayKey.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1, d + by));
  return `${pad(t.getUTCFullYear(), 4)}-${pad(t.getUTCMonth() + 1)}-${pad(t.getUTCDate())}`;
}

const snap = (n: number, [lo, hi]: readonly [number, number]): number => {
  const stepped = Math.round(n / HOURS_STEP) * HOURS_STEP;
  return Math.min(hi, Math.max(lo, stepped));
};

/** Whatever is stored in the space setting, made safe: am 04:00–12:00, pm 17:00–23:59, 15-minute steps. */
export function cleanHours(raw: unknown): Hours {
  const r = (raw ?? {}) as Partial<Hours>;
  const am = typeof r.am === 'number' && Number.isFinite(r.am) ? r.am : DEFAULT_HOURS.am;
  const pm = typeof r.pm === 'number' && Number.isFinite(r.pm) ? r.pm : DEFAULT_HOURS.pm;
  return { am: snap(am, AM_RANGE), pm: snap(pm, PM_RANGE) };
}

export type ScheduledKind = 'morning' | 'night';

export interface DeliveryPlan {
  /** absent = deliver now */
  deliverAt?: number;
  effectiveAt: number;
  /** the recipient-local day this hello belongs to: one per sunrise, one per sunset */
  day: string;
}

/**
 * When does a good morning or goodnight sent at `at` reach a recipient in `tz` who chose `hours`?
 *
 * morning: now when `am − 120 ≤ L < am + 300`, otherwise at the next local `am`.
 * night:   now when `L ≥ pm − 60` or `L < (pm + 420) mod 1440`, otherwise at today's local `pm`.
 *
 * A goodnight that lands after midnight still belongs to the evening before, so one sunset never gets two.
 */
export function planDelivery(kind: ScheduledKind, at: number, tz: string, hours: Hours): DeliveryPlan {
  const L = minutesOfDay(at, tz);
  if (kind === 'morning') {
    if (L >= hours.am - 120 && L < hours.am + 300) return { effectiveAt: at, day: dayInTz(at, tz) };
    const deliverAt = nextLocalTime(at, tz, hours.am);
    return { deliverAt, effectiveAt: deliverAt, day: dayInTz(deliverAt, tz) };
  }
  const wrap = (hours.pm + 420) % 1440;
  if (L >= hours.pm - 60) return { effectiveAt: at, day: dayInTz(at, tz) };
  if (L < wrap) return { effectiveAt: at, day: shiftDay(dayInTz(at, tz), -1) };
  const deliverAt = nextLocalTime(at, tz, hours.pm);
  return { deliverAt, effectiveAt: deliverAt, day: dayInTz(deliverAt, tz) };
}

const cleanId = (s: string): string => s.replace(/[^A-Za-z0-9_-]/g, '_');

/** Deterministic doc id: a second hello for the same recipient day is the same document. */
export function scheduledId(kind: ScheduledKind, fromId: string, dayKey: string): string {
  return `${kind === 'morning' ? 'am' : 'pm'}.${cleanId(fromId).slice(0, 48)}.${dayKey}`;
}

/** 'HH:mm' for a minutes-after-midnight value. */
export function clockLabel(minutes: number): string {
  const m = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
}

/** Minutes after midnight from an 'HH:mm' string, or null. */
export function parseClock(value: string): number | null {
  const m = /^(\d{1,2}):(\d{2})$/.exec(value.trim());
  if (!m) return null;
  const h = Number(m[1]);
  const mi = Number(m[2]);
  if (h > 23 || mi > 59) return null;
  return h * 60 + mi;
}
