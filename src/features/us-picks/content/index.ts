// All six decks with their cards. Loaded on demand (App.tsx), so the hub opens without them.
import type { Deck, DeckCard } from '../types';
import { CHORES } from './chores';
import { COZY } from './cozy';
import { FILM } from './film';
import { FOOD } from './food';
import { DECKS } from './meta';
import { TAKEAWAY } from './takeaway';
import { WEEKEND } from './weekend';

const CARDS: Record<(typeof DECKS)[number]['id'], DeckCard[]> = {
  food: FOOD, takeaway: TAKEAWAY, film: FILM, cozy: COZY, weekend: WEEKEND, chores: CHORES,
};
export const decks: Deck[] = DECKS.map((d) => ({ ...d, cards: CARDS[d.id] }));
