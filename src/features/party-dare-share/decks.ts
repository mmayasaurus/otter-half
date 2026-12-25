// The two decks. The Warm files are only ever imported by the deck kit, through `load`, while both partners have
// Warm switched on; content.test.ts checks that nothing else in this folder mentions them.
import { defineDeck, type Card, type Mood } from '@/kits/party-deck-kit';
import { BOTTLE_RATE } from './game';
import type { TextCheck } from './textCheck';

export interface DareApart { via: 'photo' | 'text' | 'report'; prompt?: string; check?: TextCheck }
export type ShareP = { text: string };
export type DareP = { text: string; alt?: string; props?: string; apart?: DareApart };
export type ShareCard = Card<ShareP>;
export type DareCard = Card<DareP>;

export const SHARE_CATEGORIES = ['everyday', 'memories', 'tastes', 'what-ifs', 'small-secrets', 'feelings', 'us', 'dreams'];
export const DARE_CATEGORIES = ['perform', 'make', 'words', 'care', 'senses', 'snap', 'quest'];

/** Every card's moods come from one of these two groups: that is its energy. */
export const COZY_MOODS: Mood[] = ['cozy', 'nostalgic', 'dreamy', 'romantic', 'reflective', 'grateful'];
export const LIVELY_MOODS: Mood[] = ['playful', 'silly', 'competitive', 'adventurous'];

export const sharesDeck = defineDeck<ShareP>({
  id: 'party-dare-share.shares',
  title: 'Shares',
  packs: [
    { id: 'core', title: 'Shares', blurb: 'Two hundred questions worth an honest answer.', kind: 'core',
      maxHeat: 1, count: 200, load: () => import('./content/shares.core').then((m) => m.default) },
    { id: 'warm', title: 'Warm shares', blurb: 'Closer questions, in plain words.', kind: 'warm',
      maxHeat: 2, count: 36, load: () => import('./content/shares.warm').then((m) => m.default) },
  ],
  custom: { maxLen: 140, rate: BOTTLE_RATE, fromCustom: (c) => ({ id: `btl_${c.id}`, depth: 2, heat: 0, text: c.text }) },
  spacing: { noRepeatCategory: true, noConsecutiveDive: false },
});

export const daresDeck = defineDeck<DareP>({
  id: 'party-dare-share.dares',
  title: 'Dares',
  packs: [
    { id: 'core', title: 'Everyday dares', blurb: 'Small, silly and kind. Nothing to fetch.', kind: 'core',
      maxHeat: 1, count: 170, load: () => import('./content/dares.core').then((m) => m.default) },
    { id: 'props', title: 'Dares with props', blurb: 'For when a spoon or a sock is within reach.', kind: 'core',
      maxHeat: 1, count: 30, load: () => import('./content/dares.props').then((m) => m.default) },
    { id: 'warm', title: 'Warm dares', blurb: 'A little closer. Words and small gestures only.', kind: 'warm',
      maxHeat: 2, count: 24, load: () => import('./content/dares.warm').then((m) => m.default) },
  ],
  custom: { maxLen: 140, rate: BOTTLE_RATE,
    fromCustom: (c) => ({ id: `btl_${c.id}`, depth: 1, heat: 0, text: c.text, apart: { via: 'report' } }) },
  spacing: { noRepeatCategory: true, noConsecutiveDive: false },
});
