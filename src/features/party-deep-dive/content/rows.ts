// The compact row the card files are written in, and the one function that turns rows into deck-kit cards.
// The number is the card's id for ever: never renumber or reuse one. A wording fix bumps `rev`.
import type { Card, Depth, Heat, Mood, Need, Setting, Topic } from '@/kits/party-deck-kit';

/** Who or what the card looks at. The card speaks as the person asking: "me" is the asker, "you" answers. */
export type Lens = 'past' | 'present' | 'future' | 'hypothetical' | 'you' | 'me' | 'us';
export const LENSES: readonly Lens[] = ['past', 'present', 'future', 'hypothetical', 'you', 'me', 'us'];

export const CATEGORIES = ['food', 'home', 'away', 'growing-up', 'work-and-craft', 'people', 'rest-and-body', 'making',
  'money-and-stuff', 'someday', 'us', 'inner-weather'] as const;
export type Category = (typeof CATEGORIES)[number];

export type DiveCard = { text: string; lens: Lens };

export interface RowExtras {
  heat?: Heat;
  topics?: Topic[];
  needs?: Need[];
  setting?: Setting;
  minutes?: 1 | 3 | 10;
  /** One small follow-up, at most 60 characters. */
  ask?: string;
  rev?: number;
}
export type Row = [id: number, category: Category, lens: Lens, mood: Mood | [Mood, Mood], text: string, extras?: RowExtras];

const MINUTES: Record<Depth, 1 | 3 | 10> = { 1: 1, 2: 3, 3: 3, 4: 10 };

export function cardsFrom(depth: Depth, rows: readonly Row[], baseHeat: Heat = 0): Card<DiveCard>[] {
  return rows.map(([id, category, lens, mood, text, x = {}]) => ({
    id: `dd-${id}`, text, lens, category, depth,
    heat: x.heat ?? baseHeat,
    mood: Array.isArray(mood) ? mood : [mood],
    minutes: x.minutes ?? MINUTES[depth],
    ...(x.topics ? { topics: x.topics } : {}),
    ...(x.needs ? { needs: x.needs } : {}),
    ...(x.setting ? { setting: x.setting } : {}),
    ...(x.ask ? { followUps: [x.ask] } : {}),
    ...(x.rev ? { rev: x.rev } : {}),
  }));
}
