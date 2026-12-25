// The Almanac's tag vocabulary (6.1). Any domain may tag content with these; nothing else carries meaning here.
import type { SeasonId } from '../types';

const SEASONS = ['spring', 'summer', 'autumn', 'winter'] as const;
const MOODS = [
  'bloom', 'rain', 'new-shoots', 'sun', 'warm-water', 'long-days', 'harvest', 'wind', 'gold-leaves', 'snow', 'cozy',
  'long-nights', 'storm',
] as const;
const TIDES = [
  'small-tide', 'slides', 'petals', 'low-tide', 'beach-treasure', 'tide-pool', 'stars', 'night-sky', 'night-water',
  'glow', 'lanterns',
] as const;
const MOON = ['new-moon', 'full-moon', 'dark-sky', 'moonlight', 'low-low'] as const;
const RAFT = ['raft-day', 'raft-year', 'us'] as const;
const YOURS = ['your-day', 'anniversary', 'birthday', 'celebration'] as const;
const RESERVED = ['apart', 'reunion', 'pack'] as const;

export const ALMANAC_TAGS: readonly string[] = [
  ...SEASONS, ...MOODS, 'weekend', ...TIDES, ...MOON, ...RAFT, ...YOURS, ...RESERVED,
];

const KNOWN: ReadonlySet<string> = new Set(ALMANAC_TAGS);

/** For content lint tests in any domain. */
export function isAlmanacTag(tag: string): boolean {
  return KNOWN.has(tag);
}

/** What each season lends to an ordinary day (soft tags). */
export const SEASON_MOODS: Readonly<Record<SeasonId, readonly string[]>> = {
  spring: ['bloom', 'rain', 'new-shoots'],
  summer: ['sun', 'warm-water', 'long-days'],
  autumn: ['harvest', 'wind', 'gold-leaves'],
  winter: ['snow', 'cozy', 'long-nights', 'storm'],
};
