// The two shared packs. Their cards are imported only when a deck first needs them.
import { defineDeck } from '../defineDeck';
import type { Deck, Wildcard } from '../types';

/** Small actions that break up talking; dealt into any deck that sets spacing.wildcardEvery. */
export const wildcardDeck: Deck<Wildcard> = defineDeck<Wildcard>({
  id: 'party-deck-kit.wildcards',
  title: 'Wildcards',
  ceremony: false,
  packs: [{
    id: 'core', title: 'Wildcards', blurb: 'Tiny things to say, do, draw or race.', kind: 'core', maxHeat: 1, count: 120,
    load: () => import('./wildcards').then((m) => m.cards),
  }],
});

/** Light or appreciative last cards, so a session always ends above water. */
export const surfacingDeck: Deck<{ text: string }> = defineDeck<{ text: string }>({
  id: 'party-deck-kit.surfacing',
  title: 'Surfacing',
  ceremony: false,
  packs: [{
    id: 'core', title: 'Surfacing', blurb: 'Gentle last cards for the way back up.', kind: 'core', maxHeat: 1, count: 60,
    load: () => import('./surfacing').then((m) => m.cards),
  }],
});
