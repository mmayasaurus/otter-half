// The compact row format of the dilemma files: number, category, depth, option a, option b, extras.
import type { Card, Mood, Need, Setting, Topic } from '@/kits/party-deck-kit';
import type { Dilemma } from '../logic/types';

export type DilemmaCard = Card<Dilemma>;
export const CATEGORIES = ['food', 'home', 'time', 'travel', 'play', 'powers', 'people', 'us', 'nature', 'odd'] as const;
export type Category = (typeof CATEGORIES)[number];

export interface Extra {
  lead?: string; heat?: 0 | 1; topics?: Topic[]; needs?: Need[]; setting?: Setting; mood?: Mood[]; minutes?: 1 | 3 | 10;
  /** One specific follow-up, at most 80 characters. */
  ask?: string;
}
export type Row = [n: number, category: Category, depth: 1 | 2 | 3, a: string, b: string, extra?: Extra];

export function toCards(rows: readonly Row[], mood: Mood[], minutes: (depth: number) => 1 | 3): DilemmaCard[] {
  return rows.map(([n, category, depth, a, b, x = {}]) => ({
    id: `rth-${String(n).padStart(4, '0')}`,
    category, depth, a, b,
    heat: x.heat ?? 0,
    mood: x.mood ?? mood,
    minutes: x.minutes ?? minutes(depth),
    ...(x.lead ? { lead: x.lead } : {}),
    ...(x.topics ? { topics: x.topics } : {}),
    ...(x.needs ? { needs: x.needs } : {}),
    ...(x.setting ? { setting: x.setting } : {}),
    ...(x.ask ? { followUps: [x.ask] } : {}),
  }));
}
