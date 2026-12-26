import type { Card, Mood, Topic } from '@/kits/party-deck-kit';
import type { Phrase, Tier } from '../logic/types';

export type CategoryId = 'everyday' | 'idioms' | 'places' | 'food' | 'feelings' | 'us';
export interface Row {
  id: string; text: string; category: CategoryId; eg: string[]; alts?: string[]; ban?: string[]; topics?: Topic[];
}

const MOOD: Record<CategoryId, Mood> = {
  everyday: 'silly', idioms: 'playful', places: 'adventurous', food: 'cozy', feelings: 'reflective', us: 'romantic',
};

/** Fills in what all phrases of a pack share. */
export const phrases = (tier: Tier, rows: Row[]): Card<Phrase>[] =>
  rows.map((r) => ({ ...r, tier, depth: 1, heat: 0, mood: [MOOD[r.category]], minutes: 1 }));
