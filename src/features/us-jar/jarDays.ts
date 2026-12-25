// Jar-day calendar rules (spec 4.3, 4.4). Pure: labels in, labels out, counted through Date.UTC.
import type { LocalDay, ThanksView } from '@/kits/us-common-kit';

export type Weekday = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** 0 = Sunday, like `profile.jarDay`. */
export const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'] as const;

const DAY_MS = 86_400_000;

function numberOf(d: LocalDay): number {
  return Math.round(Date.UTC(Number(d.slice(0, 4)), Number(d.slice(5, 7)) - 1, Number(d.slice(8, 10))) / DAY_MS);
}
function labelOf(n: number): LocalDay {
  return new Date(n * DAY_MS).toISOString().slice(0, 10);
}

/** A real calendar date written 'YYYY-MM-DD'. */
export function isDayLabel(value: string): boolean {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) && Number.isFinite(numberOf(value)) && labelOf(numberOf(value)) === value;
}

/** 0 Sunday … 6 Saturday. */
export function weekdayOf(d: LocalDay): Weekday {
  return ((((numberOf(d) + 4) % 7) + 7) % 7) as Weekday; // 1970-01-01 was a Thursday
}

export const isJarDay = (today: LocalDay, jarDay: number): boolean => weekdayOf(today) === jarDay;

/** The first day on or after today with that weekday: the same rule the kit uses for a held note's `openDay`. */
export function nextJarDay(today: LocalDay, jarDay: number): LocalDay {
  return labelOf(numberOf(today) + ((jarDay - weekdayOf(today) + 7) % 7));
}

/** The most recent day on or before today with that weekday. */
export function lastJarDay(today: LocalDay, jarDay: number): LocalDay {
  return labelOf(numberOf(today) - ((weekdayOf(today) - jarDay + 7) % 7));
}

/**
 * Which pour is on right now: today on jar day, otherwise the latest jar day that still has a due note for
 * either partner, or null when there is nothing to catch up on.
 */
export function currentPourDay(today: LocalDay, jarDay: number, all: readonly ThanksView[]): LocalDay | null {
  if (isJarDay(today, jarDay)) return today;
  let latest: LocalDay | null = null;
  for (const t of all) {
    if (t.openedAt || t.kind !== 'note' || !t.holdForJarDay || !t.openDay || t.openDay > today) continue;
    if (!latest || t.openDay > latest) latest = t.openDay;
  }
  return latest;
}

/** A pour can be visited from one day ahead of my calendar (a partner further east) to 35 days behind it. */
export function isPourDay(d: string, today: LocalDay): boolean {
  if (!isDayLabel(d)) return false;
  const behind = numberOf(today) - numberOf(d);
  return behind >= -1 && behind <= 35;
}
