// Time zones, clocks and quiet hours — pure helpers over Intl (spec 4.9, 4.11). No platform imports.
import { diff } from './days';
import type { LocalDay, PlaceInfo, SkyPhase, ZoneClock } from './types';

export const DEFAULT_QUIET = { from: '21:30', to: '08:00' } as const;

const WEEKDAYS: Record<string, number> = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
const formatters = new Map<string, Intl.DateTimeFormat>();

/** The device's IANA zone ('UTC' when the runtime cannot say). */
export function deviceZone(): string {
  try {
    return new Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
  } catch {
    return 'UTC';
  }
}

export function isValidZone(tz: unknown): tz is string {
  if (typeof tz !== 'string' || !tz) return false;
  try {
    new Intl.DateTimeFormat('en-CA', { timeZone: tz });
    return true;
  } catch {
    return false;
  }
}

function clockFormat(tz: string): Intl.DateTimeFormat {
  let f = formatters.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-CA', {
      timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', weekday: 'short',
    });
    formatters.set(tz, f);
  }
  return f;
}

/** Calendar day and wall-clock time of an instant in a zone. An invalid zone falls back to the device zone. */
export function zoneClock(at: number, tz: string): ZoneClock {
  let f: Intl.DateTimeFormat;
  try {
    f = clockFormat(tz);
  } catch {
    f = clockFormat(deviceZone());
  }
  const part: Record<string, string> = {};
  for (const p of f.formatToParts(new Date(at))) part[p.type] = p.value;
  return {
    day: `${part.year}-${part.month}-${part.day}` as LocalDay,
    hour: Number(part.hour) % 24,
    minute: Number(part.minute),
    weekday: WEEKDAYS[part.weekday] ?? 0,
  };
}

/** Minutes a zone is ahead of UTC at an instant (Lisbon in winter 0, Auckland in summer 780). */
export function zoneOffsetMinutes(at: number, tz: string): number {
  const c = zoneClock(at, tz);
  const [y, m, d] = c.day.split('-').map(Number);
  const asUtc = Date.UTC(y, m - 1, d, c.hour, c.minute);
  return Math.round((asUtc - Math.floor(at / 60_000) * 60_000) / 60_000);
}

/** Dawn 05–07, day 08–16, dusk 17–20, night 21–04. Fixed by the clock: there is no location to ask. */
export function skyPhase(hour: number): SkyPhase {
  const h = ((Math.floor(hour) % 24) + 24) % 24;
  if (h >= 5 && h <= 7) return 'dawn';
  if (h >= 8 && h <= 16) return 'day';
  if (h >= 17 && h <= 20) return 'dusk';
  return 'night';
}

/** 'HH:mm' → minutes after midnight, or null when malformed. */
export function parseHm(s: unknown): number | null {
  const hit = typeof s === 'string' ? /^(\d{1,2}):(\d{2})$/.exec(s) : null;
  if (!hit) return null;
  const h = Number(hit[1]);
  const m = Number(hit[2]);
  return h <= 23 && m <= 59 ? h * 60 + m : null;
}

/** Whether `minute` (0..1439) lies in [from, to), including windows that wrap midnight. from === to: never. */
export function inWindow(minute: number, from: number, to: number): boolean {
  if (from === to) return false;
  return from < to ? minute >= from && minute < to : minute >= from || minute < to;
}

/** The quiet window of a place in minutes; malformed or missing values use the 21:30–08:00 default. */
export function quietWindow(place: PlaceInfo | undefined): { from: number; to: number } {
  const from = parseHm(place?.quiet?.from);
  const to = parseHm(place?.quiet?.to);
  if (from == null || to == null) return { from: parseHm(DEFAULT_QUIET.from)!, to: parseHm(DEFAULT_QUIET.to)! };
  return { from, to };
}

/** Local minutes after midnight at a place. A missing or invalid zone falls back to this device's zone. */
export function localMinutes(at: number, place: PlaceInfo | undefined): number {
  const c = zoneClock(at, isValidZone(place?.tz) ? place.tz : deviceZone());
  return c.hour * 60 + c.minute;
}

