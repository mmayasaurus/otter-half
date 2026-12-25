// Four decks, so each difficulty has its own never-repeat tide and a hard question cannot run dry early.
import { defineDeck, type Card, type Deck, type PackDef } from '@/kits/party-deck-kit';
import { CATEGORIES, NUMBERS_COUNT, loadNumbers, loadPack } from './content';
import type { CategoryId, Difficulty, TriviaItem } from './content/types';

export type TriviaCard = Card<TriviaItem>;
export type Tier = Difficulty | 'n';

/** The tags every trivia card shares. Topics come from the item, so fences work. */
export function toCard(item: TriviaItem): TriviaCard {
  return { ...item, depth: 1, heat: 0, minutes: 1, setting: 'anywhere' };
}
const cards = (list: TriviaItem[]): TriviaCard[] => list.map(toCard);

export const packId = (category: CategoryId, d: Difficulty): string => `${category}-d${d}`;

const NAMES = { 1: 'Easy', 2: 'Medium', 3: 'Hard' } as const;
export const difficultyName = (d: Difficulty): string => NAMES[d];

function difficultyDeck(d: Difficulty): Deck<TriviaItem> {
  const packs: PackDef<TriviaItem>[] = CATEGORIES.map((category) => ({
    id: packId(category.id, d), title: category.title, blurb: `${NAMES[d]} questions`, kind: 'core', maxHeat: 0,
    count: category.counts[d - 1]!, load: async () => cards(await loadPack(category.id, d)),
  }));
  return defineDeck<TriviaItem>({
    id: `party-trivia.d${d}`, title: `Trivia Tides, ${NAMES[d].toLowerCase()}`, packs, ceremony: false,
    spacing: { noRepeatCategory: true },
  });
}

export const EASY = difficultyDeck(1);
export const MEDIUM = difficultyDeck(2);
export const HARD = difficultyDeck(3);
export const NUMBERS = defineDeck<TriviaItem>({
  id: 'party-trivia.numbers', title: 'Trivia Tides, tide-breakers', ceremony: false, spacing: { noRepeatCategory: true },
  packs: [{
    id: 'numbers', title: 'Tide-breakers', blurb: 'One number, two guesses', kind: 'core', maxHeat: 0, count: NUMBERS_COUNT,
    load: async () => cards((await loadNumbers()).default),
  }],
});
