import { describe, expect, it } from 'vitest';
import { getItem } from '@/kits/pet-goods-kit';
import { COPY, KIND_WORD, RARITY_WORD, SOURCE_HINT, TABLE_NAMES, shortDate, sourceHint, stallDate } from './copy';
import { DAILY_LINES, REACTIONS } from './lines';

/** Every string of the module; functions are called with sample words. */
function words(value: unknown): string[] {
  if (typeof value === 'string') return [value];
  if (typeof value === 'function') return words((value as (...a: unknown[]) => unknown)('Robin', 'shells'));
  if (value && typeof value === 'object') return Object.values(value).flatMap(words);
  return [];
}
const ALL = words([COPY, KIND_WORD, RARITY_WORD, SOURCE_HINT, TABLE_NAMES, DAILY_LINES, REACTIONS]);
const BANNED = [
  'streak', 'missed', 'failed', 'lapsed', 'forgot', 'overdue', 'lonely', 'sad otter', 'come back', 'should', 'must', 'pet',
  'last chance', 'hurry', 'only today', 'sale', '% off', 'ends',
];

describe('copy', () => {
  it('has something to check', () => {
    expect(ALL.length).toBeGreaterThan(140);
  });
  it.each(BANNED)('never says "%s"', (phrase) => {
    const pattern = new RegExp(`(^|[^a-z])${phrase.replace(/[^a-z ]/g, '\\$&')}($|[^a-z])`, 'i');
    expect(ALL.filter((t) => pattern.test(t))).toEqual([]);
  });
  it('writes dates out in full', () => {
    expect(stallDate('2027-01-14')).toBe('Thursday 14 January');
    expect(shortDate('2026-12-03')).toBe('3 December');
  });
  it('says where unsold things come from', () => {
    expect(sourceHint(getItem('keep-smooth-pebble') ?? { id: 'x', kind: 'keepsake', name: 'X', blurb: '', rarity: 'common', sources: ['starter'] })).toMatch(/\.$/);
    expect(sourceHint({ id: 'x', kind: 'keepsake', name: 'X', blurb: '', rarity: 'common', sources: ['voyage'] })).toBe('Found on voyages.');
    expect(sourceHint({ id: 'x', kind: 'keepsake', name: 'X', blurb: '', rarity: 'common', sources: [] })).toBe(COPY.item.unsold);
  });
});
