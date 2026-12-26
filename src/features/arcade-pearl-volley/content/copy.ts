// Every word of the game (spec section 6). Warm, dry, short; nobody is ever blamed for a pearl that slipped past.
import type { ComfortLevel, LocalMode, ModeId } from '../logic/types';
import type { Shape } from '../logic/currents';

export const GAME = 'arcade-pearl-volley';
export const TITLE = 'Pearl Volley';

/** By shape, then gentle, steady, strong. No directions: left and right are swapped for the two players. */
export const CURRENT_NAMES: Readonly<Record<Shape, readonly [string, string, string]>> = {
  single: ['Lazy Ribbon', 'Middling Pull', 'Big Shrug'],
  together: ['Two Whispers', 'Double Drift', 'Long Lean'],
  crossed: ['Soft Zigzag', 'Kelp Weave', 'Crosspatch'],
};

type Line = (name: string) => string;

/** `close` is a margin of one or two. */
export const MY_WIN = {
  close: ['Yours, by a whisker.', 'That was close. That was also yours.', 'Seven, just about.'],
  clear: ['The pearl likes you today.', 'Your pool, today.', 'Smooth paws. That one is yours.'],
} as const;

export const THEIR_WIN: Readonly<Record<'close' | 'clear', readonly [Line, Line, Line]>> = {
  close: [
    (name) => `Close water. ${name}'s this time.`,
    (name) => `One good bounce in it, and ${name} had it.`,
    (name) => `${name}, by a tail.`,
  ],
  clear: [
    (name) => `${name} takes the pool.`,
    (name) => `The pearl went home with ${name}.`,
    (name) => `${name} had the tide today.`,
  ],
};

export const RALLY_LINES: readonly [Line, Line, Line, Line, Line] = [
  (count) => `${count}, together.`,
  () => 'That one had legs.',
  () => 'The pearl wanted a rest.',
  (count) => `${count}. Not a bad place to stop.`,
  () => 'Four paws, one pearl.',
];
export const RALLY_BEST = 'A new best. Look at you two.';

