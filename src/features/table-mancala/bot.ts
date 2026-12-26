// How the Tide plays: it counts stores and looks ahead. Loaded by the worker and by the shell, so no React here.
import { alphaBeta, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec } from '@/kits/table-bot-kit';
import { otherSeat } from '@/kits/table-core-kit';
import type { Seat } from '@/kits/table-core-kit';
import { game, opposite, ownerOf, pit, store } from './rules';
import type { MancalaMove, MancalaState } from './rules';

/** Hundredths of a pebble in hand; whole numbers and antisymmetric. */
export const evaluate = (s: MancalaState, seat: Seat): number => 100 * (s.pits[store(seat)]! - s.pits[store(otherSeat(seat))]!);

const GO_AGAIN = 1000;
const SWAP_LAST = -1;

/** How promising a sowing looks without playing it: going again, then the bigger scoop, then the house nearer the store. */
function promise(s: MancalaState, m: MancalaMove): number {
  if (m.t === 'swap') return SWAP_LAST;
  const from = pit(s.turn, m.house);
  const n = s.pits[from]!;
  if ((m.house + n) % 13 === 6) return GO_AGAIN + m.house;
  // the 13 stops of a lap leave out the other store, so counting from my own side needs no skipping
  const stop = (m.house + n) % 13;
  const to = pit(s.turn, stop);
  const scoops = n <= 13 && stop < 6 && ownerOf(to) === s.turn && (s.pits[to] === 0 || n === 13);
  const across = scoops ? s.pits[opposite(to)]! + (n > 7 ? 1 : 0) : 0;
  return (across > 0 ? 10 * (across + 1) : 0) + m.house;
}

export function order(s: MancalaState, moves: MancalaMove[]): MancalaMove[] {
  return moves.map((m) => ({ m, p: promise(s, m) })).sort((a, b) => b.p - a.p).map(({ m }) => m);
}

export const botSpec: BotSpec<MancalaState, MancalaMove> = {
  game,
  strategy: alphaBeta({ evaluate, order }),
  levels: tuneLevels({ ripple: { depth: 2 }, swell: { depth: 6 }, surge: { depth: 10 } }),
};
