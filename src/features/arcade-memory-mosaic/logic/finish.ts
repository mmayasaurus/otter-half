// Who does the paperwork of a finish, who is paid for a solo one, and what the feed says (spec 4.7 and 7).
import type { OwedShells, PuzzleDoc, Seat } from '../types';

/** How long the phone that did not place the last piece waits for the one that did. */
export const SETTLE_AFTER_MS = 10_000;
export const settleDelay = (doneBy: Seat, mySeat: Seat): number => (doneBy === mySeat ? 0 : SETTLE_AFTER_MS);

/**
 * What the member on this seat may claim when their phone shows the finish: a surprise pays both, an ordinary mosaic
 * pays the one who made every join, and a shared one pays through the couple's milestone instead.
 */
export function owedTo(puzzle: Pick<PuzzleDoc, 'gift'>, tally: readonly [number, number], seat: Seat): OwedShells | undefined {
  if (puzzle.gift) return 'gift';
  return tally[seat] > 0 && tally[seat === 0 ? 1 : 0] === 0 ? 'solo' : undefined;
}

export const soloShells = (pieces: number): number => (pieces <= 24 ? 5 : 10);

export interface FinishLine {
  /** The writing phone belongs to the member who placed the last piece. */
  mine: boolean;
  pieces: number;
  both: boolean;
  /** The author of a surprise. */
  surpriseFrom?: string;
}

/** The feed speaks for the phone that writes. When the finisher dropped off, the other one only says what it saw. */
export function finishText({ mine, pieces, both, surpriseFrom }: FinishLine): string {
  if (!mine) return `saw the last piece of a ${surpriseFrom ? 'surprise' : `${pieces}-piece`} mosaic go in`;
  return surpriseFrom ? `finished a surprise mosaic from ${surpriseFrom}` : `finished a ${pieces}-piece mosaic${both ? ' together' : ''}`;
}
