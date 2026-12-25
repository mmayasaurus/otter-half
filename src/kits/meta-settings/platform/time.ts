// Dates and clock times as the Locker shows them. Validity is always a clock time, holds and grace periods are
// dates; nothing here ever counts down.
import { dateLabel, timeLabel } from '@/core/copy';
import type { DayKey } from '../types';

export const DAY_MS = 86_400_000;

/** The calendar day a moment falls on, on this phone. */
export function localDayOf(ms: number): DayKey {
  const d = new Date(ms);
  const two = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
}

/** '3 May' (with the year once it is not this one). */
export const shortDate = (ms: number): string => dateLabel(localDayOf(ms), 'short');
/** '3 May 2026' */
export const longDate = (ms: number): string => dateLabel(localDayOf(ms), 'long');
/** '14:30' or '2:30 pm', as the phone is set. */
export const clockTime = (ms: number): string => timeLabel(new Date(ms));

/** 'Friday 8 May' */
export function weekdayDate(ms: number): string {
  return new Date(ms).toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long' });
}

/** 'HH:MM' → a clock time in the phone's own format. */
export function clockOf(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number);
  const d = new Date();
  d.setHours(h, m, 0, 0);
  return timeLabel(d);
}

/** A calendar day → 'Friday' within the next six days, else a date. */
export function weekdayOf(day: DayKey): string {
  const [y, m, d] = day.split('-').map(Number);
  const at = new Date(y, m - 1, d);
  const ahead = (at.getTime() - new Date().setHours(0, 0, 0, 0)) / DAY_MS;
  return ahead < 6.5 ? at.toLocaleDateString(undefined, { weekday: 'long' }) : dateLabel(day, 'short');
}

/** A calendar day → 'Friday 8 May' */
export function weekdayDateOf(day: DayKey): string {
  const [y, m, d] = day.split('-').map(Number);
  return weekdayDate(new Date(y, m - 1, d).getTime());
}
