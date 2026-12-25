// Small tides (4.3): the Friday to Sunday around the nth Saturday of a month, relative to the season.
import { TIDES, TIDE_BY_ID } from '../content/tides';
import type { DayKey, Hemisphere, TideDef } from '../types';
import { addDays, daysInMonth, diffDays, toDayKey, weekday, ymd } from './dates';
import { firstMonthOfSeason } from './seasons';

/** The nth Saturday (1-based) of a calendar month. */
export function nthSaturday(year: number, month: number, n: number): DayKey {
  const first = weekday(toDayKey(year, month, 1));
  const d = 1 + ((6 - first + 7) % 7) + (n - 1) * 7;
  if (n < 1 || d > daysInMonth(year, month)) throw new RangeError(`There is no Saturday number ${n} in ${year}-${month}`);
  return toDayKey(year, month, d);
}

export function tideMonth(tide: Pick<TideDef, 'season' | 'monthInSeason'>, hemisphere: Hemisphere): number {
  return ((firstMonthOfSeason(tide.season, hemisphere) - 1 + tide.monthInSeason) % 12) + 1;
}

/** The window of a tide in the calendar year of its Saturday. Throws on an unknown tide id. */
export function tideWindow(tideId: string, year: number, hemisphere: Hemisphere): { start: DayKey; end: DayKey } {
  const tide = TIDE_BY_ID.get(tideId);
  if (!tide) throw new RangeError(`Unknown small tide "${tideId}"`);
  const saturday = nthSaturday(year, tideMonth(tide, hemisphere), tide.weekend);
  return { start: addDays(saturday, -1), end: addDays(saturday, 1) };
}

export interface TideOccurrence { tide: TideDef; year: number; start: DayKey; end: DayKey }

/** Every tide window that overlaps [from, to], oldest first. */
export function tidesBetween(from: DayKey, to: DayKey, hemisphere: Hemisphere): TideOccurrence[] {
  const out: TideOccurrence[] = [];
  for (let year = ymd(from).y - 1; year <= ymd(to).y + 1; year++) {
    for (const tide of TIDES) {
      const w = tideWindow(tide.id, year, hemisphere);
      if (w.start <= to && w.end >= from) out.push({ tide, year, ...w });
    }
  }
  return out.sort((a, b) => (a.start < b.start ? -1 : a.start > b.start ? 1 : 0));
}

/** The tide that is in on a day, if any (windows never overlap). */
export function tideOn(day: DayKey, hemisphere: Hemisphere): TideOccurrence | null {
  return tidesBetween(day, day, hemisphere)[0] ?? null;
}

/** The tide's line for a day of its window. */
export function tideLine(o: TideOccurrence, day: DayKey): string {
  return o.tide.lines[Math.min(2, Math.max(0, diffDays(day, o.start)))];
}

export function tideById(id: string | null | undefined): TideDef | undefined {
  return id ? TIDE_BY_ID.get(id) : undefined;
}