const ONES = ['Zero', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve',
  'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
const TENS = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
/** 23 → 'Twenty-three'; from a hundred on the figures are kinder to read. */
export function inWords(n: number): string {
  if (n < 20) return ONES[n];
  if (n >= 100) return String(n);
  const rest = n % 10;
  return rest ? `${TENS[Math.floor(n / 10)]}-${ONES[rest].toLowerCase()}` : TENS[n / 10];
}

export const PEBBLE_SAYS: readonly string[] = [
  'Oh. Were we playing?',
  'The current did that.',
  "I'll allow it.",
  'I was mostly admiring the pearl.',
  'My left paw was asleep. Both, actually.',
  'Good splashing. I noticed some of it.',
  'We should do this again after my nap.',
  'I had a plan. It floated off.',
  'That pearl has opinions.',
  'Seven is plenty. I only know up to six.',
];

export const RALLY_CALLS: Readonly<Record<10 | 20 | 30, readonly [string, string, string]>> = {
  10: ['Still going!', 'Ten already!', 'Warming up!'],
  20: ["Don't look down.", 'Twenty. Breathe.', 'The fish are watching.'],
  30: ['Nobody blink.', 'Is this still one rally?', 'Somebody write this down.'],
};

export const MODES: Readonly<Record<ModeId, { title: string; blurb: string }>> = {
  sofa: { title: 'Same phone', blurb: 'Phone flat between you, one thumb each. First to seven.' },
  pebble: { title: 'Play Pebble', blurb: 'The resident otter is always up for one. Sort of.' },
  rally: { title: 'Keep it up', blurb: 'One pearl, both of you on the same side. How long can it last?' },
  live: { title: 'Two phones', blurb: 'Your own end of the pool each. First to seven.' },
  'rally-live': { title: 'Keep it up, two phones', blurb: 'One long rally, wherever you both are.' },
};

export const COMFORT_LINE: Readonly<Record<ComfortLevel, string>> = {
  calm: 'A wide float. More room to catch the pearl.',
  rolling: 'A middling float.',
  choppy: 'A narrow float. Every catch is a stretch.',
};
export const PEBBLE_LINE: Readonly<Record<ComfortLevel, string>> = {
  calm: 'Pebble is half asleep.',
  rolling: 'Pebble is paying attention.',
  choppy: 'Pebble has had breakfast.',
};

export const HOW_TO = [
  { id: 'slide', title: 'Slide', body: 'Drag anywhere on your side. Your otter follows.' },
  { id: 'aim', title: 'Aim', body: 'Middle of the paws goes straight. The edges send it wide. Swipe as you hit for a curl.' },
  { id: 'read', title: 'Read the water', body: 'The moving lines bend the pearl. First to seven.' },
] as const;

export const copy = {
  guest: 'Guest',
  pebble: 'Pebble',
  bestBadge: 'Best on the sofa',
  court: 'Pearl Volley court. A timed game: slide your otter left and right to bat the pearl back.',
  hero: 'Two otters batting a pearl across a tide pool',
  best: (n: number): string => `Best ${n}`,
  noBest: 'No best yet',
  status: { match: 'Match pearl', last: 'Next one takes it', up: "Pearl's up", just: 'Just!' },
  spoken: (a: number, b: number): string => `${a} to ${b}`,
  pips: (name: string, n: number): string => `${name}: ${n} of 7`,
  count: 'Returns',
  seat: {
    title: (mode: LocalMode): string => (mode === 'rally' ? 'Keep it up' : 'Ends of the pool'),
    swap: 'Swap ends',
    play: 'Play',
    chip: (name: string, level: string): string => `${name}: ${level} float. Tap to change it for this match.`,
    note: 'Lay the phone flat between you. Tap a float to change it for this match.',
    back: 'Back to the lobby',
  },
  lobby: {
    how: 'How to play',
    ready: 'Got it',
    rallies: 'Best rallies',
    sofa: 'Sofa',
    phones: 'Two phones',
    none: 'No rally yet',
    looks: 'Pearl looks',
    looksHint: 'A long rally together opens the next one, for both of you.',
    opens: (n: number): string => `Opens at a rally of ${n}`,
    recent: 'Recent matches',
    recentTitle: (score: string, mode: string): string => `${score}, ${mode}`,
    left: (score: string): string => `Left at ${score}, unfinished`,
    where: { sofa: 'same phone', live: 'two phones' },
    lookFailed: 'That pearl would not stay put. Try once more in a moment.',
  },
  result: {
    again: 'Dip again',
    swap: 'Swap ends',
    lobby: 'Back to the lobby',
    longest: (n: number): string => `Longest rally ${n}`,
    best: (n: number): string => `Best together ${n}`,
    first: 'Your first one together',
    returns: (n: number): string => (n === 1 ? 'return' : 'returns'),
    waiting: (name: string): string => `Waiting for ${name}`,
    wants: (name: string): string => `${name} wants to dip again`,
    imIn: "I'm in",
    skip: 'Tap to skip',
    guest: 'A friendly one. It stays between you and the pool.',
    looks: (name: string): string => `${name} is open. Find it under Pearl looks.`,
    unsaved: 'Kept on this phone. It will count once you are back online.',
    unfinished: (score: string): string => `Left at ${score}. We'll call that one unfinished.`,
    drifted: 'That one drifted off. No harm done.',
    drifting: 'Unfinished',
    winner: (name: string): string => `${name} takes it`,
  },
  live: {
    held: (name: string): string => `${name} has paused`,
    heldBody: 'The pearl is waiting in the middle. The rally starts over when they are back.',
    leave: 'Leave',
    leaveTitle: (score: string): string => `Leave at ${score}?`,
    leaveBody: 'This one will be kept as unfinished.',
    leaveRally: 'Leave this rally?',
    leaveRallyBody: "It won't be counted.",
    stay: 'Stay',
    solo: 'Play Pebble while you wait',
    floats: 'Your floats',
    comfortNote: 'This float is set for the match. A change counts from the next one.',
  },
  feed: {
    match: (score: string): string => `played Pearl Volley, ${score}`,
    rally: (n: number): string => `kept the pearl up for ${n} returns`,
  },
} as const;
