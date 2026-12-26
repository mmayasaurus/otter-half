// Dates and times as this module says them.
import { now } from '@/core/sdk';
import { calendarDayDiff, formatClock } from '@/core/ui';
import { SEAL_MS } from '../logic/rounds';
import { addDays, mondayOf } from '../logic/weeks';
import type { LocalDay, Round } from '../types';

const utc = (d: LocalDay): Date => new Date(`${d}T12:00:00Z`);
const say = (d: LocalDay, options: Intl.DateTimeFormatOptions): string => utc(d).toLocaleDateString('en-GB', { ...options, timeZone: 'UTC' });
export const monthName = (month: string, year = false): string => say(`${month}-01`, { month: 'long', ...(year ? { year: 'numeric' } : {}) });
/** 2026-02-01 was a Sunday. */
export const weekdayName = (wd: number, style: 'long' | 'short' = 'long'): string => say(addDays('2026-02-01', wd), { weekday: style });
export const dayName = (d: LocalDay): string => say(d, { weekday: 'long', day: 'numeric' });

/** '21 to 27 December', '28 December to 3 January' */
export function weekRange(round: Round): string {
  const from = mondayOf(round);
  const to = addDays(from, 6);
  const end = say(to, { day: 'numeric', month: 'long' });
  return from.slice(0, 7) === to.slice(0, 7) ? `${say(from, { day: 'numeric' })} to ${end}` : `${say(from, { day: 'numeric', month: 'long' })} to ${end}`;
}
/** When my sealed set opens by itself: '14:05 tomorrow', or null once that moment has passed without a connection. */
export function opensAt(at: number): string | null {
  const due = at + SEAL_MS;
  if (due <= now()) return null;
  return `${formatClock(due)} ${calendarDayDiff(due, now()) > 0 ? 'tomorrow' : 'today'}`;
}
/** The first day of the week where this phone lives; Monday when it does not say. */
export function firstWeekday(): number {
  try {
    const locale = new Intl.Locale(navigator.language) as Intl.Locale & { getWeekInfo?(): { firstDay: number }; weekInfo?: { firstDay: number } };
    return ((locale.getWeekInfo?.() ?? locale.weekInfo)?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}
