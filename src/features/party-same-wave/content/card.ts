// The compact row format of the line files: number, category, left end, right end, extras.
import type { Card, Mood, Need, Topic } from '@/kits/party-deck-kit';
import type { Ends } from '../logic/types';

export type PairCard = Card<Ends>;
export const PAIR_CATEGORIES = ['food', 'home', 'outdoors', 'culture', 'people', 'time', 'feelings', 'plans', 'objects', 'absurd'] as const;
export type PairCategory = (typeof PAIR_CATEGORIES)[number];
export interface Extra { depth?: 1 | 2; topics?: Topic[]; needs?: Need[]; mood?: Mood[] }
export type Row = [n: number, category: PairCategory, left: string, right: string, extra?: Extra];

export function toPairs(prefix: string, rows: readonly Row[], mood: Mood[]): PairCard[] {
  return rows.map(([n, category, left, right, x = {}]) => ({
    id: `${prefix}-${String(n).padStart(4, '0')}`,
    category, left, right, depth: x.depth ?? 1, heat: 0, mood: x.mood ?? mood, minutes: 1,
    ...(x.topics ? { topics: x.topics } : {}),
    ...(x.needs ? { needs: x.needs } : {}),
  }));
}
