// Reading the guesses (spec 4.8): what still fits, which guess was sharpest, and the Tide's own try at a code. Pure.
import { nextInts, otherSeat } from '@/kits/table-core-kit';
import type { Feat, Seat, SeedCursor } from '@/kits/table-core-kit';
import { FEATS } from './content';
import { allCodes, digits, feedback, roundScore } from './rules';
import type { CbState, Code, Row, Shape } from './rules';

const fits = (row: Row, code: readonly number[]): boolean => {
  const { e, n } = feedback(code, row.c);
  return e === row.e && n === row.n;
};
export const agrees = (rows: readonly Row[], code: readonly number[]): boolean => rows.every((row) => fits(row, code));
export const candidates = (shape: Shape, rows: readonly Row[]): Code[] => allCodes(shape).filter((code) => agrees(rows, code));

/** How many codes were still possible after each row. */
export function codesLeft(shape: Shape, rows: readonly Row[]): number[] {
  let left: readonly Code[] = allCodes(shape);
  return rows.map((row) => (left = left.filter((code) => fits(row, code))).length);
}

/** Number of the first guess that already rules this code out, or 0. */
export const contradicted = (rows: readonly Row[], code: readonly number[]): number => rows.findIndex((row) => !fits(row, code)) + 1;

export interface Sharpest {
  seat: Seat;
  /** 1 is the first guess. */
  guess: number;
  before: number;
  after: number;
}
/** The guess that ruled out the largest share, over both lanes. The one that solved it does not count. */
export function sharpest(shape: Shape, lanes: readonly [readonly Row[], readonly Row[]]): Sharpest | null {
  let best: Sharpest | null = null;
  const left = lanes.map((rows) => codesLeft(shape, rows));
  const total = allCodes(shape).length;
  for (let i = 0; i < Math.max(lanes[0].length, lanes[1].length); i++) {
    for (const seat of [0, 1] as const) {
      const row = lanes[seat][i];
      if (!row || row.e === shape.slots) continue;
      const before = i ? left[seat]![i - 1]! : total;
      const after = left[seat]![i]!;
      if (!best || before * best.after > best.before * after) best = { seat, guess: i + 1, before, after };
    }
  }
  return best;
}

/** Always guesses something that can still be right, picked from the seed. */
export function tideSolve(code: Code, seed: string, shape: Shape = { slots: 4, symbols: 6, repeats: true }): Row[] {
  const rows: Row[] = [];
  let left: readonly Code[] = allCodes(shape);
  let cursor: SeedCursor = { seed, n: 0 };
  while (rows.at(-1)?.e !== shape.slots) {
    const [[at], next] = nextInts(cursor, 1, left.length);
    cursor = next;
    const c = left[at!]!;
    const row: Row = { c, ...feedback(code, c) };
    rows.push(row);
    left = left.filter((x) => fits(row, x) && digits(x) !== digits(c));
  }
  return rows;
}

/** Notable moments of a finished match, at most one of each. A match that was called has none. */
export function featsOf(final: CbState): Feat[] {
  if (!final.over) return [];
  const feats: Feat[] = [];
  const played = final.rounds.filter((_, r) => roundScore(final, r));
  if (played.some((q) => q.ends.every((end, seat) => end === 'cracked' && q.rows[seat as Seat].length <= 4))) feats.push({ id: 'both-sharp', line: FEATS.bothSharp, feed: true });

  const fewest = ([0, 1] as const).map((seat) => Math.min(...played.filter((q) => q.ends[seat] === 'cracked').map((q) => q.rows[seat].length)));
  const least = Math.min(...fewest);
  if (least <= 3) feats.push({ id: 'swift', line: FEATS.swift(least), feed: true, ...(fewest[0] === fewest[1] ? {} : { seat: fewest[0] === least ? 0 : 1 }) });

  const stumped = ([0, 1] as const).filter((seat) => played.some((q) => q.ends[seat] === 'held'));
  if (stumped.length) feats.push({ id: 'safe-code', line: FEATS.safeCode, feed: false, ...(stumped.length === 1 ? { seat: otherSeat(stumped[0]!) } : {}) });
  return feats;
}
