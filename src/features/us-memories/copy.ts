// Driftwood's words (spec 6.3). A friendly host who is fond of you both; never a nudge about what someone has not done.
import type { ChipId, LaughType } from './model';

export const TITLE_HINTS = [
  'The night the tent gave up',
  'First pancakes in the new place',
  'Caught in the rain on purpose',
  'The long way home',
  'Sunday, nothing planned, perfect',
  'That tiny bakery',
  'We finally fixed the shelf',
  'Train picnic',
  'The song that was on',
  'Soup at midnight',
  'The dog who chose us',
  'One umbrella, two people',
];

export const SIDE_NUDGES = [
  'What do you remember most?',
  "The bit you'd tell a friend",
  'One detail only you noticed',
  'What were you thinking right then?',
  'What made you laugh?',
  'What would you do again tomorrow?',
  'What did it smell, sound or taste like?',
  'Which second would you keep?',
  'What surprised you about it?',
  'How did you feel on the way home?',
];

export const RESURFACE_HEADERS = [
  'Remember this?',
  'This one floated back up',
  'From the vault, with love',
  'Still funny?',
  'Fished this out for you two',
  'Exhibit A',
  'The tide found this one',
  'A classic, freshly rinsed',
];

export const BANKED = ['Banked.', 'In the vault.', 'Saved for a rainy day.', 'Filed under: us.', 'Lid down, giggle safe.', 'That one earns interest.'];

export const KEPT = ['Kept.', "That one's safe now.", 'Washed up and staying.', 'On the pile it goes.', 'The beach looks better already.', 'Good one to hold on to.'];

export const EMPTY_CHIP: Record<Exclude<ChipId, 'all'>, string> = {
  photos: 'Any memory can carry up to six. Blurry ones are welcome.',
  dates: 'An evening out, an evening in, a walk with snacks. They all wash up here.',
  firsts: 'The first time you try something together, it lands here.',
  laughs: 'Bank the next thing that makes you both wheeze.',
  wins: 'A job, a jar lid, a very good parking spot. Worth a card.',
  letters: 'Kept letters, opened capsules and starred answers gather here.',
  milestones: 'The big round numbers drift in by themselves.',
  trips: 'Anywhere counts. Even the next town over.',
};

export const LAUGH_HINTS: Record<LaughType, string[]> = {
  joke: [
    'The thing only you two say…',
    'The word that sets you both off',
    'That voice you do for the cat',
    'What you call the wobbly chair',
    'The answer that is always the answer',
    'Three words, instant giggles',
  ],
  quote: [
    'Who said what?',
    'Word for word, if you can',
    'Said with total confidence',
    'Mumbled while half asleep',
    'Overheard, never forgotten',
    'It made sense at the time',
  ],
  moment: [
    'Describe the chaos in one line',
    'You had to be there, but try anyway',
    'It began with a perfectly good plan',
    'The part where nobody could breathe',
    'What the neighbours must have thought',
    'Set the scene, then the splash',
  ],
};

export const COPY = {
  emptyTitle: "Nothing's washed up yet",
  emptyBody: 'Dates, starred answers and milestones land here on their own. Or keep the first one yourself.',
  emptyAction: 'Keep a first memory',
  oldest: "That's where the tide first came in.",
  newTop: 'New at the top',
  washed: 'Washed back up',
  hideStrip: 'Tuck these away for today',
  gone: "That one's drifted off",
  hidden: 'Tucked away. Only shows here.',
  sidesHeading: 'Two sides of it',
  addSide: 'Add your side',
  addToOpen: 'Add yours to open both',
  theirsTucked: (name: string): string => `${name}'s side is tucked in.`,
  mineTucked: (name: string): string => `Tucked in. Opens when ${name} adds theirs.`,
  sideHelp: (name: string): string => `One line is plenty. It stays in a clamshell until ${name} adds theirs.`,
  sixPhotos: 'Six photos per memory. The rest stayed behind.',
  badPhoto: "Couldn't read one of those photos.",
  outboxFull: "That's as many photos as I can hold until these have synced.",
  enoughToday: "That's a lot of photos for one day. The rest go up tomorrow.",
  photoGone: "This photo isn't available right now",
  notKept: "That didn't keep. Try again?",
  deleted: 'Deleted for both of you.',
  vaultEmpty: "The vault's empty. For now.",
  vaultEmptyBody: 'The joke from the car. The thing the waiter said. Bank it before it gets away.',
  vaultNoHit: 'Nothing by that name in the vault.',
  tuckedIntro: 'Things either of you tucked out of the timeline. Nothing here shows up in echoes.',
  tuckedEmpty: "Nothing's tucked away.",
} as const;
