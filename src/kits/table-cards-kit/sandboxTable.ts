// The gallery's little draw-and-discard table: no game, just enough moves to exercise every zone.
import { deal, drawTop, freshDeck, removeCards, topOf } from './deck';
import { maskZone } from './sort';
import { HIDDEN, type CardAnim, type CardId, type Seat, type SeedCursor } from './types';
import { dealAnims } from './zones';

export interface TableState {
  hands: [CardId[], CardId[]];
  stock: CardId[];
  discard: CardId[];
  cur: SeedCursor;
  turn: Seat;
  drew: boolean;
}

export type TableMove = { t: 'draw'; from: 'stock' | 'discard' } | { t: 'discard'; card: CardId };

export function dealTable(seed: string, first: Seat): TableState {
  const d = deal({ seed, n: 0 }, freshDeck(), [7, 7]);
  const up = drawTop(d.stock);
  return { hands: [d.hands[0]!, d.hands[1]!], stock: up.rest, discard: up.drawn, cur: d.cur, turn: first, drew: false };
}

/** The state after a move, or null when it is not this seat's to make. */
export function moveTable(s: TableState, seat: Seat, m: TableMove): TableState | null {
  if (s.turn !== seat) return null;
  const hand = s.hands[seat];
  const withHand = (next: CardId[]): [CardId[], CardId[]] => (seat === 0 ? [next, s.hands[1]] : [s.hands[0], next]);
  if (m.t === 'draw') {
    const pile = s[m.from];
    if (s.drew || pile.length === 0) return null;
    const { drawn, rest } = drawTop(pile);
    return { ...s, [m.from]: rest, hands: withHand([...hand, ...drawn]), drew: true };
  }
  if (!s.drew || !hand.includes(m.card)) return null;
  return { ...s, hands: withHand(removeCards(hand, [m.card])), discard: [...s.discard, m.card], turn: seat === 0 ? 1 : 0, drew: false };
}

/** What one seat may see: their own hand, the other hand and the stock as counts of HIDDEN. */
export function viewTable(s: TableState, seat: Seat): TableState {
  return { ...s, hands: [maskZone(s.hands[0], seat === 0), maskZone(s.hands[1], seat === 1)], stock: maskZone(s.stock, false) };
}

/** Animation steps between two views of the same seat. Only what this seat can see goes in. */
export function stepsBetween(before: TableState, after: TableState, me: Seat): CardAnim[] {
  const other: Seat = me === 0 ? 1 : 0;
  if (before.cur.seed !== after.cur.seed) {
    return dealAnims('stock', [{ zone: 'hand', cards: after.hands[me] }, { zone: 'opp', cards: after.hands[other] }]);
  }
  const steps: CardAnim[] = [];
  const gained = after.hands[me].filter((c) => !before.hands[me].includes(c));
  const fromDiscard = after.discard.length < before.discard.length;
  const top = topOf(before.discard);
  if (after.stock.length < before.stock.length) {
    steps.push(gained.length === 1 ? { t: 'draw', card: gained[0]!, from: 'stock', to: 'hand' } : { t: 'draw', card: HIDDEN, from: 'stock', to: 'opp' });
  } else if (fromDiscard && top !== undefined) {
    steps.push({ t: 'draw', card: top, from: { zone: 'discard', card: top }, to: gained.length === 1 ? 'hand' : 'opp' });
  }
  const laid = topOf(after.discard);
  if (!fromDiscard && laid !== undefined && laid !== top) {
    steps.push({ t: 'discard', card: laid, from: before.hands[me].includes(laid) ? { zone: 'hand', card: laid } : 'opp', to: 'discard' });
  }
  return steps;
}
