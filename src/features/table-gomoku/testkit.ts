// Shared by the tests of this folder.
import { game, type GomokuEvent, type GomokuRules, type GomokuState } from './rules';
import type { Seat } from '@/kits/table-core-kit';

export const OPEN: GomokuRules = { size: 13, exact: false, swap: false };
export const EXACT: GomokuRules = { ...OPEN, exact: true };
export const SWAP: GomokuRules = { ...OPEN, swap: true };
export const QUICK: GomokuRules = { ...OPEN, size: 9 };

export const start = (rules: GomokuRules, first: Seat = 0): GomokuState => game.setup(rules, { seed: 'x', n: 0 }, { firstSeat: first });

/** Plays a line of move codes, each by the seat whose go it is, and keeps the last step. */
export function line(rules: GomokuRules, codes: string, first: Seat = 0): { before: GomokuState; state: GomokuState; events: GomokuEvent[] } {
  let state = start(rules, first);
  let before = state;
  let events: GomokuEvent[] = [];
  for (const code of codes.split(' ').filter(Boolean)) {
    before = state;
    ({ state, events } = game.apply(state, game.decode!(code), state.turn));
  }
  return { before, state, events };
}
export const after = (rules: GomokuRules, codes: string, first: Seat = 0): GomokuState => line(rules, codes, first).state;

/** A board nobody ever wins on: dark where (col + 2 × row) mod 4 < 2, played alternately in ascending order. */
export function pattern(n: number): number[] {
  const all = Array.from({ length: n * n }, (_, i) => i);
  const isDark = (i: number): boolean => ((i % n) + 2 * Math.floor(i / n)) % 4 < 2;
  const dark = all.filter(isDark);
  const light = all.filter((i) => !isDark(i));
  return dark.flatMap((d, i) => (light[i] === undefined ? [d] : [d, light[i]!]));
}
