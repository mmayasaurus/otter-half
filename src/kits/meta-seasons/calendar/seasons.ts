// Seasons, hemisphere and names (4.2). Meteorological seasons: whole months.
import type { DayKey, Hemisphere, SeasonId, SeasonNames } from '../types';
import { ymd } from './dates';

export const SEASON_ORDER: readonly SeasonId[] = ['spring', 'summer', 'autumn', 'winter'];

/** First month (1-12) of each season in the north; the south is six months on. */
const NORTH_FIRST: Record<SeasonId, number> = { spring: 3, summer: 6, autumn: 9, winter: 12 };

export function firstMonthOfSeason(season: SeasonId, hemisphere: Hemisphere): number {
  const north = NORTH_FIRST[season];
  return hemisphere === 'north' ? north : ((north + 5) % 12) + 1;
}

function seasonOfMonth(month: number, hemisphere: Hemisphere): SeasonId {
  const m = hemisphere === 'north' ? month : ((month + 5) % 12) + 1;
  if (m >= 3 && m <= 5) return 'spring';
  if (m >= 6 && m <= 8) return 'summer';
  if (m >= 9 && m <= 11) return 'autumn';
  return 'winter';
}

export function seasonOn(day: DayKey, hemisphere: Hemisphere): SeasonId {
  return seasonOfMonth(ymd(day).m, hemisphere);
}

/** Season plus the calendar year of the season's first month. North, 14 January 2027: 'winter-2026'. */
export function seasonKeyOn(day: DayKey, hemisphere: Hemisphere): string {
  const { y, m } = ymd(day);
  const season = seasonOfMonth(m, hemisphere);
  const first = firstMonthOfSeason(season, hemisphere);
  return `${season}-${m < first ? y - 1 : y}`;
}

/** The first day of the season that `day` belongs to. */
export function seasonStartOn(day: DayKey, hemisphere: Hemisphere): DayKey {
  const { y, m } = ymd(day);
  const first = firstMonthOfSeason(seasonOfMonth(m, hemisphere), hemisphere);
  return `${String(m < first ? y - 1 : y).padStart(4, '0')}-${String(first).padStart(2, '0')}-01`;
}

const NATURE: Record<SeasonId, string> = { spring: 'Spring', summer: 'Summer', autumn: 'Autumn', winter: 'Winter' };
const COVE: Record<SeasonId, string> = { spring: 'Welling', summer: 'Longlight', autumn: 'Gathering', winter: 'Stormlight' };

export function seasonLabel(season: SeasonId, names: SeasonNames): string {
  return (names === 'cove' ? COVE : NATURE)[season];
}

export function oppositeSeason(season: SeasonId): SeasonId {
  return SEASON_ORDER[(SEASON_ORDER.indexOf(season) + 2) % 4];
}

const SOUTH_ZONES = new Set([
  'Pacific/Auckland', 'Pacific/Chatham', 'Pacific/Fiji', 'Pacific/Tongatapu', 'Pacific/Apia', 'Pacific/Noumea',
  'Pacific/Port_Moresby', 'Pacific/Tahiti', 'Pacific/Rarotonga', 'America/Sao_Paulo', 'America/Buenos_Aires',
  'America/Montevideo', 'America/Santiago', 'America/Asuncion', 'America/La_Paz', 'America/Lima',
  'Africa/Johannesburg', 'Africa/Maputo', 'Africa/Harare', 'Africa/Windhoek', 'Africa/Gaborone', 'Africa/Lusaka',
  'Africa/Maseru', 'Africa/Mbabane', 'Indian/Mauritius', 'Indian/Reunion', 'Indian/Antananarivo',
]);

/** A guess from the IANA zone, labelled as a guess wherever it is shown. */
export function guessHemisphere(timeZone: string): Hemisphere {
  if (typeof timeZone !== 'string') return 'north';
  if (timeZone.startsWith('Australia/') || timeZone.startsWith('Antarctica/')) return 'south';
  if (timeZone.startsWith('America/Argentina/')) return 'south';
  return SOUTH_ZONES.has(timeZone) ? 'south' : 'north';
}

/** The device's zone, or '' where the engine cannot say. */
export function deviceTimeZone(): string {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone ?? '';
  } catch {
    return '';
  }
}
