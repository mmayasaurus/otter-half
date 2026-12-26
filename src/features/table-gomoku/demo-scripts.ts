// What the small boards on the rules pages show, as cells of a 7 × 7 board (row × 7 + col). Checked against the rules in the tests.
import type { Point } from './rules';

export const DEMO_N = 7;
export interface DemoScript {
  dark: readonly number[];
  light: readonly number[];
  /** Stones that land one after another: 0 dark, 1 light. */
  then: readonly (readonly [0 | 1, number])[];
  line?: readonly number[];
}

export const LINES: readonly DemoScript[] = [
  { dark: [22, 23, 24, 25], light: [15, 16, 31, 32], then: [[0, 26]], line: [22, 23, 24, 25, 26] },
  { dark: [10, 17, 24, 31], light: [9, 18, 30, 33], then: [[0, 38]], line: [10, 17, 24, 31, 38] },
  { dark: [8, 16, 24, 32], light: [9, 17, 23, 30], then: [[0, 40]], line: [8, 16, 24, 32, 40] },
  { dark: [36, 30, 24, 18], light: [23, 17, 31, 10], then: [[0, 12]], line: [36, 30, 24, 18, 12] },
];
export const CUT: DemoScript = { dark: [], light: [], then: [[0, 24], [1, 18], [0, 36]] };
/** The third dark stone makes two fours; light can close only one of them. */
export const CROSS: DemoScript = {
  dark: [22, 23, 24, 32, 39, 46], light: [21, 9, 13, 36, 44, 33], then: [[0, 25], [1, 26], [0, 18]], line: [18, 25, 32, 39, 46],
};

/** A row of three, open at both ends. */
export const THREE = [23, 24, 25];
const ENDS = [22, 26];
/** What dark answers to a light stone, and the two points it then threatens. Null: light closed one end in time. */
export function answerTo(light: number): { dark: number; ends: [number, number] } | null {
  if (ENDS.includes(light)) return null;
  return light === 27 ? { dark: 22, ends: [21, 26] } : { dark: 26, ends: [22, 27] };
}

/** The cells after the first `count` stones of a script have landed. */
export function demoCells(s: DemoScript, count: number): Point[] {
  const cells = new Array<Point>(DEMO_N * DEMO_N).fill(0);
  for (const c of s.dark) cells[c] = 1;
  for (const c of s.light) cells[c] = 2;
  for (const [side, c] of s.then.slice(0, count)) cells[c] = side ? 2 : 1;
  return cells;
}
