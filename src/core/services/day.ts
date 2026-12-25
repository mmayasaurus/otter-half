// Local-day maths. Everything here is pure: the clock and the time zone are passed in, so the same code is
// exercised in tests across midnight, daylight-saving changes and far-apart zones.
//
// A DayKey is the calendar date a person sees on their own phone: 'YYYY-MM-DD'. Day keys sort as strings.

export type DayKey = string;

export interface Clock {
  /** Epoch milliseconds (the app passes the server-synchronised now()). */
  now: () => number;
  /** IANA time zone name, or a function returning it (the device zone can change while travelling). */
  zone: string | (() => string);
}

const DAY_MS = 86_400_000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(zone: string): Intl.DateTimeFormat {
  let f = formatters.get(zone);
  if (!f) {
    const options: Intl.DateTimeFormatOptions = {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
      era: 'short',
    };
    try {
      f = new Intl.DateTimeFormat('en-US', { ...options, timeZone: zone });
    } catch {
      // Unknown zone name (very old browser data, a typo in a test): fall back to UTC rather than throw.
      f = new Intl.DateTimeFormat('en-US', { ...options, timeZone: 'UTC' });
    }
    formatters.set(zone, f);
  }
  return f;
}

interface Wall {
  y: number;
  m: number;
  d: number;
  h: number;
  min: number;
  s: number;
}

/** The wall-clock reading in `zone` at instant `ts`. */
function wall(ts: number, zone: string): Wall {
  const out: Wall = { y: 1970, m: 1, d: 1, h: 0, min: 0, s: 0 };
  let bce = false;
  for (const part of formatter(zone).formatToParts(new Date(ts))) {
    if (part.type === 'year') out.y = Number(part.value);
    else if (part.type === 'month') out.m = Number(part.value);
    else if (part.type === 'day') out.d = Number(part.value);
    else if (part.type === 'hour') out.h = Number(part.value) % 24;
    else if (part.type === 'minute') out.min = Number(part.value);
    else if (part.type === 'second') out.s = Number(part.value);
    else if (part.type === 'era') bce = part.value.startsWith('B');
  }
  if (bce) out.y = 1 - out.y;
  return out;
}

function pad(n: number, width = 2): string {
  return String(n).padStart(width, '0');
}

/** The device's IANA time zone ('Europe/Berlin'); 'UTC' when the platform cannot tell. */
export function deviceZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

/** True for a well-formed 'YYYY-MM-DD' string naming a real calendar date. */
export function isDayKey(value: unknown): value is DayKey {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  return fromDayNumber(dayNumber(value)) === value;
}

/** The local calendar date in `zone` at instant `ts`. */
export function dayKey(ts: number, zone: string): DayKey {
  const w = wall(ts, zone);
  return `${pad(w.y, 4)}-${pad(w.m)}-${pad(w.d)}`;
}

/** 'YYYY-MM' of the local calendar date in `zone` at instant `ts`. */
export function monthKey(ts: number, zone: string): string {
  return dayKey(ts, zone).slice(0, 7);
}

/**
 * 'YYYY-MM' in UTC. Shared collections are sharded by this, never by the local month: both phones must agree on
 * the shard of a timestamp even when the partners live in different time zones.
 */
export function utcMonth(ts: number): string {
  return new Date(ts).toISOString().slice(0, 7);
}

/** Whole days since 1970-01-01 for a day key (a pure calendar count; no time zone involved). */
export function dayNumber(key: DayKey): number {
  const y = Number(key.slice(0, 4));
  const m = Number(key.slice(5, 7));
  const d = Number(key.slice(8, 10));
  return Math.round(Date.UTC(y, m - 1, d) / DAY_MS);
}

/** Inverse of dayNumber. */
export function fromDayNumber(n: number): DayKey {
  const date = new Date(n * DAY_MS);
  return `${pad(date.getUTCFullYear(), 4)}-${pad(date.getUTCMonth() + 1)}-${pad(date.getUTCDate())}`;
}

/** Calendar days from `a` to `b`: dayDiff('2026-12-24', '2026-12-25') === 1; negative when b is earlier. */
export function dayDiff(a: DayKey, b: DayKey): number {
  return dayNumber(b) - dayNumber(a);
}

/** The day `n` days after `key` (n may be negative). */
export function addDays(key: DayKey, n: number): DayKey {
  return fromDayNumber(dayNumber(key) + n);
}

