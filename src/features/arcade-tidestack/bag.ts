// The fair bag: each of the nine shapes exactly once per bag, plus a pearl in every third bag.
// The only random numbers the simulation ever draws come through here.

import { BAG_KINDS, type PieceKind } from './pieces';

/** The one method of the platform generator the bag needs: a uniform integer, both ends included. */
export interface IntRng {
  int(min: number, max: number): number;
}

/** Pieces in bag number `b` (from 0): nine, or ten with the pearl when b % 3 === 2. */
export function bagSize(b: number): number {
  return b % 3 === 2 ? 10 : 9;
}

/** Bag number `b`, shuffled with Fisher–Yates. Draws exactly `bagSize(b) - 1` numbers from `r`. */
export function makeBag(b: number, r: IntRng): PieceKind[] {
  const bag: PieceKind[] = BAG_KINDS.slice();
  if (b % 3 === 2) bag.push('pearl');
  for (let i = bag.length - 1; i >= 1; i--) {
    const j = r.int(0, i);
    const tmp = bag[i];
    bag[i] = bag[j];
    bag[j] = tmp;
  }
  return bag;
}

/** The endless stream of pieces for one seed, readable at any index (used by the co-op well). */
export interface PieceStream {
  /** The piece at stream position `index` (0-based). */
  at(index: number): PieceKind;
  /** The next `count` pieces from `index`. */
  slice(index: number, count: number): PieceKind[];
}

export function createStream(r: IntRng): PieceStream {
  const dealt: PieceKind[] = [];
  let bagNo = 0;
  const fill = (upTo: number): void => {
    while (dealt.length <= upTo) {
      const bag = makeBag(bagNo, r);
      bagNo += 1;
      for (let i = 0; i < bag.length; i++) dealt.push(bag[i]);
    }
  };
  return {
    at(index) {
      fill(index);
      return dealt[index];
    },
    slice(index, count) {
      fill(index + count);
      return dealt.slice(index, index + count);
    },
  };
}

/** Which bag stream position `index` falls in, and how many pieces of that bag come before it. */
export function bagOf(index: number): { bagNo: number; offset: number } {
  const cycle = Math.floor(index / 28);
  const rest = index - cycle * 28;
  if (rest < 9) return { bagNo: cycle * 3, offset: rest };
  if (rest < 18) return { bagNo: cycle * 3 + 1, offset: rest - 9 };
  return { bagNo: cycle * 3 + 2, offset: rest - 18 };
}
