// Three whole games written down move by move. The tests replay them; nothing in the app loads this file.
import type { Seat, TaggedMove } from '@/kits/table-core-kit';
import { game } from './rules';
import type { YachtMove } from './rules';

export const GOLDEN_SEED = 'otter-yacht';

/** One line per turn. `r00000` opens every turn. */
export const D1: [string[], string[]] = [
  [
    'r01001 r11101 s12', 'r10101 r01011 s1', 'r11000 r11000 s0', 'r00010 r01111 s9', 'r00110 r10111 s2', 'r00001 r01001 s3', 'r01000 r01011 s8',
    'r01001 r01001 s4', 'r11011 s10', 'r00100 r01100 s5', 'r01001 r01001 s7', 'r01000 r01000 s6', 'r01010 r01110 s11',
  ],
  [
    'r01001 r01111 s2', 'r01110 r11110 s7', 'r10010 r10010 s1', 'r11100 r11100 s3', 'r00000 r10101 s6', 's8', 'r01101 r01101 s4',
    'r10111 r10111 s9', 'r01000 r01011 s5', 'r10110 r10110 s0', 'r01111 s10', 'r01100 s12', 'r00110 r00111 s11',
  ],
];
export const L1: [string[], string[]] = [
  ['r01001 r11101 s12', 'r10100 r11011 s7', 'r11000 r11000 s11', 'r00010 r01111 s9', 'r00110 r10111 s8', 'r10000 r11000 s6', 'r01001 r10111 s10'],
  ['r10010 r10011 s12', 'r11101 r11101 s7', 'r10010 r10010 s11', 'r11101 s8', 'r01010 r10010 s6', 'r01111 r01111 s9', 'r11101 r01111 s10'],
];
/** Turns alternate, seat 1 first. */
export const T1: string[] = [
  'r01001 r01111 s2', 'r01001 r11101 s12', 'r01110 r11110 s7', 'r10101 r01011 s1', 'r10010 r10010 s0', 'r11000 r11000 s5', 'r11100 r11100 s3',
  'r00010 r01111 s9', 'r10100 r11101 s6', 'r00000 r10111 s11', 'r00000 r00001 s4', 'r01001 r01111 s8', 'r10111 s10',
];

export const movesOf = (seat: Seat, turn: string): TaggedMove<YachtMove>[] =>
  ['r00000', ...turn.split(' ')].map((code) => ({ seat, move: game.decode!(code) }));

/** Turn about, seat 0 first. */
export const alternate = ([a, b]: [string[], string[]]): TaggedMove<YachtMove>[] =>
  a.flatMap((turn, i) => [...movesOf(0, turn), ...movesOf(1, b[i]!)]);
