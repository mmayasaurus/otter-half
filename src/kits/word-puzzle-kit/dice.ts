// The tide dice and swell dice (spec 6.1). An original set, built from our dictionary's letter frequencies:
// two all-vowel dice, one odd-letter die, 37 vowel faces of 96 on the sixteen tide dice.
import type { Stream } from './stream';

const die = (faces: string): readonly string[] => Object.freeze(faces.split(' '));

const TIDE_DICE = [
  'a e i o u e', 'a a e e i o', 'j qu x z k v', 'e a t r n s',
  'e o t r l d', 'e i t n s c', 'e a r l m p', 'e u n s h g',
  'e o t d b f', 'e i r n y w', 'a o t s l c', 'a i r d m h',
  'a u n l p g', 'o i t n s d', 'o i r l c h', 'u m p b f y',
].map(die);

const SWELL_DICE = [
  'e a t r s l', 'e i n d c g', 'e o t n m h',
  'e a r s p w', 'e u t l d y', 'e i r n s b',
  'a o t c h g', 'a i n l m p', 'i o u r s d',
].map(die);

export const GRID_DICE: Readonly<Record<4 | 5, readonly (readonly string[])[]>> = Object.freeze({
  4: Object.freeze([...TIDE_DICE]),
  5: Object.freeze([...TIDE_DICE, ...SWELL_DICE]),
});

/** Shuffles the dice, then rolls one into each cell in reading order. */
export function rollDice(stream: Stream, size: 4 | 5): string[] {
  const dice = GRID_DICE[size];
  const order = stream.shuffle(dice.map((_, i) => i));
  return order.map((d) => dice[d][stream.below(6)]);
}
