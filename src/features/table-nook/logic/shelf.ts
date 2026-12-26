// What stands on the shelf, how it is labelled, filtered and ordered (spec 4.1 and 4.2). Pure.
import type { CatalogEntry } from '@/kits/table-core-kit';
import type { SHELF_TIME_CHIPS } from '../config';

export type TimeChip = (typeof SHELF_TIME_CHIPS)[number];
export type FlavourChip = 'luck' | 'skill' | 'bluff';

export interface ShelfFilter {
  time: TimeChip | null;
  flavour: FlavourChip | null;
  apart: boolean;
  favs: boolean;
}

export interface Favs {
  mine: ReadonlySet<string>;
  theirs: ReadonlySet<string>;
}

export const NO_FILTER: ShelfFilter = { time: null, flavour: null, apart: false, favs: false };

export const FAMILY_LABEL: Record<CatalogEntry['family'], string> = { board: 'Board', hands: 'Cards and tiles', dice: 'Dice' };
export const FLAVOUR_LABEL: Record<CatalogEntry['flavour'], string> = {
  skill: 'Skill', luck: 'Luck', mix: 'Bit of both', bluff: 'Bluff', reflex: 'Fast thumbs',
};
export const APART_LABEL: Record<CatalogEntry['asyncFit'], string> = {
  A: 'Good while apart', B: 'Good while apart', C: 'Best side by side', live: 'Needs you both here',
};

/** The catalog games this build of the app has, in catalog order. */
export const visibleEntries = (catalog: readonly CatalogEntry[], installed: ReadonlySet<string>): CatalogEntry[] =>
  catalog.filter((e) => installed.has(e.id));

export const midMinutes = (e: CatalogEntry): number => (e.minutes[0] + e.minutes[1]) / 2;
export const fitsTime = (e: CatalogEntry, t: TimeChip): boolean => midMinutes(e) <= t;
export const goodApart = (e: CatalogEntry): boolean => e.asyncFit === 'A' || e.asyncFit === 'B';

export function matchesFlavour(e: CatalogEntry, f: FlavourChip): boolean {
  switch (f) {
    case 'luck': return e.flavour === 'luck' || e.flavour === 'mix';
    case 'skill': return e.flavour === 'skill' || e.flavour === 'mix' || e.flavour === 'reflex';
    case 'bluff': return e.flavour === 'bluff' || (e.flavour === 'mix' && e.hidden);
  }
}

export const isFiltered = (f: ShelfFilter): boolean => f.time !== null || f.flavour !== null || f.apart || f.favs;

/** A stored filter from an older or newer version of the app, made whole. */
export function cleanFilter(raw: Partial<ShelfFilter> | null | undefined): ShelfFilter {
  const time = raw?.time;
  const flavour = raw?.flavour;
  return {
    time: time === 10 || time === 20 || time === 40 ? time : null,
    flavour: flavour === 'luck' || flavour === 'skill' || flavour === 'bluff' ? flavour : null,
    apart: raw?.apart === true,
    favs: raw?.favs === true,
  };
}

export function filterShelf(entries: readonly CatalogEntry[], f: ShelfFilter, favs: Favs): CatalogEntry[] {
  return entries.filter(
    (e) =>
      (f.time === null || fitsTime(e, f.time)) &&
      (f.flavour === null || matchesFlavour(e, f.flavour)) &&
      (!f.apart || goodApart(e)) &&
      (!f.favs || favs.mine.has(e.id) || favs.theirs.has(e.id)),
  );
}

/** Both hearted, then mine, then the rest; catalog order inside each group. Whose move it is never matters here. */
export function sortShelf(entries: readonly CatalogEntry[], favs: Favs): CatalogEntry[] {
  const rank = (e: CatalogEntry): number => (favs.mine.has(e.id) ? (favs.theirs.has(e.id) ? 0 : 1) : 2);
  return entries.map((e, i) => ({ e, i, r: rank(e) })).sort((a, b) => a.r - b.r || a.i - b.i).map((x) => x.e);
}

/** '5–10 min', or '5 min' when both ends are the same. */
export const minutesText = ([lo, hi]: [number, number]): string => (lo === hi ? `${lo} min` : `${lo}–${hi} min`);
