// Every bank of words on the Shelf (spec section 6). All of it is made up here: no real film, book, show, album, game,
// maker or service is named anywhere in this feature.
import type { Kind, Mood, Otters, PickHow } from './types';

interface KindCopy {
  label: string;
  many: string;
  emoji: string;
  going: string;
  finished: string;
  /** "We've seen this already" */
  already: string;
}
export const KINDS: Record<Kind, KindCopy> = {
  film: { label: 'Film', many: 'films', emoji: '🎬', going: 'Watching', finished: 'Watched', already: 'seen' },
  series: { label: 'Series', many: 'series', emoji: '📺', going: 'Watching', finished: 'Watched', already: 'seen' },
  book: { label: 'Book', many: 'books', emoji: '📖', going: 'Reading', finished: 'Read', already: 'read' },
  podcast: { label: 'Podcast', many: 'podcasts', emoji: '🎙️', going: 'Listening', finished: 'Heard', already: 'heard' },
  album: { label: 'Album', many: 'albums', emoji: '💿', going: 'Listening', finished: 'Heard', already: 'heard' },
  game: { label: 'Game', many: 'games', emoji: '🎮', going: 'Playing', finished: 'Played', already: 'played' },
  other: { label: 'Other', many: 'other things', emoji: '✨', going: 'On it', finished: 'Done', already: 'done' },
};
export const KIND_IDS = Object.keys(KINDS) as Kind[];
export const countOf = (kind: Kind, n: number): string =>
  `${n} ${n === 1 ? (kind === 'other' ? 'other thing' : KINDS[kind].label.toLowerCase()) : KINDS[kind].many}`;

export const MOODS: Record<Mood, { label: string; emoji: string }> = {
  cozy: { label: 'Cozy', emoji: '🧦' },
  tense: { label: 'Tense', emoji: '😬' },
  funny: { label: 'Funny', emoji: '😄' },
  clever: { label: 'Clever', emoji: '🧠' },
  weepy: { label: 'Weepy', emoji: '🥲' },
  background: { label: 'Background', emoji: '🫧' },
};
export const MOOD_IDS = Object.keys(MOODS) as Mood[];

export const OTTERS: Record<Otters, string> = {
  1: 'Swam away',
  2: 'Trod water',
  3: 'A pleasant float',
  4: 'Happy splashing',
  5: 'Paws held forever',
};
export const OTTER_WORD: Record<Otters, string> = { 1: 'One', 2: 'Two', 3: 'Three', 4: 'Four', 5: 'Five' };
export const ottersInWords = (n: Otters): string => `${OTTER_WORD[n].toLowerCase()} ${n === 1 ? 'otter' : 'otters'}`;

export type Band = 'twin' | 'near' | 'split' | 'shores';
export const HEADLINES: Record<Band, string> = {
  twin: 'Same otters!',
  near: 'Near enough',
  split: 'Split decision!',
  shores: 'Opposite shores!',
};
export const LINES: Record<Band, readonly string[]> = {
  twin: [
    'Two otters, one brain.',
    'You could have shared a clam.',
    'Suspiciously in sync.',
    'Somebody was peeking. Nobody was peeking.',
    'Same number, two clams, no rehearsal.',
    'The raft tilts neither way.',
    'One opinion, served twice.',
    'You may now finish each other\'s popcorn.',
    'Matching otters. Matching jumpers next.',
    'That settles that, and rather quickly.',
  ],
  near: [
    'One otter apart. Hardly a ripple.',
    'Close enough to hold paws.',
    'A rounding error with whiskers.',
    'Nearly twins. One of you blinked.',
    'You agree, give or take a paw.',
    'One otter paddled off for snacks.',
    'The same tune, one note along.',
    'Within splashing distance.',
    'You can still share a blanket on this one.',
    'A gentle lean to one side of the raft.',
  ],
  split: [
    'One of you had a lovely evening.',
    'Same sofa, different film.',
    'This is what the comments are for.',
    'Healthy. Probably.',
    'The jury is out, and it took both cushions.',
    'Somewhere between you is a very confused otter.',
    'Two tides, one beach.',
    'File under: to be discussed over toast.',
    'You will be quoting this at each other for months.',
    'The sofa has a north end and a south end now.',
    'Both correct. Awkward.',
    'An excellent reason to talk with your mouths full.',
    'The otters have called a short recess.',
    'It takes all sorts to fill a shelf.',
  ],
  shores: [
    'Did you two watch the same thing?',
    'The otters are waving at each other from very far away.',
    'There is a whole sea in between, and it is delightful.',
    'Someone fetch a boat. And a moderator.',
    'As far apart as five otters can get.',
    'One standing ovation, one early swim home.',
    'Frame this. It will never be settled.',
    'The lighthouse can see both of you, but only just.',
  ],
};

