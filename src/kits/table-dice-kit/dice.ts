// The only place dice values are created. Pure: the cursor goes in, the dice and the next cursor come out.
import { nextInts, type SeedCursor } from '@/kits/table-core-kit';
import { MAX_DICE, MAX_SIDES, MIN_SIDES } from './types';

/** `count` dice with `sides` faces (default 6). Values are 1..sides. Same cursor in, same dice out. */
export function rollDice(cur: SeedCursor, count: number, sides = 6): [number[], SeedCursor] {
  if (!Number.isInteger(sides) || sides < MIN_SIDES || sides > MAX_SIDES) {
    throw new RangeError('rollDice: sides must be a whole number from 2 to 20');
  }
  if (!Number.isInteger(count) || count < 0 || count > MAX_DICE) {
    throw new RangeError('rollDice: count must be a whole number from 0 to 12');
  }
  if (count === 0) return [[], cur];
  const [ints, next] = nextInts(cur, count, sides);
  return [ints.map((v) => v + 1), next];
}

/** Re-roll every slot that is not held. Fresh values fill the unheld slots in ascending slot order. */
export function rerollUnheld(
  cur: SeedCursor,
  dice: readonly number[],
  held: readonly boolean[],
  sides = 6,
): { dice: number[]; kept: boolean[]; rolled: number; cur: SeedCursor } {
  if (dice.length > MAX_DICE) throw new RangeError('rollDice: count must be a whole number from 0 to 12');
  const kept = dice.map((_, i) => held[i] === true);
  const rolled = kept.filter((k) => !k).length;
  const [fresh, next] = rollDice(cur, rolled, sides);
  let used = 0;
  return { dice: dice.map((v, i) => (kept[i] ? v : fresh[used++]!)), kept, rolled, cur: next };
}

/** Pips on real faces; blank and hidden dice count for nothing. */
export function sumDice(dice: readonly number[]): number {
  return dice.reduce((sum, v) => (v >= 1 ? sum + v : sum), 0);
}

/** `result[f]` = how many dice show f. Index 0 is always 0; anything outside 1..sides is ignored. */
export function countFaces(dice: readonly number[], sides = 6): number[] {
  const counts = new Array<number>(sides + 1).fill(0);
  for (const v of dice) if (Number.isInteger(v) && v >= 1 && v <= sides) counts[v]! += 1;
  return counts;
}

/** Exactly two real dice, and they match. */
export function isDoubles(dice: readonly number[]): boolean {
  const real = dice.filter((v) => v >= 1);
  return real.length === 2 && real[0] === real[1];
}
