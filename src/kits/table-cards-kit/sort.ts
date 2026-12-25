// Sorting a hand and masking a zone for a viewer.
import { isStandard, rankOf, suitOrder } from './model';
import { HIDDEN, type CardId, type SortBy } from './types';

/** Standard cards first, then jokers (52, 53), then hidden cards. */
function group(c: CardId): number {
  return isStandard(c) ? 0 : c === HIDDEN ? 2 : 1;
}

export function compareCards(a: CardId, b: CardId, by: SortBy, o: { aceHigh?: boolean } = {}): number {
  const g = group(a) - group(b);
  if (g !== 0) return g;
  if (group(a) !== 0) return a - b;
  const rank = (c: CardId): number => (o.aceHigh === true && rankOf(c) === 1 ? 14 : rankOf(c));
  const byRank = rank(a) - rank(b);
  const bySuit = suitOrder(a) - suitOrder(b);
  return by === 'suit' ? bySuit || byRank : byRank || bySuit;
}

/** A new, stably sorted array. 'suit' uses the fan order, so colours alternate. */
export function sortHand(cards: CardId[], by: SortBy, o: { aceHigh?: boolean } = {}): CardId[] {
  return [...cards].sort((a, b) => compareCards(a, b, by, o));
}

/** A copy when visible, otherwise as many HIDDEN as there are cards: counts stay public, identities do not. */
export function maskZone(cards: CardId[], visible: boolean): CardId[] {
  return visible ? [...cards] : cards.map(() => HIDDEN);
}

export function maskWhere(cards: CardId[], isVisible: (c: CardId, i: number) => boolean): CardId[] {
  return cards.map((c, i) => (isVisible(c, i) ? c : HIDDEN));
}
