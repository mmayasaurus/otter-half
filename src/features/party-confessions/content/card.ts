// The compact row format of the six pack files: number, category, depth, text, extras.
import type { Card, Mood, Need, Setting, Topic } from '@/kits/party-deck-kit';
import type { NeverStatement, WhichPrompt } from '../logic/types';

export type WhichCard = Card<WhichPrompt>;
export type NeverCard = Card<NeverStatement>;

export const WHICH_CATEGORIES = ['home', 'food', 'plans', 'chaos', 'heart', 'nerve', 'brain', 'social', 'whatif', 'odd'] as const;
export const NEVER_CATEGORIES = ['oops', 'habits', 'food', 'travel', 'nerve', 'people', 'screens', 'school', 'work', 'odd'] as const;
export type WhichCategory = (typeof WHICH_CATEGORIES)[number];
export type NeverCategory = (typeof NEVER_CATEGORIES)[number];

export interface Extra {
  /** Which Otter?: an honorific of the card's own, at most 40 characters. */
  title?: string;
  /** Never Have I Otter: one specific story nudge, at most 80 characters. */
  ask?: string;
  heat?: 1; topics?: Topic[]; needs?: Need[]; setting?: Setting;
}
type Row<C extends string> = [n: number, category: C, depth: 1 | 2 | 3, text: string, extra?: Extra];
export type WhichRowOf = Row<WhichCategory>;
export type NeverRowOf = Row<NeverCategory>;

function tags(row: Row<string>, prefix: 'wch' | 'nvr', mood: Mood[]) {
  const [n, category, depth, text, x = {}] = row;
  return {
    id: `${prefix}-${String(n).padStart(4, '0')}`, category, depth, text, mood, heat: x.heat ?? (0 as const), minutes: 1 as const,
    ...(x.topics ? { topics: x.topics } : {}),
    ...(x.needs ? { needs: x.needs } : {}),
    ...(x.setting ? { setting: x.setting } : {}),
  };
}

export const whichCards = (rows: readonly WhichRowOf[], mood: Mood[]): WhichCard[] =>
  rows.map((r) => ({ ...tags(r, 'wch', mood), ...(r[4]?.title ? { title: r[4].title } : {}) }));
export const neverCards = (rows: readonly NeverRowOf[], mood: Mood[]): NeverCard[] =>
  rows.map((r) => ({ ...tags(r, 'nvr', mood), ...(r[4]?.ask ? { followUps: [r[4].ask] } : {}) }));