/** Is it inside the place's quiet hours right now? */
export function isQuietAt(at: number, place: PlaceInfo | undefined): boolean {
  const q = quietWindow(place);
  return inWindow(localMinutes(at, place), q.from, q.to);
}

/** Minutes from `minute` until the next time the clock reads `target` (0 when it reads it now). */
export function minutesUntil(target: number, minute: number): number {
  return (((target - minute) % 1440) + 1440) % 1440;
}

/** When a wave sent at `at` into the place's quiet hours may surface: the end of the window, on the minute. */
export function quietEnd(at: number, place: PlaceInfo | undefined): number {
  const q = quietWindow(place);
  let end = Math.floor(at / 60_000) * 60_000 + minutesUntil(q.to, localMinutes(at, place)) * 60_000;
  // The clocks may change in between: read theirs again at the result and take the difference off.
  const late = minutesUntil(localMinutes(end, place), q.to);
  end -= (late > 720 ? late - 1440 : late) * 60_000;
  // A window that ends inside the skipped hour is over when that hour is: zones change on the quarter.
  for (let i = 0; i < 12 && isQuietAt(end, place); i++) end += 15 * 60_000;
  return end;
}

const twelveHour = new Map<string, boolean>();

/** Does this locale write clock times with am/pm? */
export function usesTwelveHour(locale?: string): boolean {
  const key = locale ?? '';
  let h12 = twelveHour.get(key);
  if (h12 === undefined) {
    try {
      const o = new Intl.DateTimeFormat(locale, { hour: 'numeric' }).resolvedOptions();
      h12 = o.hour12 ?? (o.hourCycle === 'h12' || o.hourCycle === 'h11');
    } catch {
      h12 = false;
    }
    twelveHour.set(key, h12);
  }
  return h12;
}

/** Wall-clock text of an instant in a zone ('19:05' or '7:05 PM'); the viewer's locale decides 12- or 24-hour. */
export function clockText(at: number, tz: string, locale?: string): string {
  const opts: Intl.DateTimeFormatOptions = usesTwelveHour(locale)
    ? { hour: 'numeric', minute: '2-digit', hour12: true }
    : { hour: '2-digit', minute: '2-digit', hourCycle: 'h23' };
  let text: string;
  try {
    text = new Intl.DateTimeFormat(locale, { ...opts, timeZone: tz }).format(new Date(at));
  } catch {
    text = new Intl.DateTimeFormat(locale, opts).format(new Date(at));
  }
  return text.replace(/\u202f|\u00a0/g, ' ');
}

/** Both local times of one instant. With no partner zone, theirs equals mine. */
export function bothTimes(at: number, myTz: string, theirTz: string | null, locale?: string): {
  mine: string; theirs: string; sameDay: boolean; theirDayOffset: -1 | 0 | 1;
} {
  const mine = clockText(at, myTz, locale);
  if (!theirTz) return { mine, theirs: mine, sameDay: true, theirDayOffset: 0 };
  const off = Math.max(-1, Math.min(1, diff(zoneClock(at, myTz).day, zoneClock(at, theirTz).day))) as -1 | 0 | 1;
  return { mine, theirs: clockText(at, theirTz, locale), sameDay: off === 0, theirDayOffset: off };
}

/** "Europe/Lisbon" → "Lisbon", "America/Argentina/Buenos_Aires" → "Buenos Aires". */
export function zoneCity(tz: string): string {
  const last = tz.split('/').pop() ?? tz;
  return last.replace(/_/g, ' ');
}

/** Every IANA zone the runtime knows, with `first` (the device zone) on top. */
export function zoneChoices(first: string, also: string[] = []): string[] {
  let all: string[] = [];
  try {
    all = (Intl as unknown as { supportedValuesOf?(k: string): string[] }).supportedValuesOf?.('timeZone') ?? [];
  } catch {
    all = [];
  }
  const out: string[] = [];
  for (const z of [first, ...also, ...all]) if (z && !out.includes(z)) out.push(z);
  return out;
}
