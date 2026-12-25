// A complete tiny engine: one roll each, higher wins. The kit's own dice fixture and the README's example.
import { nextInts } from '../seed';
import { IllegalMoveError, otherSeat } from '../types';
import type { Seat, SeedCursor, TableGame } from '../types';

export type RollState = { cur: SeedCursor; first: Seat; rolls: [number | null, number | null] };
export type RollMove = { t: 'roll' };
export type RollEvent = { t: 'roll'; seat: Seat; value: number } | { t: 'tie' };

export const highRoll: TableGame<RollState, RollMove, RollEvent, { sides: number }> = {
  id: 'table-fixture-high-roll', version: 1,
  setup: (_rules, seed, ctx) => ({ cur: seed, first: ctx.firstSeat, rolls: [null, null] }),
  toMove: (s) => (s.rolls[s.first] === null ? s.first : s.rolls[otherSeat(s.first)] === null ? otherSeat(s.first) : null),
  legalMoves: (s, seat) => (highRoll.toMove(s) === seat ? [{ t: 'roll' }] : []),
  apply(s, _m, seat) {
    if (highRoll.toMove(s) !== seat) throw new IllegalMoveError('Hold on — it is not your roll yet.');
    const [values, cur] = nextInts(s.cur, 1, 6);
    const value = values[0]! + 1;
    const rolls: RollState['rolls'] = [s.rolls[0], s.rolls[1]];
    rolls[seat] = value;
    const events: RollEvent[] = [{ t: 'roll', seat, value }];
    if (rolls[0] !== null && rolls[0] === rolls[1]) {
      events.push({ t: 'tie' });
      return { state: { ...s, cur, rolls: [null, null] }, events };
    }
    return { state: { ...s, cur, rolls }, events };
  },
  outcome: (s) =>
    s.rolls[0] === null || s.rolls[1] === null
      ? null
      : { kind: 'win', winner: s.rolls[0] > s.rolls[1] ? 0 : 1, reason: 'higher roll', margin: Math.abs(s.rolls[0] - s.rolls[1]) },
  reveals: () => true, // a roll shows new information: never undoable
  forced: (s, seat) => (highRoll.toMove(s) === seat ? { t: 'roll' } : null),
  describe: (e, names) => (e.t === 'roll' ? `${names[e.seat]} rolls a ${e.value}.` : 'Same number — roll again.'),
  encode: () => 'r',
  decode: () => ({ t: 'roll' }),
};