/** ISO-8601 week of a day key: 'YYYY-Www' (weeks start on Monday; week 1 holds the year's first Thursday). */
export function weekKeyOf(key: DayKey): string {
  const n = dayNumber(key);
  const weekday = (((n + 3) % 7) + 7) % 7; // 0 = Monday (1970-01-01 was a Thursday)
  const thursday = n - weekday + 3;
  const isoYear = Number(fromDayNumber(thursday).slice(0, 4));
  const jan1 = dayNumber(`${pad(isoYear, 4)}-01-01`);
  const week = Math.floor((thursday - jan1) / 7) + 1;
  return `${pad(isoYear, 4)}-W${pad(week)}`;
}

/** 0 = Monday … 6 = Sunday. */
export function weekdayOf(key: DayKey): number {
  return (((dayNumber(key) + 3) % 7) + 7) % 7;
}

/** The month `n` months away from a 'YYYY-MM' key (n may be negative). */
export function addMonths(month: string, n: number): string {
  const index = Number(month.slice(0, 4)) * 12 + (Number(month.slice(5, 7)) - 1) + n;
  return `${pad(Math.floor(index / 12), 4)}-${pad((((index % 12) + 12) % 12) + 1)}`;
}

/** Milliseconds `zone` is ahead of UTC at instant `ts`. */
function offsetAt(ts: number, zone: string): number {
  const w = wall(ts, zone);
  const asUtc = Date.UTC(w.y, w.m - 1, w.d, w.h, w.min, w.s);
  return asUtc - Math.floor(ts / 1000) * 1000;
}

/**
 * The first instant (epoch ms) of local day `key` in `zone`. Usually local midnight; on the rare days a zone's
 * daylight-saving jump skips midnight it is the first moment that exists on that date.
 */
export function startOfDay(key: DayKey, zone: string): number {
  const target = dayNumber(key) * DAY_MS; // that date's midnight if the zone were UTC
  let guess = target - offsetAt(target, zone);
  guess = target - offsetAt(guess, zone); // settle when the offset differs on the two sides of a change
  if (dayKey(guess, zone) === key && dayKey(guess - 1, zone) < key) return guess;
  // A clock change sits on this midnight: find the first millisecond whose local date is `key`.
  let lo = guess - 3 * 3_600_000;
  let hi = guess + 3 * 3_600_000;
  while (dayKey(lo, zone) >= key) lo -= DAY_MS / 2;
  while (dayKey(hi, zone) < key) hi += DAY_MS / 2;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (dayKey(mid, zone) >= key) hi = mid;
    else lo = mid;
  }
  return hi;
}

export interface DayApi {
  /** Today's local day key. */
  today(): DayKey;
  /** The local day key of a timestamp (default: now). */
  key(ts?: number): DayKey;
  /** Calendar days from a to b (b − a). Each side is a day key or a timestamp. */
  diff(a: DayKey | number, b: DayKey | number): number;
  /** ISO week 'YYYY-Www' of a timestamp or day key (default: now). */
  weekKey(at?: DayKey | number): string;
  /** 'YYYY-MM' of a timestamp or day key (default: now). */
  monthKey(at?: DayKey | number): string;
  /** First instant (epoch ms) of the local day of a day key or timestamp (default: today). */
  startOf(at?: DayKey | number): number;
  /** First instant of the following local day — "resets at" times. */
  endOf(at?: DayKey | number): number;
  /** The day n days after a key (n may be negative). */
  add(key: DayKey, n: number): DayKey;
  /** Milliseconds until the next local midnight. */
  msUntilTomorrow(): number;
  /** The time zone in use. */
  zone(): string;
}

/** Build the day helpers around a clock and a zone. The app's instance is `day`; tests make their own. */
export function createDay(clock: Clock): DayApi {
  const zone = (): string => (typeof clock.zone === 'function' ? clock.zone() : clock.zone);
  const toKey = (at: DayKey | number | undefined): DayKey =>
    typeof at === 'string' ? at : dayKey(at ?? clock.now(), zone());
  const api: DayApi = {
    today: () => dayKey(clock.now(), zone()),
    key: (ts) => dayKey(ts ?? clock.now(), zone()),
    diff: (a, b) => dayDiff(toKey(a), toKey(b)),
    weekKey: (at) => weekKeyOf(toKey(at)),
    monthKey: (at) => toKey(at).slice(0, 7),
    startOf: (at) => startOfDay(toKey(at), zone()),
    endOf: (at) => startOfDay(addDays(toKey(at), 1), zone()),
    add: addDays,
    msUntilTomorrow: () => Math.max(0, api.endOf() - clock.now()),
    zone,
  };
  return api;
}
