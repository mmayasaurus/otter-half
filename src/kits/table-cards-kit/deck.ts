// Decks, deals and piles. The top of a pile is always its LAST element.
import { JOKER_A, JOKER_B, SUITS, cardId } from './model';
import { shuffled, type CardId, type SeedCursor } from './types';

/** Ascending ids: spades A..K, hearts, diamonds, clubs, then jokers. `ranks` keeps only those ranks. */
export function freshDeck(o: { jokers?: 0 | 1 | 2; ranks?: number[] } = {}): CardId[] {
  const ranks = o.ranks ? [...new Set(o.ranks)].sort((a, b) => a - b) : Array.from({ length: 13 }, (_, i) => i + 1);
  const deck = SUITS.flatMap((s) => ranks.map((r) => cardId(s, r)));
  if ((o.jokers ?? 0) >= 1) deck.push(JOKER_A);
  if ((o.jokers ?? 0) >= 2) deck.push(JOKER_B);
  return deck;
}

/**
 * Shuffles a copy of `deck` and deals round-robin from the top, starting with `hands[0]` and skipping a hand
 * that is already full. The same cursor and deck give the same deal on every phone.
 */
export function deal(cur: SeedCursor, deck: CardId[], hands: number[]): { hands: CardId[][]; stock: CardId[]; cur: SeedCursor } {
  if (hands.some((n) => !Number.isInteger(n) || n < 0)) throw new RangeError('hand sizes must be whole numbers, 0 or more');
  const unique = [...new Set(deck)];
  const wanted = hands.reduce((a, b) => a + b, 0);
  if (wanted > unique.length) throw new RangeError(`cannot deal ${wanted} cards from a deck of ${unique.length}`);
  const [stock, next] = shuffled(cur, unique);
  const out: CardId[][] = hands.map(() => []);
  for (let left = wanted; left > 0; ) {
    for (let h = 0; h < hands.length; h++) {
      if (out[h]!.length >= hands[h]!) continue;
      out[h]!.push(stock.pop()!);
      left--;
    }
  }
  return { hands: out, stock, cur: next };
}

export function topOf(pile: CardId[]): CardId | undefined {
  return pile[pile.length - 1];
}

/** Up to `n` cards from the top; drawn[0] was on top. Never throws on a short pile. */
export function drawTop(pile: CardId[], n = 1): { drawn: CardId[]; rest: CardId[] } {
  const cut = Math.max(0, pile.length - Math.max(0, n));
  return { drawn: pile.slice(cut).reverse(), rest: pile.slice(0, cut) };
}

/** Keeps the top `keepTop` cards as the discard pile and shuffles the rest into a new stock. */
export function recycle(cur: SeedCursor, discard: CardId[], o: { keepTop?: number } = {}): { stock: CardId[]; discard: CardId[]; cur: SeedCursor } {
  const cut = Math.max(0, discard.length - Math.max(0, o.keepTop ?? 1));
  const under = discard.slice(0, cut);
  const keep = discard.slice(cut);
  if (under.length === 0) return { stock: [], discard: keep, cur };
  const [stock, next] = shuffled(cur, under);
  return { stock, discard: keep, cur: next };
}

/** `from` without `cards`. RangeError when a card is not there. */
export function removeCards(from: CardId[], cards: CardId[]): CardId[] {
  const rest = [...from];
  for (const c of cards) {
    const i = rest.indexOf(c);
    if (i < 0) throw new RangeError(`card ${c} is not in the pile`);
    rest.splice(i, 1);
  }
  return rest;
}
