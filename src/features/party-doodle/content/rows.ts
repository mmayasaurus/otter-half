// Expands the compact word rows of easy.ts, medium.ts and hard.ts into deck cards.
import type { Card, Topic } from '@/kits/party-deck-kit';
import type { DoodleWord, Tier } from '../logic/types';

export const CATEGORIES = ['things', 'animals', 'food', 'places', 'nature', 'people', 'actions', 'sayings'] as const;
export type Category = (typeof CATEGORIES)[number];

/** [number, word, category, alternates?, topics?] */
export type Row = [n: number, text: string, category: Category, alts?: string[], topics?: Topic[]];

export function expand(prefix: string, tier: Tier, rows: Row[]): Card<DoodleWord>[] {
  return rows.map(([n, text, category, alts, topics]) => ({
    id: `${prefix}-${String(n).padStart(4, '0')}`,
    text,
    tier,
    depth: 1,
    heat: 0,
    category,
    ...(alts?.length ? { alts } : {}),
    ...(topics ? { topics } : {}),
  }));
}
