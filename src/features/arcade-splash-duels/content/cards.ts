// One card per splash: title, verb line (2-5 words), blurb (at most 50 characters) and two how-to sentences.
import type { SplashId } from '../logic/types';

export interface SplashCard { title: string; verb: string; icon: string; blurb: string; howTo: readonly [string, string] }

export const CARDS: Readonly<Record<SplashId, SplashCard>> = {
  'quick-paws': {
    title: 'Quick Paws', verb: 'Tap when the fish jumps', icon: '🐟',
    blurb: 'Five jumps, two sneaky leaves.',
    howTo: ['Tap anywhere the moment the sprat leaps.', 'Leaf? Not a fish. Wait for the sprat.'],
  },
  'heave-ho': {
    title: 'Heave Ho', verb: 'Tap on every swell', icon: '🪢',
    blurb: 'Keep the beat and the rope comes with you.',
    howTo: ['Tap as each crest meets the grip line. Dead on pulls hardest.', 'Flat water means rest your paws.'],
  },
  'number-nibbles': {
    title: 'Number Nibbles', verb: 'Pick the right answer', icon: '🦪',
    blurb: 'Ten bite-sized sums, three clams each.',
    howTo: ['Tap the clam that holds the answer.', 'Finish all ten early for a little extra.'],
  },
  'shell-count': {
    title: 'Shell Count', verb: 'How many shells?', icon: '🐚',
    blurb: 'A quick look, a wave, a guess.',
    howTo: ['Shells show for a moment, then a wave covers them. Pick how many.', 'Pebbles don\'t count.'],
  },
  'thumb-type': {
    title: 'Thumb Type', verb: 'Type the word', icon: '⌨️',
    blurb: 'Five short words, two busy thumbs.',
    howTo: ['Tap the letters on the driftwood sign, in order.', 'A wrong key needs no undoing. Just hit the right one.'],
  },
  'tide-order': {
    title: 'Tide Order', verb: 'Pop them in order', icon: '🫧',
    blurb: 'One to twelve, then back again.',
    howTo: ['Pop the bubbles from 1 to 12 on the flood, then 12 to 1 on the ebb.', 'Up to twelve, then back down.'],
  },
};
