// The tales as a deck. It carries tags, comfort and marks; nothing is ever dealt from it (spec 4.7).
import { defineDeck } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';
import { ALL_TALE_IDS, TALE_CARDS } from './content';
import type { TaleMeta } from './types';

export const taleDeck = defineDeck<TaleMeta>({
  id: 'party-tales.stories',
  title: 'Driftwood Tales',
  packs: [{
    id: 'core', title: 'The shelf', blurb: 'Short stories for two.', kind: 'core', maxHeat: 0, count: ALL_TALE_IDS.length,
    load: async () => TALE_CARDS,
  }],
  ceremony: false,
});

/** For the kit's components, which do not care what a card carries. */
export const anyDeck = taleDeck as unknown as Deck<unknown>;
