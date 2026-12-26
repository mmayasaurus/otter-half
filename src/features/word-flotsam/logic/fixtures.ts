// Letters with a known content, checked against the real dictionary in the tests that use them.

/** LANTERN: two n's, and enough small words for a scoring example. */
export const FIXTURE_A = {
  letters: ['l', 'a', 'n', 't', 'e', 'r', 'n'],
  catch: 'lantern',
  sam: ['lantern', 'antler', 'learn', 'rent', 'tan'],
  robin: ['lantern', 'rental', 'learn', 'neat', 'late', 'ant'],
} as const;

/** PAINTER: three words use all seven letters. */
export const FIXTURE_B = {
  letters: ['r', 'p', 'a', 't', 'n', 'i', 'e'],
  catches: ['painter', 'pertain', 'repaint'],
} as const;

/** Ten knots with the word they were made from. */
export const FIXTURE_KNOTS: readonly (readonly [knot: string, answer: string])[] = [
  ['drite', 'tired'], ['lhsoa', 'shoal'], ['cebha', 'beach'], ['rcadh', 'chard'],
  ['nlogao', 'lagoon'], ['bbleep', 'pebble'], ['rpeipl', 'ripple'],
  ['rrcunet', 'current'], ['lhtsiwe', 'whistle'], ['nkbtale', 'blanket'],
];
