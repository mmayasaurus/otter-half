// The word deck: three tiers as packs, bottles in the middle one (spec 4.2).
import { defineDeck } from '@/kits/party-deck-kit';
import type { Card, CustomCard } from '@/kits/party-deck-kit';
import { DECK_ID, OWN_WORD_MAX, TIER_VALUE } from './config';
import type { DoodleWord } from './logic/types';
import { cleanWord } from './logic/words';

export function fromCustom(c: CustomCard): Card<DoodleWord> {
  return {
    id: c.id, text: cleanWord(c.text), tier: TIER_VALUE.bottle, depth: 1, heat: 0, category: 'bottle',
    ...(c.tags?.topics ? { topics: c.tags.topics } : {}),
  };
}

export const wordDeck = defineDeck<DoodleWord>({
  id: DECK_ID,
  title: 'Doodle words',
  packs: [
    { id: 'easy', title: 'Easy', blurb: 'Quick sketches.', kind: 'core', maxHeat: 0, count: 200, load: () => import('./content/easy').then((m) => m.default) },
    { id: 'medium', title: 'Medium', blurb: 'Needs a second look.', kind: 'core', maxHeat: 0, count: 200, load: () => import('./content/medium').then((m) => m.default) },
    { id: 'hard', title: 'Hard', blurb: 'Good luck. Truly.', kind: 'core', maxHeat: 0, count: 200, load: () => import('./content/hard').then((m) => m.default) },
  ],
  // rate counts only deals that allow bottles (the medium slot): the minimum lets one wash up in about one offer in three
  custom: { maxLen: OWN_WORD_MAX, rate: 3, fromCustom },
  spacing: { noRepeatCategory: false, noConsecutiveDive: false },
  ceremony: false,
});
