// Barnacle's lines for this game. One dry line each; nothing here ever comments on what was shared or passed.
import { barnacle } from '@/kits/party-play-kit';

export const LINES = {
  pass: [
    'Skip. Plenty more in the sea.',
    'Back it goes.',
    'Not that one. Fair.',
    'Returned to the deep, no questions asked.',
    'Next. The deck is not offended.',
    'That one can wait for another tide.',
  ],
  'otter.share': [
    "The otter says: share. Don't look at me.",
    'The otter says: share. Both paws up.',
    'Share. The otter was very sure about it.',
    'A share, says the otter, and then a yawn.',
    'The otter pats the share pile. Twice.',
    'Share. The whiskers have spoken.',
  ],
  'otter.dare': [
    'The otter says: dare.',
    'Dare. The otter did a little spin first.',
    'The otter points at dare and refuses to explain.',
    'A dare. The otter looks far too pleased.',
    'Dare, says the otter, from a safe distance.',
    'The otter taps the dare pile and dives.',
  ],
  sent: [
    'Off it goes.',
    'Away on the tide.',
    'Card down. Nicely done.',
    'That one is out at sea.',
    'Launched, and only slightly damp.',
    'Down it goes, right side up.',
  ],
  bottle: [
    'That one came by bottle.',
    'Straight from the cork.',
    'That was not in the box. That was for you.',
    'Hand-corked, that one.',
    'It has been drifting your way for a while.',
    'The sea delivers, eventually.',
  ],
  wrap: [
    'Good game. Cards down.',
    'The deck goes back in its shell.',
    'All cards accounted for. Mostly dry.',
    'That will do nicely.',
    'Deck squared, lantern low.',
    'Enough is a fine number of cards.',
  ],
} as const satisfies Record<string, readonly string[]>;

export type LineSet = keyof typeof LINES;
export const line = (set: LineSet, seed: string): string => barnacle.pick(`${set}:${seed}`, LINES[set]);
export const RESTING_LINE = "That card is resting. Here's another.";
