// Wall-clock and zone arithmetic (spec 4.1). Events store local days and clock times; instants are derived here.
import { addDays, diffDays, weekdayOf } from '@/kits/us-plan-kit';
import { DEFAULT_DURATION_MIN, type Clock, type LocalDay, type Occ } from '../model';

const MIN = 60_000;
const SMALL_HOURS: Clock = '06:00';
const formats = new Map<string, Intl.DateTimeFormat | null>();

function partsFormat(tz: string): Intl.DateTimeFormat | null {
  let f = formats.get(tz);
  if (f === undefined) {
    try {
      f = new Intl.DateTimeFormat('en-US', {
        timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric',
      });
    } catch {
      f = null; // an unknown zone reads as UTC
    }
    formats.set(tz, f);
  }
  return f;
}

/** How far a zone's wall clock is ahead of UTC at an instant, in ms. */
export function tzOffsetMs(at: number, tz: string): number {
  const f = partsFormat(tz);
  if (!f) return 0;
  const p: Record<string, number> = {};
  for (const { type, value } of f.formatToParts(new Date(at))) if (type !== 'literal') p[type] = Number(value);
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(at / 1000) * 1000;
}

export interface Wall { day: LocalDay; clock: Clock }

/** The wall clock of an instant in a zone. */
export function wallAt(at: number, tz: string): Wall {
  const iso = new Date(at + tzOffsetMs(at, tz)).toISOString();
  return { day: iso.slice(0, 10), clock: iso.slice(11, 16) };
}

/** The instant of a wall clock. A skipped time resolves to the later instant, a repeated one to the earlier. */
export function zonedToInstant(day: LocalDay, clock: Clock, tz: string): number {
  const guess = Date.parse(`${day}T${clock}:00Z`);
  // The offsets in force a day either side of the guess bracket any single transition near it.
  const early = guess - tzOffsetMs(guess - 86_400_000, tz);
  const late = guess - tzOffsetMs(guess + 86_400_000, tz);
  const fits = [early, late].filter((t) => t + tzOffsetMs(t, tz) === guess);
  if (fits.length > 0) return Math.min(...fits);
  return Math.max(early, late);
}

export interface Instants { startAt: number; endAt: number }

/** When an occurrence starts and ends. All-day plans belong to the viewer's own dates. */
export function instantsOf(o: Pick<Occ, 'allDay' | 'day' | 'endDay' | 'start' | 'end' | 'tz'>, viewerTz: string): Instants {
  if (o.allDay || !o.start) {
    return { startAt: zonedToInstant(o.day, '00:00', viewerTz), endAt: zonedToInstant(addDays(o.endDay, 1), '00:00', viewerTz) };
  }
  const tz = o.tz ?? viewerTz;
  const startAt = zonedToInstant(o.day, o.start, tz);
  if (o.end) return { startAt, endAt: Math.max(startAt, zonedToInstant(o.endDay, o.end, tz)) };
  if (o.endDay === o.day) return { startAt, endAt: startAt + DEFAULT_DURATION_MIN * MIN };
  return { startAt, endAt: zonedToInstant(addDays(o.endDay, 1), '00:00', tz) };
}

export const minutesOf = (c: Clock): number => Number(c.slice(0, 2)) * 60 + Number(c.slice(3, 5));
export const clockOf = (min: number): Clock =>
  `${String(Math.floor(min / 60)).padStart(2, '0')}:${String(min % 60).padStart(2, '0')}`;
/** Adds minutes to a clock time, staying on the same day: capped at 23:55. */
export const addClock = (c: Clock, min: number): Clock => clockOf(Math.max(0, Math.min(23 * 60 + 55, minutesOf(c) + min)));

/** Default start of a new timed event: the next full hour today (at most 22:00), otherwise 19:00. */
export function defaultStart(day: LocalDay, today: LocalDay, nowClock: Clock): Clock {
  if (day !== today) return '19:00';
  return clockOf(Math.min(22, Number(nowClock.slice(0, 2)) + 1) * 60);
}

// ── words ──────────────────────────────────────────────────────────────────────────────────────────────────

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];

export const weekdayName = (w: number): string => WEEKDAYS[((w % 7) + 7) % 7];
const dom = (d: LocalDay): number => Number(d.slice(8));
export const monthName = (d: LocalDay): string => MONTHS[Number(d.slice(5, 7)) - 1];

/** "Fri 13 June", with the year when it is not `today`'s. */
export function dayText(d: LocalDay, today?: LocalDay): string {
  const year = today && today.slice(0, 4) !== d.slice(0, 4) ? ` ${d.slice(0, 4)}` : '';
  return `${weekdayName(weekdayOf(d)).slice(0, 3)} ${dom(d)} ${monthName(d)}${year}`;
}
/** "Friday 13 June" for screen readers. */
export const dayLong = (d: LocalDay): string => `${weekdayName(weekdayOf(d))} ${dom(d)} ${monthName(d)}`;
export const monthTitle = (d: LocalDay): string => `${monthName(d)} ${d.slice(0, 4)}`;

/** "Today", "Tomorrow" or "Fri 13 June". */
export function dayWord(d: LocalDay, today: LocalDay): string {
  const n = diffDays(d, today);
  return n === 0 ? 'Today' : n === 1 ? 'Tomorrow' : dayText(d, today);
}

