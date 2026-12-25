// Authored lines chosen by a seeded pick. {a} and {b} are names, {n} the words left, {word} the longest find.
import type { Rank } from '../types';

export const CLOSING: Readonly<Record<Rank, readonly [string, string, string]>> = {
  1: [
    'The ring kept its own counsel that day.',
    'A shy one. It waved, mostly.',
    '{word} stopped by, and that was company enough.',
  ],
  2: ['A paw in the water. That counts.', 'Small ripples, good water.', '{word} got its feet wet first.'],
  3: ['{word} was the catch of the day.', 'The tide turned, and you two were there for it.', 'A pocketful of words and dry socks.'],
  4: [
    'Halfway up the rocks, and nobody got wet socks.',
    'A respectable tide. {word} saw to that.',
    'Half the shore under water, half still sunbathing.',
  ],
  5: ["A good day's combing. {n} stayed under.", 'High water, and {word} riding on top of it.', 'The good towel never stood a chance.'],
  6: [
    'So close you could hear the last {n} giggling.',
    '{word} and friends came in on a very big wave.',
    'The gulls had to find somewhere else to stand.',
  ],
  7: [
    'Every everyday word. {a} and {b}, take a bow.',
    'Not one word left on the seabed. {a} and {b} checked.',
    'King Tide. The anemone has asked for a lie-down.',
  ],
};

/** For a full common list where only one of you had time. */
export const BRIMMING_CLOSING = 'Full to the brim, every everyday word of it.';
export const SOUNDINGS_SUFFIX = 'A little plumb line never hurt anyone.';

/** Otter commentary: under the gauge now and then, and on the day card. Never about who did less. */
export const CHATTER: readonly string[] = [
  'I had that one. In my head. Yesterday.',
  "It's always a seven-letter word hiding in plain sight.",
  'The anemone says thank you. I think. It waved.',
  'Two paws on one list. Best kind of list.',
  'I can feel another one in my whiskers.',
  'If you say the letters out loud, the crabs join in.',
  'Try it backwards. I do that with maps.',
  'Someone small is under that petal. Do not mind her.',
  'I floated on my back and thought of three. Forgot all three.',
  'Endings are where the easy ones live.',
  'That one tasted of salt and good spelling.',
  'I would clap, but I am holding a clam.',
  'Seven letters. I have eaten bigger breakfasts.',
  'Look away and look back. The petals say something else now.',
  'The heart letter goes in the middle. Also in the word. Also in the middle of the word.',
  'I am not saying there is a good one left. I am humming near it.',
  'Doubles are allowed. Doubles are encouraged.',
  'A word a day keeps the barnacles away.',
  'My cousin once found nine letters. We do not invite him.',
  'Give the petals a sway. It helps me, and I am not even playing.',
];
