// The two decks, and bottles ("ask me this") turned into cards of the first one.
import { bottleSlot, defineDeck } from '@/kits/party-deck-kit';
import type { CustomCard } from '@/kits/party-deck-kit';
import { isArea } from './areas';
import { ANSWER_MAX } from './types';
import type { AreaId, Family, KyCard, KyQuestion } from './types';

export const QUESTION_MAX = 140;
const REEF_MAX = 48;
const cut = (s: string, max: number): string => Array.from(s.trim()).slice(0, max).join('').trim();

export function bottleToCard(c: CustomCard): KyCard {
  const extra = c.extra ?? {};
  const area: AreaId = 'favourites';
  return {
    id: c.id, family: 'me', text: c.text, reef: cut(c.text.replace(/[?.!…\s]+$/u, ''), REEF_MAX) || cut(c.text, REEF_MAX),
    options: [extra.o1, extra.o2, extra.o3, extra.o4].map((o) => cut(o ?? '', ANSWER_MAX)).filter(Boolean),
    area, category: area, depth: 1, heat: 0,
  };
}

export const meDeck = defineDeck<KyQuestion>({
  // The id is deck-kit's contract with every place that offers bottles for this game.
  id: 'party-know-you.questions', title: 'Both Ways',
  packs: [{
    id: 'ky-me-core', title: 'About you', blurb: 'Nine corners of a person.', kind: 'core', maxHeat: 1, count: 240,
    load: () => import('./content/me').then((m) => m.ME_CARDS),
  }],
  custom: { maxLen: QUESTION_MAX, fromCustom: bottleToCard },
  spacing: { noRepeatCategory: true },
});

export const usDeck = defineDeck<KyQuestion>({
  id: 'party-know-you.us', title: 'About Us',
  packs: [{
    id: 'ky-us-core', title: 'About the two of you', blurb: 'Same question, two tellings.', kind: 'core', maxHeat: 1, count: 60,
    load: () => import('./content/us').then((m) => m.US_CARDS),
  }],
  spacing: { noRepeatCategory: false },
});

export const deckOf = (family: Family) => (family === 'me' ? meDeck : usDeck);

/** Deck-kit's slot for bottles of this game: a question and two to four answers. */
export const KY_BOTTLE_SLOT = bottleSlot(meDeck.def.id)!;

/** Where a card's coral grows. Deck-kit files every bottle under 'bottle', so a bottle carries its own area. */
export function cardArea(card: Pick<KyCard, 'category' | 'area' | 'family'>): AreaId {
  if (card.family === 'us') return 'us';
  if (card.area && isArea(card.area)) return card.area;
  return isArea(card.category) ? card.category : 'favourites';
}
