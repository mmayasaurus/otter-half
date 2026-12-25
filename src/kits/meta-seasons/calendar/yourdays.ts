// Your Days and the preparation window (4.6). Pure.
import type { DayKey, MemberId, YourDay } from '../types';
import { addDays, diffDays, isLeapYear, toDayKey, ymd } from './dates';

export const YOUR_DAYS_MAX = 6 as const;
export const LABEL_MAX = 24;
export const PREP_DAYS = 7;

/** Does this Your Day fall on `day`? 29 February is observed on 28 February in years without one. */
export function yourDayOn(day: DayKey, d: Pick<YourDay, 'month' | 'day'>): boolean {
  const t = ymd(day);
  if (t.m !== d.month) return false;
  if (t.d === d.day) return true;
  return d.month === 2 && d.day === 29 && t.d === 28 && !isLeapYear(t.y);
}

function occurrenceIn(year: number, d: Pick<YourDay, 'month' | 'day'>): DayKey {
  if (d.month === 2 && d.day === 29 && !isLeapYear(year)) return toDayKey(year, 2, 28);
  return toDayKey(year, d.month, d.day);
}

/** The next date this day falls on, counting `from` itself. */
export function nextOccurrence(d: Pick<YourDay, 'month' | 'day'>, from: DayKey): DayKey {
  const { y } = ymd(from);
  const thisYear = occurrenceIn(y, d);
  return thisYear >= from ? thisYear : occurrenceIn(y + 1, d);
}

/** The count shown on a date when `year` is set ("5 years"); null when unknown or below 1. */
export function yearsOn(date: DayKey, d: Pick<YourDay, 'year'>): number | null {
  if (typeof d.year !== 'number') return null;
  const n = ymd(date).y - d.year;
  return n >= 1 ? n : null;
}

export function maxDayOfMonth(month: number): number {
  if (month === 2) return 29;
  return month === 4 || month === 6 || month === 9 || month === 11 ? 30 : 31;
}

export function validateYourDay(d: Partial<Omit<YourDay, 'id'>>, thisYear: number): boolean {
  const label = typeof d.label === 'string' ? d.label.trim() : '';
  if (label.length < 1 || label.length > LABEL_MAX) return false;
  if (!Number.isInteger(d.month) || (d.month as number) < 1 || (d.month as number) > 12) return false;
  if (!Number.isInteger(d.day) || (d.day as number) < 1 || (d.day as number) > maxDayOfMonth(d.month as number)) return false;
  if (d.year !== undefined && (!Number.isInteger(d.year) || d.year < 1900 || d.year > thisYear)) return false;
  if (d.kind !== 'anniversary' && d.kind !== 'birthday' && d.kind !== 'custom') return false;
  return true;
}

/** Anniversaries are always 'both'; everything else defaults to 'both'. */
export function normaliseHonours(d: Pick<YourDay, 'kind' | 'honours'>): MemberId | 'both' {
  if (d.kind === 'anniversary') return 'both';
  return d.honours ?? 'both';
}

const KIND_ORDER: Record<YourDay['kind'], number> = { anniversary: 0, birthday: 1, custom: 2 };

/** Headline order for several Your Days on one date: anniversary, birthday, custom, then label. */
export function sortForHeadline(days: readonly YourDay[]): YourDay[] {
  return [...days].sort((a, b) => KIND_ORDER[a.kind] - KIND_ORDER[b.kind] || a.label.localeCompare(b.label));
}

export function sortByNext(days: readonly YourDay[], from: DayKey): YourDay[] {
  return [...days].sort(
    (a, b) => diffDays(nextOccurrence(a, from), nextOccurrence(b, from)) || a.label.localeCompare(b.label),
  );
}

/** Do I prepare for this day? For 'both' each partner does; a day that honours me has no card on my phone. */
export function isPreparer(d: Pick<YourDay, 'kind' | 'honours'>, me: MemberId): boolean {
  const honours = normaliseHonours(d);
  return honours === 'both' || honours !== me;
}

/** The date I am preparing for when `today` lies in [date - 7, date - 1] of the next occurrence, else null. */
export function prepDateFor(d: Pick<YourDay, 'month' | 'day'>, today: DayKey): DayKey | null {
  const date = nextOccurrence(d, today);
  const ahead = diffDays(date, today);
  return ahead >= 1 && ahead <= PREP_DAYS ? date : null;
}

export function prepWindow(date: DayKey): { from: DayKey; to: DayKey } {
  return { from: addDays(date, -PREP_DAYS), to: addDays(date, -1) };
}
