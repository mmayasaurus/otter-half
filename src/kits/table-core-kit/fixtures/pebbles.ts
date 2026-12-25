// Open-information fixtures. `pebbles`: take 1 to 3 from a pile, whoever takes the last one wins; nothing is ever
// revealed, so it can be undone. `both`: each partner sets a number in any order, then the pile is counted.
import { IllegalMoveError, otherSeat } from '../types';
import type { Seat, TableGame } from '../types';

export type PileState = { pile: number; turn: Seat; taken: [number, number]; skip?: Seat };
export type PileMove = { take: number };
export type PileEvent = { t: 'take'; seat: Seat; count: number } | { t: 'pass'; seat: Seat };
/** `again`: taking exactly this many gives another go. `blocks`: taking exactly this many makes the other side pass. */
export type PileRules = { pile: number; again?: number; blocks?: number };

type FullState = PileState & { again: number; blocks: number };

export const pebbles: TableGame<FullState, PileMove, PileEvent, PileRules> = {
  id: 'table-four-in-a-row', version: 3,
  setup: (rules, _seed, ctx) => ({ pile: rules.pile, turn: ctx.firstSeat, taken: [0, 0], again: rules.again ?? 0, blocks: rules.blocks ?? 0 }),
  toMove: (s) => (s.pile === 0 ? null : s.turn),
  legalMoves(s, seat) {
    if (s.pile === 0 || s.turn !== seat) return [];
    if (s.skip === seat) return [{ take: 0 }];
    return [1, 2, 3].filter((n) => n <= s.pile).map((take) => ({ take }));
  },
  apply(s, m, seat) {
    if (s.pile === 0 || s.turn !== seat) throw new IllegalMoveError('Hold on — it is not your go yet.');
    const { skip: _skip, ...rest } = s;
    if (s.skip === seat) {
      if (m.take !== 0) throw new IllegalMoveError('This one has to be a pass.');
      return { state: { ...rest, turn: otherSeat(seat) }, events: [{ t: 'pass', seat }] };
    }
    if (!Number.isInteger(m.take) || m.take < 1 || m.take > 3 || m.take > s.pile) throw new IllegalMoveError('Take one, two or three pebbles.');
    const taken: [number, number] = [s.taken[0], s.taken[1]];
    taken[seat] += m.take;
    const pile = s.pile - m.take;
    const next: FullState = { ...rest, pile, taken, turn: m.take === s.again ? seat : otherSeat(seat) };
    if (pile > 0 && m.take === s.blocks) next.skip = otherSeat(seat);
    return { state: next, events: [{ t: 'take', seat, count: m.take }] };
  },
  outcome: (s) => (s.pile > 0 ? null : { kind: 'win', winner: s.turn === 0 ? 1 : 0, reason: 'last pebble' }),
  scores: (s) => s.taken,
  forced: (s, seat) => (s.pile > 0 && s.turn === seat && s.skip === seat ? { take: 0 } : null),
  describe: (e, names) => (e.t === 'take' ? `${names[e.seat]} takes ${e.count}.` : `${names[e.seat]} has to pass.`),
  encode: (m) => String(m.take),
  decode: (t) => ({ take: Number(t) }),
};

export type BothState = { set: [number | null, number | null] };
export const both: TableGame<BothState, { v: number }, { t: 'set'; seat: Seat }, Record<string, unknown>> = {
  id: 'table-mancala', version: 1,
  setup: () => ({ set: [null, null] }),
  toMove: (s) => (s.set[0] === null ? (s.set[1] === null ? 'both' : 0) : s.set[1] === null ? 1 : null),
  legalMoves: (s, seat) => (s.set[seat] === null ? [1, 2, 3].map((v) => ({ v })) : []),
  apply(s, m, seat) {
    if (s.set[seat] !== null) throw new IllegalMoveError('Yours is already set.');
    const set: BothState['set'] = [s.set[0], s.set[1]];
    set[seat] = m.v;
    return { state: { set }, events: [{ t: 'set', seat }] };
  },
  outcome: (s) =>
    s.set[0] === null || s.set[1] === null
      ? null
      : s.set[0] === s.set[1] ? { kind: 'draw', reason: 'same number' } : { kind: 'win', winner: s.set[0] > s.set[1] ? 0 : 1, reason: 'higher number' },
  describe: (e, names) => `${names[e.seat]} is ready.`,
};
