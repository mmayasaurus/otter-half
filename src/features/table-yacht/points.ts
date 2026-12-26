// What dice are worth in each drawer, and the sums of a card. Pure numbers: no state, no text.
import { countFaces, sumDice } from '@/kits/table-dice-kit';

/** Fixed for ever: the index is what stored matches mean by a drawer. */
export type Box = 0 | 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8 | 9 | 10 | 11 | 12;
export type Card = readonly (number | null)[];

export const BOXES: readonly Box[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
export const THREE = 6, FOUR = 7, HOUSE = 8, SHORT = 9, LONG = 10, FIVE = 11, ANY = 12;
/** Boxes below this are Ones to Sixes. */
export const LOWER_FROM = 6;
export const BONUS_AT = 63;
export const BONUS = 35;

const longestRun = (counts: readonly number[]): number => {
  let best = 0;
  for (let face = 1, run = 0; face <= 6; face++) {
    run = counts[face]! > 0 ? run + 1 : 0;
    best = Math.max(best, run);
  }
  return best;
};

export function points(dice: readonly number[], box: Box): number {
  const counts = countFaces(dice);
  if (box < LOWER_FROM) return counts[box + 1]! * (box + 1);
  const most = Math.max(...counts);
  switch (box) {
    case THREE: return most >= 3 ? sumDice(dice) : 0;
    case FOUR: return most >= 4 ? sumDice(dice) : 0;
    case HOUSE: return counts.includes(3) && counts.includes(2) ? 25 : 0;
    case SHORT: return longestRun(counts) >= 4 ? 30 : 0;
    case LONG: return longestRun(counts) >= 5 ? 40 : 0;
    case FIVE: return most === 5 ? 50 : 0;
    default: return sumDice(dice);
  }
}

/** Ones to Sixes, which is all the bonus looks at. */
export const upper = (card: Card): number => card.slice(0, LOWER_FROM).reduce<number>((sum, v) => sum + (v ?? 0), 0);
export const bonus = (card: Card): number => (upper(card) >= BONUS_AT ? BONUS : 0);
/** Every drawer plus the bonus. A Head Start is added by whoever shows a match total. */
export const cardTotal = (card: Card): number => card.reduce<number>((sum, v) => sum + (v ?? 0), 0) + bonus(card);

const MOST = [5, 10, 15, 20, 25, 30, 30, 30, 25, 30, 40, 50, 30] as const;

/** Can this card still get to (or is it already past) the bonus? */
export const bonusInReach = (card: Card): boolean =>
  upper(card) + card.slice(0, LOWER_FROM).reduce<number>((sum, v, i) => sum + (v === null ? MOST[i]! : 0), 0) >= BONUS_AT;

/** The most points the open drawers of a card could still bring, bonus included. */
export function maxLeft(card: Card, open: readonly Box[]): number {
  const drawers = open.reduce<number>((sum, b) => sum + MOST[b], 0);
  return drawers + (bonus(card) === 0 && open.some((b) => b < LOWER_FROM) && bonusInReach(card) ? BONUS : 0);
}
