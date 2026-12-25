// The deck behind the dives. Words live in ./content; everything about dealing them belongs to the deck kit.
import { bottleSlot, defineDeck } from '@/kits/party-deck-kit';
import type { BottleSlot, Deck } from '@/kits/party-deck-kit';
import type { DiveCard } from './content/rows';

export type { DiveCard, Lens } from './content/rows';

export const DECK_ID = 'party-deep-dive.cards';

export const deepDeck = defineDeck<DiveCard>({
  id: DECK_ID,
  title: 'Deep Dive',
  packs: [
    { id: 'core', title: 'The Deck', blurb: 'Four depths, 360 cards.', kind: 'core', maxHeat: 1, count: 360,
      load: () => import('./content/core').then((m) => m.CORE) },
    { id: 'warm', title: 'Warm Water', blurb: 'Closeness and wanting, in plain words.', kind: 'warm', maxHeat: 2, count: 40,
      load: () => import('./content/warm.warm').then((m) => m.WARM) },
  ],
  custom: {
    maxLen: 140,
    rate: 8,
    // The bottle form files depth and topics as the card's own tags; the kit reads those itself.
    fromCustom: (c) => ({ id: c.id, text: c.text, lens: 'us', heat: 0, depth: c.tags?.depth ?? 2 }),
  },
  // No wildcardEvery: this game places its own interludes, away from the deep cards.
  spacing: { noRepeatCategory: true, noConsecutiveDive: true },
});

/** For the kit's components, which do not care what a card carries. */
export const anyDeck = deepDeck as unknown as Deck<unknown>;

const slot = bottleSlot(DECK_ID);
if (!slot) throw new Error('The deck kit has no bottle slot for Deep Dive');
export const DEEP_DIVE_BOTTLE_SLOT: BottleSlot = {
  ...slot, label: 'A Deep Dive card', hint: 'Ask something you actually want to know.', placeholder: 'What is a…',
};

export const isSurfacingId = (cardId: string): boolean => cardId.startsWith('surf-');
