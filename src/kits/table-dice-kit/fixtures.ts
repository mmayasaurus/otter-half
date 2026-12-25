// Shared by the tests and the demo page: small hand-made roll lists.
import type { Seat } from '@/kits/table-core-kit';
import type { RollRecord } from './types';

export const roll = (commitNo: number, seat: Seat, dice: number[], kept?: boolean[]): RollRecord =>
  kept ? { seat, dice, kept, commitNo } : { seat, dice, commitNo };

/** The worked example of the spec: seat 0 lucky, seat 1 not. */
export const WORKED: RollRecord[] = [
  roll(1, 0, [6, 6]), roll(2, 1, [1, 2]),
  roll(3, 0, [5, 2]), roll(4, 1, [3, 3]),
  roll(5, 0, [4, 4]), roll(6, 1, [2, 6]),
  roll(7, 0, [1, 3]), roll(8, 1, [1, 1]),
];

/** Single-die rolls, alternating seats. */
export const singles = (a: number[], b: number[]): RollRecord[] => [
  ...a.map((v, i) => roll(i * 2 + 1, 0, [v])),
  ...b.map((v, i) => roll(i * 2 + 2, 1, [v])),
];
