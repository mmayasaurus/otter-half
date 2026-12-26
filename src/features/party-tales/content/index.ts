// What the shelf knows about each tale. Small and eager; the tales themselves are loaded when they are opened.
import type { Card } from '@/kits/party-deck-kit';
import type { Tale, TaleMeta } from '../types';

export type TaleCard = Card<TaleMeta>;

const shared = { heat: 0, minutes: 10, setting: 'anywhere' } as const;

export const TALE_CARDS: TaleCard[] = [
  { ...shared, id: 'tale-0001', depth: 1, mood: ['cozy', 'playful'], title: 'The Midnight Marmalade', slug: 'midnight-marmalade', cover: 'marmalade',
    text: 'The night before the village fair, the prize marmalade walks out of a locked pantry.', endings: 4, maxStops: 7, words: [911, 970] },
  { ...shared, id: 'tale-0002', depth: 1, mood: ['silly', 'adventurous'], title: 'The Gull of Pier Nine', slug: 'gull-of-pier-nine', cover: 'gull',
    text: "A gull has stolen the harbour master's hat and, with it, legal control of the pier.", endings: 4, maxStops: 7, words: [925, 983] },
  { ...shared, id: 'tale-0003', depth: 2, mood: ['dreamy', 'romantic'], title: 'Table Four, Again', slug: 'table-four-again', cover: 'cafe',
    text: 'It is 4:10 in a small cafe. It has been 4:10 several times now, and only you two have noticed.', endings: 4, maxStops: 7, words: [907, 972] },
  { ...shared, id: 'tale-0004', depth: 1, mood: ['silly', 'cozy'], topics: ['loss'], title: 'Vacancy at Number Nine', slug: 'vacancy-at-number-nine',
    cover: 'ghost', note: 'A friendly ghost. Nobody comes to harm.',
    text: 'Your new flat comes with a ghost, who is a terrible landlord and a worse cook.', endings: 4, maxStops: 7, words: [917, 969] },
  { ...shared, id: 'tale-0005', depth: 1, mood: ['playful', 'competitive'], title: 'The Velvet Sock Job', slug: 'velvet-sock-job', cover: 'sock',
    text: "You two are otters. The museum has your grandmother's sock. Tonight you are getting it back.", endings: 4, maxStops: 7, words: [837, 932] },
  { ...shared, id: 'tale-0006', depth: 2, mood: ['adventurous', 'nostalgic'], title: 'Last Exit for Pancakes', slug: 'last-exit-for-pancakes', cover: 'van',
    text: 'A borrowed van, a stained map, and a sign for the best pancakes in the world, 200 miles the other way.', endings: 4, maxStops: 7, words: [924, 1003] },
];

export const ALL_TALE_IDS: string[] = TALE_CARDS.map((c) => c.id);

const FILES: Record<string, () => Promise<{ TALE: Tale }>> = {
  'tale-0001': () => import('./tales/midnight-marmalade'),
  'tale-0002': () => import('./tales/gull-of-pier-nine'),
  'tale-0003': () => import('./tales/table-four-again'),
  'tale-0004': () => import('./tales/vacancy-at-number-nine'),
  'tale-0005': () => import('./tales/velvet-sock-job'),
  'tale-0006': () => import('./tales/last-exit-for-pancakes'),
};

/** Null for an id this version of the app does not have. */
export function loadTale(id: string): Promise<Tale> | null {
  const file = FILES[id];
  return file ? file().then((m) => m.TALE) : null;
}
