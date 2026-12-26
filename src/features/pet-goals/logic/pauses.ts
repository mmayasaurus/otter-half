// When a goal was paused, and what that means for its string and its rhythm. The kit's goal only remembers when it
// comes back (`pausedUntil`), so Forage keeps the first day as well. Without it, every day before a pause would read
// as a pause, and one "Not today" would wash out a month of dives. Pure.
import type { CareEntry, CareItem } from '@/kits/pet-cove-kit';
import { addDays, dayRange } from './dates';
import type { LocalDay } from './dates';
import { entriesFor, idsOf, isResting } from './today';

export interface Pause {
  itemId: string;
  /** the first day off the tide */
  from: LocalDay;
  /** the day it is back */
  until: LocalDay;
  /** "Not today": an ordinary open day on the string, not a resting one */
  aside?: true;
}

/** One document per goal and first day, so the same pause made on two phones is one pause. */
export const pauseId = (p: Pick<Pause, 'itemId' | 'from'>): string => `${p.itemId}.${p.from}`;

/** Pauses older than this no longer touch the rhythm (it looks back 120 days). */
export const PAUSE_KEEP_DAYS = 130;

export const pausesOf = (item: CareItem, all: readonly Pause[]): Pause[] => {
  const ids = new Set(idsOf(item));
  return all.filter((p) => ids.has(p.itemId));
};

/** What ending every current pause of a goal today comes down to: shortened to the days it lasted, or gone. */
export function endedPauses(item: CareItem, all: readonly Pause[], today: LocalDay): { drop: Pause[]; shorten: Pause[] } {
  const open = pausesOf(item, all).filter((p) => p.until > today);
  return { drop: open.filter((p) => p.from >= today), shorten: open.filter((p) => p.from < today) };
}

export interface QuietDays {
  /** drawn as resting on the string */
  resting: ReadonlySet<LocalDay>;
  /** held out of the rhythm: a pause costs nothing, and a dive during one still counts */
  held: ReadonlySet<LocalDay>;
}

/** Low Tide days plus the days this goal itself was off the tide, up to today. */
export function quietDays(item: CareItem, entries: readonly CareEntry[], pauses: readonly Pause[], lowTide: ReadonlySet<LocalDay>, today: LocalDay): QuietDays {
  const resting = new Set(lowTide);
  const held = new Set(lowTide);
  const done = new Set(entriesFor(item, entries).map((e) => e.confirmsDay ?? e.day));
  const add = (day: LocalDay, rest: boolean): void => {
    if (rest) resting.add(day);
    if (!done.has(day)) held.add(day);
  };
  const own = pausesOf(item, pauses);
  for (const p of own) {
    const last = addDays(p.until, -1);
    for (const day of dayRange(p.from, last < today ? last : today)) add(day, !p.aside);
  }
  // Paused by something other than Forage: all that is known for certain is today.
  if (item.pausedUntil && item.pausedUntil > today && !own.some((p) => p.from <= today && p.until > today)) add(today, isResting(item, today));
  return { resting, held };
}
