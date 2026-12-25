// Card ids, suits, ranks and predicates. id = suitIndex * 13 + (rank - 1), suits in SUITS order.
import { HIDDEN, type CardId, type Suit } from './types';

/** Id order. */
export const SUITS: readonly Suit[] = ['spades', 'hearts', 'diamonds', 'clubs'];
/** Fan order: colours alternate. */
export const SUIT_DISPLAY: readonly Suit[] = ['spades', 'hearts', 'clubs', 'diamonds'];
/** The sun joker. */
export const JOKER_A = 52;
/** The moon joker. */
export const JOKER_B = 53;

export function isStandard(c: CardId): boolean {
  return Number.isInteger(c) && c >= 0 && c <= 51;
}

export function isJoker(c: CardId): boolean {
  return c === JOKER_A || c === JOKER_B;
}

export function isHidden(c: CardId): boolean {
  return c === HIDDEN;
}

function needStandard(c: CardId, what: string): void {
  if (!isStandard(c)) throw new RangeError(`${what} needs a standard card (0..51), got ${c}`);
}

export function cardId(suit: Suit, rank: number): CardId {
  const s = SUITS.indexOf(suit);
  if (s < 0) throw new RangeError(`unknown suit: ${String(suit)}`);
  if (!Number.isInteger(rank) || rank < 1 || rank > 13) throw new RangeError(`rank must be 1..13, got ${rank}`);
  return s * 13 + rank - 1;
}

export function suitOf(c: CardId): Suit {
  needStandard(c, 'suitOf');
  return SUITS[Math.floor(c / 13)]!;
}

/** 1 = ace .. 13 = king. */
export function rankOf(c: CardId): number {
  needStandard(c, 'rankOf');
  return (c % 13) + 1;
}

/** Hearts and diamonds are red; the sun joker counts as red and the moon joker as black. */
export function colourOf(c: CardId): 'red' | 'black' {
  if (c === JOKER_A) return 'red';
  if (c === JOKER_B) return 'black';
  const s = suitOf(c);
  return s === 'hearts' || s === 'diamonds' ? 'red' : 'black';
}

export function sameRank(a: CardId, b: CardId): boolean {
  return isStandard(a) && isStandard(b) && rankOf(a) === rankOf(b);
}

export function sameSuit(a: CardId, b: CardId): boolean {
  return isStandard(a) && isStandard(b) && suitOf(a) === suitOf(b);
}

/** One rank apart. `wrap`: king and ace touch as well. */
export function isAdjacentRank(a: CardId, b: CardId, o: { wrap?: boolean } = {}): boolean {
  if (!isStandard(a) || !isStandard(b)) return false;
  const d = Math.abs(rankOf(a) - rankOf(b));
  return d === 1 || (o.wrap === true && d === 12);
}

/** Ace 1, 2..10 face value, J Q K 10, jokers 0. */
export function pipValue(c: CardId): number {
  return isJoker(c) ? 0 : Math.min(10, rankOf(c));
}

/** Position of a card's suit in the fan order. */
export function suitOrder(c: CardId): number {
  return SUIT_DISPLAY.indexOf(suitOf(c));
}