let twelve: boolean | undefined;
/** Does this phone write clock times with am and pm? */
export function phoneIsTwelveHour(): boolean {
  if (twelve === undefined) {
    try {
      const o = new Intl.DateTimeFormat(undefined, { hour: 'numeric' }).resolvedOptions();
      twelve = o.hour12 ?? (o.hourCycle === 'h12' || o.hourCycle === 'h11');
    } catch {
      twelve = false;
    }
  }
  return twelve;
}

/** "7 pm", "7:30 pm", or "19:00" on a 24-hour phone. */
export function clockText(c: Clock, h12 = phoneIsTwelveHour()): string {
  if (!h12) return c;
  const h = Number(c.slice(0, 2));
  const m = c.slice(3, 5);
  return `${h % 12 || 12}${m === '00' ? '' : `:${m}`} ${h < 12 ? 'am' : 'pm'}`;
}

/** "7 to 10 pm", "11 am to 1 pm", "19:00 to 22:00". */
export function rangeText(start: Clock, end: Clock, h12 = phoneIsTwelveHour()): string {
  const a = clockText(start, h12);
  const b = clockText(end, h12);
  const same = h12 && a.slice(-2) === b.slice(-2);
  return `${same ? a.slice(0, -3) : a} to ${b}`;
}

type Timed = Pick<Occ, 'allDay' | 'day' | 'endDay' | 'start' | 'end'>;

/**
 * The last day a plan is drawn on. An evening that runs into the small hours belongs to its evening: a concert until
 * 1 am is not a two-day event.
 */
export function shownUntil(o: Timed): LocalDay {
  const late = !o.allDay && !!o.start && !!o.end && o.end < o.start && o.end <= SMALL_HOURS && o.endDay === addDays(o.day, 1);
  return late ? o.day : o.endDay;
}

/** The days of a plan: "Fri 13 June", "Fri 13 to Sun 15 June". */
export function daysText(o: Pick<Occ, 'day' | 'endDay'>, today: LocalDay): string {
  const day = dayText(o.day, today);
  if (o.endDay <= o.day) return day;
  const sameMonth = o.day.slice(0, 7) === o.endDay.slice(0, 7);
  return `${sameMonth ? day.split(' ').slice(0, 2).join(' ') : day} to ${dayText(o.endDay, today)}`;
}

/** The full "When" line of an occurrence. */
export function whenText(o: Timed, today: LocalDay, h12 = phoneIsTwelveHour()): string {
  const day = dayText(o.day, today);
  if (o.day === shownUntil(o)) {
    if (o.allDay || !o.start) return `${day} · all day`;
    return `${day} · ${o.end ? rangeText(o.start, o.end, h12) : clockText(o.start, h12)}`;
  }
  if (o.allDay || !o.start) return daysText(o, today);
  return `${day}, ${clockText(o.start, h12)} to ${dayText(o.endDay, today)}${o.end ? `, ${clockText(o.end, h12)}` : ''}`;
}

/** The short form used in toasts and digest lines: "Fri 13 June, 7 pm". */
export function shortWhen(o: Timed, today: LocalDay, h12 = phoneIsTwelveHour()): string {
  return `${dayText(o.day, today)}${!o.allDay && o.start ? `, ${clockText(o.start, h12)}` : ''}`;
}

/** The time column of a row: "7 pm", "all day", "day 2 of 5". */
export function rowTime(o: Timed, onDay: LocalDay, h12 = phoneIsTwelveHour()): string {
  if (o.day !== shownUntil(o)) return `day ${diffDays(onDay, o.day) + 1} of ${diffDays(o.endDay, o.day) + 1}`;
  return o.allDay || !o.start ? 'all day' : clockText(o.start, h12);
}

// ── apart line (4.10) ──────────────────────────────────────────────────────────────────────────────────────

export interface ApartCtx {
  apartMode: boolean;
  /** my profile zone, and the zone this phone is in right now */
  myTz: string;
  deviceTz: string;
  partner: { name: string; tz: string } | null;
}

/** "7 pm for you · 1 am for Sam (next day)", or null when both read the same clock. */
export function apartLine(o: Pick<Occ, 'allDay' | 'day' | 'start' | 'tz'>, c: ApartCtx, h12 = phoneIsTwelveHour()): string | null {
  if (o.allDay || !o.start) return null;
  const tz = o.tz ?? c.deviceTz;
  const at = zonedToInstant(o.day, o.start, tz);
  const there = c.partner ? wallAt(at, c.partner.tz) : null;
  const mine = wallAt(at, c.myTz);
  const zonesDiffer = c.apartMode && there !== null && (there.clock !== mine.clock || there.day !== mine.day);
  const here = wallAt(at, c.deviceTz);
  const travelling = here.clock !== o.start || here.day !== o.day;
  if (!zonesDiffer && !travelling) return null;
  const me = travelling ? here : mine;
  const away = me.day === o.day ? '' : me.day > o.day ? ' (next day)' : ' (day before)';
  const you = `${clockText(me.clock, h12)} for you${away}`;
  if (!c.partner || !there) return you;
  const off = there.day === me.day ? '' : there.day > me.day ? ' (next day)' : ' (day before)';
  return `${you} · ${clockText(there.clock, h12)} for ${c.partner.name}${off}`;
}

/** The live tag on a reminder banner: "in 25 min", "in 3 h", "now", "in 2 days". */
export function relativeTag(startAt: number, now: number): string {
  const min = Math.round((startAt - now) / MIN);
  if (min <= 0) return 'now';
  if (min < 60) return `in ${min} min`;
  if (min < 24 * 60) return `in ${Math.round(min / 60)} h`;
  const days = Math.round(min / 1440);
  return days === 1 ? 'in a day' : `in ${days} days`;
}
