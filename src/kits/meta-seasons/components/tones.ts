// Which semantic tone each season, path, tide and kind of day wears.
import type { Tone } from '@/core/ui';
import { pathById } from '../content/paths';
import type { AlmanacEntry, SeasonId, YourDay } from '../types';

export const SEASON_TONE: Readonly<Record<SeasonId, Tone>> = {
  spring: 'primary', summer: 'accent', autumn: 'play', winter: 'cove',
};
export const DAY_TONE: Readonly<Record<YourDay['kind'], Tone>> = { anniversary: 'accent', birthday: 'shell', custom: 'primary' };

export const pathTone = (pathId: string): Tone => SEASON_TONE[pathById(pathId)?.season ?? 'winter'];

export function entryTone(e: Pick<AlmanacEntry, 'kind' | 'tags'>): Tone {
  switch (e.kind) {
    case 'your-day':
      return e.tags.includes('anniversary') ? 'accent' : e.tags.includes('birthday') ? 'shell' : 'primary';
    case 'raft-day':
      return 'together';
    case 'moon':
      return 'pearl';
    default:
      return 'cove';
  }
}
