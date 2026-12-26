// Small-tide gifts and the catalog window (4.13). Pure derivations.
import { ITEM_BY_REF } from '../content/paths';
import { TIDES } from '../content/tides';
import { addDays, ymd } from '../calendar/dates';
import { tideWindow } from '../calendar/tides';
import type { Core } from '../core';
import { type ClaimDoc, COLL, MARK, type MarkDoc, tideClaimId, type WashedDoc } from '../docs';
import type { DayKey, Hemisphere, RewardKey, TideDef } from '../types';

export const TIDE_RETURN_KEY = 'milestone.both.shells-30' as const;

export interface TideGift {
  tide: TideDef;
  claimId: string;
  kind: 'tide' | 'tide-return';
  /** Only a later year pays through the economy; the first gift is the item itself. */
  key?: RewardKey;
  year: number;
  itemRef?: string;
  /** The day it washed up. */
  day: DayKey;
}

/** Washed-up gifts nobody has opened yet: the item the first time, shells in a later year. Oldest first. */
export function openTideGifts(washed: readonly WashedDoc[], claims: ReadonlyMap<string, ClaimDoc>): TideGift[] {
  const out: TideGift[] = [];
  for (const tide of TIDES) {
    const years = washed.filter((w) => w.tideId === tide.id).sort((a, b) => a.year - b.year);
    if (years.length === 0) continue;
    const first = claims.get(tideClaimId(tide.id));
    if (!first) {
      const w = years[0];
      out.push({
        tide, claimId: tideClaimId(tide.id), kind: 'tide', year: w.year,
        itemRef: tide.gift.itemRef, day: w.day,
      });
      continue;
    }
    for (const w of years) {
      if (w.year <= (first.year ?? 0) || claims.has(tideClaimId(tide.id, w.year))) continue;
      out.push({
        tide, claimId: tideClaimId(tide.id, w.year), kind: 'tide-return', key: TIDE_RETURN_KEY, year: w.year, day: w.day,
      });
    }
  }
  return out.sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : 0));
}

export const CATALOG_AFTER_DAYS = 30;

/** The first window of a tide that ended on or after the day the Raft was made. */
export function firstWindowFor(tideId: string, raftCreatedDay: DayKey, hemisphere: Hemisphere): { start: DayKey; end: DayKey } {
  for (let year = ymd(raftCreatedDay).y - 1; ; year++) {
    const w = tideWindow(tideId, year, hemisphere);
    if (w.end >= raftCreatedDay) return w;
  }
}

/** 'catalog' from the thirtieth day after that first window, for good. Path items are never sold. */
export function catalogStatusOn(
  itemRef: string, day: DayKey, raftCreatedDay: DayKey | null, hemisphere: Hemisphere,
): 'gift-only' | 'catalog' | 'not-almanac' {
  const item = ITEM_BY_REF.get(itemRef);
  if (!item) return 'not-almanac';
  if (item.source !== 'tide' || !raftCreatedDay) return 'gift-only';
  const tide = TIDES.find((t) => t.gift.itemRef === itemRef)!;
  return day >= addDays(firstWindowFor(tide.id, raftCreatedDay, hemisphere).end, CATALOG_AFTER_DAYS) ? 'catalog' : 'gift-only';
}

/** The same for a Raft: once an item was on sale (its mark), another hemisphere never takes it off again. */
export function catalogStatusFor(core: Core, itemRef: string, day: DayKey): ReturnType<typeof catalogStatusOn> {
  const { people, settings } = core.snap();
  const { localDay } = core.ports();
  const tide = TIDES.find((d) => d.gift.itemRef === itemRef);
  const mark = tide && core.data.get<MarkDoc>(COLL.marks, MARK.catalog(tide.id))?.data;
  if (mark && localDay(undefined, mark.at) <= day) return 'catalog';
  return catalogStatusOn(itemRef, day, people.createdAt === null ? null : localDay(undefined, people.createdAt), settings.hemisphere);
}
