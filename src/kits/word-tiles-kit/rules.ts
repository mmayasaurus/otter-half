// The frozen numbers of Raft Tiles, rules version 1. Every stored game replays through these constants:
// changing any of them means a new RULES_VERSION with version 1 kept alongside.
import type { Premium, TileRules } from './types';

export const RULES_VERSION = 1;
export const BOARD_SIZE = 11;
export const CELL_COUNT = 121;
export const MOORING_CELL = 60;
export const ALPHABET = 'abcdefghijklmnopqrstuvwxyz';

/** The whirlpool: a pinwheel that survives a quarter turn but none of the four mirrors. */
export const LAYOUT: readonly string[] = [
  '..G...w..r.',
  'r...w..C...',
  '..r..r..r.G',
  '.C..r.C....',
  'w..C...r.w.',
  '..r..M..r..',
  '.w.r...C..w',
  '....C.r..C.',
  'G.r..r..r..',
  '...C..w...r',
  '.r..w...G..',
];

const PREMIUM_OF: Readonly<Record<string, Premium>> = {
  '.': 'none',
  r: 'ripple',
  w: 'swell',
  C: 'current',
  G: 'surge',
  M: 'mooring',
};

export const RAFT_RULES: TileRules = Object.freeze({
  version: 1,
  size: BOARD_SIZE,
  premiums: Object.freeze([...LAYOUT.join('')].map((ch) => PREMIUM_OF[ch]!)),
  values: Object.freeze({
    a: 1, b: 4, c: 2, d: 2, e: 1, f: 5, g: 3, h: 3, i: 1, j: 10, k: 5, l: 1, m: 3,
    n: 1, o: 1, p: 3, q: 11, r: 1, s: 1, t: 1, u: 2, v: 6, w: 5, x: 9, y: 4, z: 8,
  }),
  distribution: Object.freeze({
    a: 7, b: 2, c: 3, d: 3, e: 9, f: 1, g: 2, h: 2, i: 6, j: 1, k: 1, l: 4, m: 2,
    n: 5, o: 6, p: 2, q: 1, r: 6, s: 4, t: 5, u: 3, v: 1, w: 1, x: 1, y: 1, z: 1,
  }),
  blanks: 2,
  rackSize: 7,
  fullRackBonus: 35,
  swapMinBag: 7,
  stallTurns: 4,
  coopClearBonus: 25,
});

export const PREMIUM_INFO: Readonly<
  Record<Premium, { name: string; effect: string; letter: 1 | 2 | 3; word: 1 | 2 | 3 }>
> = Object.freeze({
  none: { name: '', effect: '', letter: 1, word: 1 },
  ripple: { name: 'Ripple', effect: 'Letter ×2', letter: 2, word: 1 },
  swell: { name: 'Swell', effect: 'Letter ×3', letter: 3, word: 1 },
  current: { name: 'Current', effect: 'Word ×2', letter: 1, word: 2 },
  surge: { name: 'Surge', effect: 'Word ×3', letter: 1, word: 3 },
  mooring: { name: 'Mooring', effect: 'Start here · Word ×2', letter: 1, word: 2 },
});

/** False means the stored game was made by a newer (or unknown) rule set: refuse politely, never replay it. */
export function isSupported(rulesVersion: number): boolean {
  return rulesVersion === RULES_VERSION;
}

export function cellOf(row: number, col: number): number {
  return row * BOARD_SIZE + col;
}
export function rowOf(cell: number): number {
  return Math.floor(cell / BOARD_SIZE);
}
export function colOf(cell: number): number {
  return cell % BOARD_SIZE;
}

/** Face value of a tile. A blank ('?' or `blank: true`) is always worth 0. */
export function tileValue(letter: string, blank = false, rules: TileRules = RAFT_RULES): number {
  return blank ? 0 : (rules.values[letter] ?? 0);
}

/** 'row 6, column 3' — 1-based, for labels and screen readers. */
export function cellName(cell: number): string {
  return `row ${rowOf(cell) + 1}, column ${colOf(cell) + 1}`;
}
