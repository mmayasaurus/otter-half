// Shared by the tests only: the golden games of the spec (11.3) in its shorthand, and random positions.
import { nextInt, replay } from '@/kits/table-core-kit';
import type { SeedCursor } from '@/kits/table-core-kit';
import { game } from './rules';
import type { DotsMove, DotsState, Size } from './rules';

export const G2 = 'h21 h12 h02 h32 h01 v01 h22 v21 h30 h10 h20 v10 s v00 h00 v22 s v12 v13 h11 s';
export const G4 = 'v11 v01 v22 h10 h31 v13 h11 h32 v20 h12 h00 v00 h02 h30 v03';
export const G5 = 'h00 h01 h02 h10 h11 h12 v00';
export const G8 = 'v11 h31 v21 h32 h00 v12 v13 v00 v23 v02 v10 v20 h02 h01 v01 s';
export const G10 =
  'v00 v11 v24 h00 h30 v41 v35 h21 h03 v02 h10 v01 v43 v30 v21 h43 v40 h22 h41 h31 v22 h34 h44 v34 v05 h52 v03 h04 v14 h54 h23 v15 v10 ' +
  's h02 h12 h53 s h51 h42 v42 h50 h40 v32 v31 v33 v23 h32 h33 v12 s';

/** 'h01 s' → the moves 'h:0:1' and Scoop. */
export const moves = (text: string): DotsMove[] =>
  text.split(' ').map((w) => (w === 's' ? { t: 'scoop' } : { t: 'line', line: [...w].join(':') }));

export const play = (size: Size, text: string, border = false): DotsState => replay(game, { size, border }, 'golden', 0, moves(text));

/** Repeatable whole numbers below `max`. */
export function rnd(seed: string): (max?: number) => number {
  let cur: SeedCursor = { seed, n: 0 };
  return (max = 1000) => {
    const [value, next] = nextInt(cur, max);
    cur = next;
    return value;
  };
}

/** A position some random moves into a game; sometimes a finished one. */
export function wander(size: Size, seed: string): DotsState {
  const pick = rnd(seed);
  let s = game.setup({ size, border: false }, { seed, n: 0 }, { firstSeat: pick(2) === 0 ? 0 : 1 });
  const length = pick(2 * size * (size + 1));
  for (let i = 0; i < length && !s.over; i++) {
    const legal = game.legalMoves(s, s.turn);
    s = game.apply(s, legal[pick(legal.length)]!, s.turn).state;
  }
  return s;
}
