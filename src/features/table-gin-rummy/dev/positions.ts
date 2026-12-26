// Positions for the tests and the bench: real states with chosen cards, 52 of them, none twice.
import { freshDeck, parseCards, type CardId } from '@/kits/table-cards-kit';
import type { Seat } from '@/kits/table-core-kit';
import { CLASSIC, decode, game, type GinRules, type GinState, type Phase } from '../rules';

export const NAMES: [string, string] = ['Sam', 'Robin'];

/** Knocker's ten cards after the discard, the other hand, and what must come out (spec 11.3). */
export const VECTORS = [
  { id: 'S1', k: 'AS 2S 3S 7H 7D 7C TD JD QD 4C', d: '8H 8S 8C KD KS KC 9D 2H 3H 5C', laid: '9D', left: [4, 10], how: 'knock', points: 6 },
  { id: 'S2', k: '4H 5H 6H 9S 9D 9C JC QC KC 3D', d: '7H 8H 9H 3H 2C 2D 5S 6S QD QS', laid: '7H 8H 9H 3H', left: [3, 35], how: 'knock', points: 32 },
  { id: 'S3', k: '4H 5H 6H 9S 9D 9C 2C 3C 4C 8D', d: '3S 3D 3H TS TD TH 7H 8H 2S 6S', laid: '7H 8H', left: [8, 8], how: 'undercut', points: 25 },
  { id: 'S4', k: '4H 5H 6H 9S 9D 9C 2C 3C 4C 5D', d: '3S 3D 3H TS TD TH 7S 7D 7C 5C', laid: '5C', left: [5, 0], how: 'undercut', points: 30 },
  { id: 'S5', k: 'AS 2S 3S 4H 4D 4C 9D TD JD QD', d: '4S 8D 5H 5C 5D KH QH JH 7C 2C', laid: '', left: [0, 21], how: 'gin', points: 46 },
  { id: 'S6', k: '8D 9D TD KS KH KC AC 2C 3C 4S', d: '5S 5H 5D 6D 7D QC QS QH 2H 2S', laid: '7D 6D', left: [4, 4], how: 'undercut', points: 25 },
  { id: 'S7', k: 'AS 2S 3S 4H 4D 4C 9D TD JD QD', d: '8D 7D 6D 5S 6S 7S 2H 2D 2C AH', laid: '', left: [0, 1], how: 'gin', points: 26 },
] as const;

export interface Setting {
  hands: [string, string];
  /** Bottom to top. */
  pile?: string;
  turn?: Seat;
  phase?: Phase;
  /** Cards left in the stock; the others lie under the pile. */
  stock?: number;
  /** The card to be drawn next. */
  next?: string;
  rules?: Partial<GinRules>;
  over?: Partial<GinState>;
}

export function position(o: Setting): GinState {
  const hands = o.hands.map(parseCards) as [CardId[], CardId[]];
  const pile = parseCards(o.pile ?? '');
  const next = parseCards(o.next ?? '');
  const taken = new Set([...hands.flat(), ...pile, ...next]);
  const rest = freshDeck().filter((c) => !taken.has(c));
  const stock = [...rest.splice(0, o.stock === undefined ? rest.length : o.stock - next.length), ...next];
  const discard = [...rest, ...pile];
  if (!discard.length) discard.push(stock.shift()!);
  const s = game.setup({ ...CLASSIC, ...o.rules }, { seed: 'bench', n: 0 }, { firstSeat: 0 });
  return { ...s, hands, stock, discard, turn: o.turn ?? 0, phase: o.phase ?? 'draw', passes: 0, turns: Math.max(2, discard.length), ...o.over };
}

/** Knocker (seat 0) with the eleventh card still in hand: it is the one to let go. */
export function readyToKnock(id: (typeof VECTORS)[number]['id'], o: { rules?: Partial<GinRules>; over?: Partial<GinState> } = {}): GinState {
  const v = VECTORS.find((x) => x.id === id)!;
  const spare = `${v.k} ${v.d}`.includes('KH') ? 'JS' : 'KH';
  return position({ hands: [`${v.k} ${spare}`, v.d], phase: 'shed', ...o });
}

export function play(s: GinState, ...codes: string[]): GinState {
  return codes.reduce((at, code) => game.apply(at, decode(code), at.turn).state, s);
}
