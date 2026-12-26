// The six decks without their cards: enough for the hub's tiles.
import type { DeckMeta } from '../types';

export const DECKS = [
  { id: 'food', title: 'Dinner', emoji: '🍜', question: "What's for dinner?", mode: 'swipe', no: 'Not tonight' },
  { id: 'takeaway', title: 'Takeaway', emoji: '🥡', question: "Who's cooking? Not us.", mode: 'swipe', no: 'Not tonight' },
  { id: 'film', title: 'Film night', emoji: '🎬', question: 'What are we in the mood for?', mode: 'swipe', no: 'Not tonight' },
  { id: 'cozy', title: 'Cozy night', emoji: '🕯️', question: 'What shall we do tonight?', mode: 'swipe', no: 'Not tonight' },
  { id: 'weekend', title: 'Weekend', emoji: '🌤️', question: 'What about Saturday?', mode: 'swipe', no: 'Not this one' },
  { id: 'chores', title: 'Chore swaps', emoji: '🧽', question: 'Shall we trade?', mode: 'strike', no: 'Not this one' },
] as const satisfies readonly DeckMeta[];

export const NO_LABEL = 'Not this one';
export const noLabel = (deckId: string | undefined): string => DECKS.find((d) => d.id === deckId)?.no ?? NO_LABEL;
export const deckMeta = (deckId: string | undefined): DeckMeta | undefined => DECKS.find((d) => d.id === deckId);
