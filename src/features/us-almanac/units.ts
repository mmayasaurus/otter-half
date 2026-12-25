// The counter: one stretch of days, told six ways (spec 4.2).
import type { LocalDay } from '@/kits/us-common-kit';
import { addMonths, addYears, diff, ord, weekday } from './days';
import { figure, longDay, plural } from './words';

export const UNITS = ['days', 'weeks', 'months', 'years', 'weekends', 'moons'] as const;
export type AlmanacUnit = (typeof UNITS)[number];

/** What the "Show as…" menu calls each unit. */
export const UNIT_LABELS: Record<AlmanacUnit, string> = {
  days: 'Days',
  weeks: 'Weeks',
  months: 'Months',
  years: 'Years',
  weekends: 'Weekends',
  moons: 'Full moons',
};

/** A stored value from another version reads as days. */
export function asUnit(value: unknown): AlmanacUnit {
  return UNITS.find((unit) => unit === value) ?? 'days';
}

export function nextUnit(unit: AlmanacUnit): AlmanacUnit {
  return UNITS[(UNITS.indexOf(unit) + 1) % UNITS.length];
}

/** Saturdays on or after `since` whose Sunday has begun by `today`. */
export function weekendsBetween(since: LocalDay, today: LocalDay): number {
  const from = ord(since);
  const to = ord(today) - 1;
  const first = from + ((6 - weekday(since) + 7) % 7);
  return first > to ? 0 : Math.floor((to - first) / 7) + 1;
}

const MEAN_FULL_MOON = 10977.36296; // 21 January 2000, in days since 1970
const LUNATION = 29.530588853;

/** Mean full moons between noon on `since` and noon on `today`. A flourish, not an ephemeris. */
export function moonsBetween(since: LocalDay, today: LocalDay): number {
  const phase = (day: LocalDay): number => Math.floor((ord(day) + 0.5 - MEAN_FULL_MOON) / LUNATION);
  return Math.max(0, phase(today) - phase(since));
}

/** The most whole steps that fit, and the days left over. */
function split(since: LocalDay, today: LocalDay, step: (day: LocalDay, n: number) => LocalDay, guess: number): [whole: number, rest: number] {
  let whole = Math.max(0, guess);
  while (step(since, whole + 1) <= today) whole += 1;
  while (whole > 0 && step(since, whole) > today) whole -= 1;
  return [whole, diff(step(since, whole), today)];
}

/** Whole units and leftover days, before any wording. */
export function quantities(unit: AlmanacUnit, since: LocalDay, today: LocalDay): [whole: number, rest: number] {
  const n = Math.max(0, diff(since, today));
  if (n === 0) return [0, 0];
  switch (unit) {
    case 'days':
      return [n, 0];
    case 'weeks':
      return [Math.floor(n / 7), n % 7];
    case 'months':
      return split(since, today, addMonths, Math.floor(n / 31));
    case 'years':
      return split(since, today, addYears, Math.floor(n / 366));
    case 'weekends':
      return [weekendsBetween(since, today), 0];
    case 'moons':
      return [moonsBetween(since, today), 0];
  }
}

export interface UnitView {
  big: string;
  caption: string;
  /** The whole sentence, for screen readers. */
  spoken: string;
}

export function unitView(unit: AlmanacUnit, since: LocalDay, today: LocalDay): UnitView {
  const view = (big: string, caption: string): UnitView => ({ big, caption, spoken: `${big} ${caption}, since ${longDay(since)}` });
  if (diff(since, today) <= 0) return view('Day one', 'of you two');

  const [whole, rest] = quantities(unit, since, today);
  if (unit === 'weekends') return whole === 0 ? view('Soon', 'your first weekend is ahead') : view(figure(whole), `${plural(whole, 'weekend')} together`);
  if (unit === 'moons') return whole === 0 ? view('Soon', 'your first full moon is ahead') : view(figure(whole), `${plural(whole, 'full moon')} together`);
  if (unit === 'days' || whole === 0) {
    const days = unit === 'days' ? whole : rest;
    return view(figure(days), `${plural(days, 'day')} together`);
  }
  const word = plural(whole, unit.slice(0, -1));
  return view(figure(whole), rest === 0 ? `${word} together` : `${word} and ${figure(rest)} ${plural(rest, 'day')} together`);
}
