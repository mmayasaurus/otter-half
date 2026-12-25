// The seven crates as pure functions (spec 4.7).
import { CRATES, actionLink } from '../content/crates';
import type { Crate, DayKey, MemberId } from '../types';

export interface JourneyInput {
  journeyDay: number;
  today: DayKey;
  me: MemberId;
  /** crate id → members who opened it. */
  opened: ReadonlyMap<string, readonly MemberId[]>;
  lastSpotlightDay?: DayKey;
  features: ReadonlySet<string>;
}

/** Whole local days since the Raft was created, never negative (partners in two time zones may differ by one). */
export function journeyDayOf(startDay: DayKey, today: DayKey, diff: (a: DayKey, b: DayKey) => number): number {
  return Math.max(0, diff(today, startDay));
}

export function deriveCrates(i: JourneyInput): Crate[] {
  const mine = (id: string): boolean => (i.opened.get(id) ?? []).includes(i.me);
  const spotlight = i.lastSpotlightDay === i.today
    ? undefined
    : CRATES.find((c) => c.day <= i.journeyDay && !mine(c.id))?.id;
  return CRATES.map((c) => {
    const openedBy = [...new Set(i.opened.get(c.id) ?? [])];
    return {
      day: c.day, id: c.id, title: c.title, link: actionLink(c.actions[0], i.features), openedBy,
      ready: c.day <= i.journeyDay,
      spotlight: c.id === spotlight,
      paired: openedBy.length >= 2,
    };
  });
}

export type CratesView = 'day-zero' | 'spotlight' | 'today-done' | 'caught-up' | 'all-open' | 'hidden';
export const CRATES_HIDE_AFTER = 21;

export function cratesView(i: {
  crates: readonly Crate[]; me: MemberId; journeyDay: number; today: DayKey; lastSpotlightDay?: DayKey; allOpenDay?: DayKey;
}): CratesView {
  const openedByMe = i.crates.filter((c) => c.openedBy.includes(i.me)).length;
  if (openedByMe === i.crates.length) return i.allOpenDay === i.today ? 'all-open' : 'hidden';
  if (i.journeyDay > CRATES_HIDE_AFTER) return 'hidden';
  if (i.crates.some((c) => c.spotlight)) return 'spotlight';
  if (i.lastSpotlightDay === i.today) return 'today-done';
  return i.journeyDay === 0 && openedByMe === 0 ? 'day-zero' : 'caught-up';
}

/** The day of the next unopened crate that is not ready yet. */
export function nextReadyDay(crates: readonly Crate[], me: MemberId): number | undefined {
  return crates.find((c) => !c.ready && !c.openedBy.includes(me))?.day;
}

export const KEY_BANNER_FROM = 3;
export function keyBannerDue(i: {
  available: boolean; saved: boolean; dismissed: boolean; journeyDay: number; iosTab: boolean;
}): boolean {
  return i.available && !i.saved && !i.dismissed && i.journeyDay >= (i.iosTab ? 0 : KEY_BANNER_FROM);
}