export const VERDICT_PLACEHOLDERS: readonly string[] = [
  'The bit with the ladder.',
  "I'd watch the dog's spin-off.",
  'Lost me at the boat.',
  'Cried. Will deny it.',
  'The hat did most of the acting.',
  'Twenty minutes too long, all of them rain.',
  'I guessed it, then I un-guessed it.',
  'Everyone needed a snack and a nap.',
  'I would live in that kitchen.',
  'Good coats. Baffling choices.',
  'Best enjoyed sideways, under a blanket.',
  'I have questions about the goose.',
];

/** Under "Tonight: …", by how it was chosen. {name} is whoever chose. */
export const PICKED: Record<PickHow, readonly string[]> = {
  match: ['You both fancied it.', 'Two yeses, zero negotiations.', 'Picked by both of you, separately, on purpose.'],
  tide: ["The tide's choice. Take it up with the moon.", 'It washed up closest to the sofa.', 'The sea has spoken, and it has decent taste.'],
  keen: ['Both keen, never quite now. Until tonight.', 'Its moment has come at last.', 'You both pawed this one ages ago.'],
  solo: ['{name} went ahead with this one.', '{name} got the evening going.', 'Chosen by {name}, with room for one more on the sofa.'],
  'only-one': ['The only one that fit. Destiny.', 'One candidate, elected unopposed.', 'A shortlist of one. Very efficient.'],
};

export const NO_OVERLAP: readonly string[] = [
  'No overlap tonight. No harm done.',
  'Your swipes passed like ships. Small, polite ships.',
  'Two evenings, side by side. The tide can help.',
  'Nothing in common but the sofa, for now.',
  'Different currents tonight. Happens to the best rafts.',
];

export const PUT_UP: readonly string[] = [
  'Up it goes. Another?',
  'Tock. On the shelf.',
  "That's up. What else?",
  'The shelf creaks happily.',
  'Filed under soon.',
  'Up there with the good ones. More?',
];

export const DRIFTED: readonly string[] = [
  'Off it floats. No hard feelings.',
  "Life's short and the sea is full of films.",
  'Waved off from the pier.',
  'Gone with the tide. More room on the shelf.',
];

/** Titles nobody has made yet: field hints here, and the names every test and picture uses. */
export const INVENTED: readonly string[] = [
  'Nine Quiet Ferries',
  'Soup at Midnight',
  "The Understudy's Umbrella",
  'A Lighthouse for Beginners',
  'Marmalade Weather',
  'The Third Oar',
  'Notes from a Small Pier',
  'Seven Kinds of Fog',
  'The Goose Accountant',
  'Borrowed Wellingtons',
  'The Last Allotment Key',
  'The Moth Who Kept Receipts',
  'Postcards to a Barnacle',
  'Tuesday, Continued',
  'The Slowest Heist',
  'A Brief History of Our Shed',
  'Teaspoons at Dawn',
  'The Cartographer Forgets',
  'Low Tide, High Tea',
  'Eleven Unanswered Doorbells',
];

/** A steady choice from a bank: the same seed always gives the same line. */
export function steady<T>(bank: readonly T[], seed: string): T {
  let h = 0x811c9dc5;
  for (let i = 0; i < seed.length; i++) h = Math.imul(h ^ seed.charCodeAt(i), 0x01000193) >>> 0;
  return bank[h % bank.length] as T;
}

export const OFFLINE_LINE = 'Out of range. It all still works and will sync.';
