// The hidden-information fixture: twelve cards, draw one at a time or stop, higher hand wins. Four cards at most.
import { shuffled } from '../seed';
import { HIDDEN, IllegalMoveError, otherSeat } from '../types';
import type { Seat, TableGame } from '../types';

export type DrawState = { stock: number[]; hands: [number[], number[]]; turn: Seat; stopped: [boolean, boolean]; open?: boolean };
export type DrawMove = { t: 'draw' } | { t: 'stop' };
export type DrawEvent =
  | { t: 'draw'; seat: Seat; from: 'stock'; secret?: { card: number } }
  | { t: 'stop'; seat: Seat }
  | { t: 'show'; hands: [number[], number[]] };

const HAND_MAX = 4;
/** Card ids are far from every other number in the state, so a test can look for a leaked one. */
export const CARD_BASE = 700;
const sum = (hand: number[]): number => hand.reduce((a, b) => a + b, 0);
const over = (s: DrawState): boolean => s.stopped[0] && s.stopped[1];

export const peekDraw: TableGame<DrawState, DrawMove, DrawEvent, Record<string, unknown>> = {
  id: 'table-liars-dice', version: 1,
  setup(_rules, seed, ctx) {
    const [stock] = shuffled(seed, Array.from({ length: 12 }, (_, i) => CARD_BASE + i));
    return { stock, hands: [[], []], turn: ctx.firstSeat, stopped: [false, false] };
  },
  toMove: (s) => (over(s) ? null : s.turn),
  legalMoves: (s, seat) => (over(s) || s.turn !== seat ? [] : s.hands[seat].length < HAND_MAX ? [{ t: 'draw' }, { t: 'stop' }] : [{ t: 'stop' }]),
  apply(s, m, seat) {
    if (over(s) || s.turn !== seat) throw new IllegalMoveError('Hold on — it is not your draw yet.');
    const events: DrawEvent[] = [];
    const hands: DrawState['hands'] = [s.hands[0].slice(), s.hands[1].slice()];
    const stopped: DrawState['stopped'] = [s.stopped[0], s.stopped[1]];
    let stock = s.stock;
    if (m.t === 'draw') {
      if (hands[seat].length >= HAND_MAX) throw new IllegalMoveError('Four cards is a full hand. Time to stop.');
      const card = stock[0]!;
      stock = stock.slice(1);
      hands[seat].push(card);
      events.push({ t: 'draw', seat, from: 'stock', secret: { card } });
    } else {
      stopped[seat] = true;
      events.push({ t: 'stop', seat });
    }
    const other = otherSeat(seat);
    const state: DrawState = { stock, hands, turn: stopped[other] ? seat : other, stopped };
    if (over(state)) events.push({ t: 'show', hands });
    return { state, events };
  },
  outcome(s) {
    if (!over(s)) return null;
    const [a, b] = [sum(s.hands[0]), sum(s.hands[1])];
    return a === b ? { kind: 'draw', reason: 'level hands' } : { kind: 'win', winner: a > b ? 0 : 1, reason: 'higher hand' };
  },
  viewFor(s, viewer) {
    if (over(s)) return s;
    const hide = (hand: number[]): number[] => hand.map(() => HIDDEN);
    return {
      ...s, stock: hide(s.stock),
      hands: [viewer === 0 ? s.hands[0] : hide(s.hands[0]), viewer === 1 ? s.hands[1] : hide(s.hands[1])],
    };
  },
  reveals: (_s, m) => m.t === 'draw',
  forced: (s, seat) => (!over(s) && s.turn === seat && s.hands[seat].length >= HAND_MAX ? { t: 'stop' } : null),
  describe(e, names) {
    if (e.t === 'draw') return e.secret ? `${names[e.seat]} draws card ${e.secret.card}.` : `${names[e.seat]} draws a card.`;
    if (e.t === 'stop') return `${names[e.seat]} stops.`;
    return `Hands down: ${sum(e.hands[0])} to ${sum(e.hands[1])}.`;
  },
};
