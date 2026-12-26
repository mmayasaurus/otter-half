// Every sentence the hub writes itself (spec section 6). A cozy game night: warm, a little wry, never a scoreboard, never
// about how long anybody took. Slots: {name} partner, {game}/{Game} title, {W} {L} winner and other, {w} {l} their games.

export type Words = Record<string, string | number>;

/** Fills {slots}. An unknown slot stays visible, so a test catches it. */
export const fill = (text: string, words: Words): string =>
  text.replace(/\{(\w+)\}/g, (slot, key: string) => (key in words ? String(words[key]) : slot));

/** The same choice for the same key on every phone and after every reload. */
export function pickFor<T>(list: readonly T[], key: string): T {
  let h = 0x811c9dc5;
  for (let i = 0; i < key.length; i++) h = Math.imul(h ^ key.charCodeAt(i), 0x01000193);
  return list[(h >>> 0) % list.length]!;
}

/** At most `max` characters, the last one an ellipsis when something was cut. */
export function clip(text: string, max: number): string {
  const chars = [...text];
  return chars.length <= max ? text : `${chars.slice(0, max - 1).join('').trimEnd()}…`;
}

export const COPY = {
  offlineLine: 'Offline. Showing what this phone remembers.',
  needsConnection: 'Needs a connection',
  together: '{name} is at the table too',
  readFailed: 'Could not read that just now',
  tryAgain: 'Try again',
  newToUs: 'New to you two',
  newAlone: 'Ready when you are',
} as const;

/** What the plank says when nobody else is around. One per local day. */
export const PLANK_LINES: readonly string[] = [
  'Pull up a rock.', 'A move is a hello.', 'Something for the next ten minutes?', 'The good dice are at the front.', 'No clocks at this table.',
  'Kettle on, boards out.', 'Pick one. The others will wait.',
];

export interface EmptyCopy {
  title: string;
  body: string;
  action?: string;
}

export const EMPTY = {
  noGames: { title: 'The table is still being built', body: 'Games will turn up here as they are finished. Nothing to do but wait and stretch your paws.' },
  noFit: { title: 'Nothing on the shelf fits that', body: 'Try a longer evening or fewer filters.', action: 'Clear filters' },
  noFavourites: { title: 'No favourites yet', body: 'Tap the heart on any game you two keep coming back to.', action: 'Clear filters' },
  noMatches: { title: 'Nothing on the go', body: 'Pick something from the shelf and make the first move. They can answer whenever.', action: 'See the shelf' },
  unpairedMatches: { title: 'Matches need two', body: 'Until your partner comes aboard, the Tide is always up for a game.', action: 'Practise against the Tide' },
  noRecords: { title: 'No scores to settle yet', body: 'Finish a game together and it shows up here. Records only ever add up; nothing resets.', action: 'See the shelf' },
  unpairedRecords: { title: 'Records are for two', body: 'They start with the first game you finish together.' },
  unpairedPassport: { title: 'A passport for two', body: 'Stamps are for games you finish together.' },
  blankPassport: 'Blank pages. The best kind.',
} as const;

// ---- the quiet card --------------------------------------------------------------------------------------------

export const QUIET = {
  title: 'Still fancy this one?',
  bodies: [
    '{Game} has been resting a while. No rush either way.', '{Game} is still where you left it.', 'Found {Game} under a cushion. Still playing?',
    'The pieces of {Game} are keeping their places. Shall they stay?',
  ],
  partnerKeeps: '{name} would happily keep it going.',
  keep: 'Keep it going',
  shelve: 'Back Shelf',
  draw: 'Call it a draw',
  day: 'Call it a day',
  offeredTitle: 'Call this one a draw?',
  offeredBody: '{name} suggests calling {Game} a draw.',
  agree: 'Call it a draw',
  notYet: 'Not yet',
  shelveInstead: 'Back Shelf instead',
} as const;

export const CONFIRM = {
  shelve: { title: 'Put this one on the Back Shelf?', body: 'It keeps its place. Either of you can bring it back whenever.', confirmLabel: 'Shelve it' },
  draw: { title: 'Suggest calling it a draw?', body: '{name} gets to agree first.', confirmLabel: 'Suggest it' },
  scrap: { title: 'Scrap this evening?', body: 'Three other games can be on the table in a second.', confirmLabel: 'Scrap it' },
  wrapUp: { title: 'Wrap up with what you have played?', body: 'Games already going carry on as normal matches.', confirmLabel: 'Call it a night' },
} as const;

export const TOAST = {
  offline: 'That one needs a connection. It will keep.',
  conflict: 'That one just changed. Have another look.',
  failed: 'That did not go through. Have another go.',
  shelved: 'Resting on the Back Shelf.',
  back: 'Back on the table.',
  kept: 'Kept. It will be here.',
  drawSent: 'Suggested. {name} gets to agree first.',
  drawn: 'Honours even. Well played, both.',
  onlyOne: 'That is the only one that fits. Try a longer evening?',
} as const;

// ---- Twist of the Week (later) -----------------------------------------------------------------------------------

export const TWIST_LINES: readonly string[] = [
  'The game you know, with one rule that changes everything.', 'Same table, slightly different weather.', '{game}, but somebody moved the furniture.',
  'A small rule change. A large amount of grumbling.', 'This week {game} comes with a surprise in its pocket.', 'House rules on loan for seven days.',
  'Forget one thing you know about {game}. Just the one.', '{preset}: it sounds harmless. It is not entirely harmless.',
];

// ---- Tonight's Table (later) -------------------------------------------------------------------------------------

export const SLOT_COPY = {
  luck: { label: 'Lucky dip', caption: 'Whatever the tide brings in.' },
  skill: { label: 'Clever paws', caption: 'One for the thinkers.' },
  wild: { label: 'Straight face', caption: 'Keep it straight. Give nothing away.' },
} as const;

export const NIGHT_LINES = {
  twoOne: [
    '{W} takes the table, 2–1. Well played, both.', '{W} by a whisker, 2–1. {L} was robbed (politely).', 'Two for {W}, one for {L}, and none for the washing-up.',
    'It went to the last game. {W} has it, 2–1.',
  ],
  threeNil: [
    "{W} cleared the table, 3–0. {L}'s otter requests a rematch.", 'Three out of three for {W}. {L} chose excellent snacks.', '{W}, 3–0. {L} is calling it research.',
    'A full table for {W}. Next time {L} picks the chairs.',
  ],
  twoNil: [
    '{W} takes it, 2–0, with one honourable draw.', 'Two for {W} and one nobody could settle.', '{W} has the table. The draw belongs to both of you.',
    '2–0 to {W}, and a handshake in the middle.',
  ],
  tie: [
    'A split table. Honours, and the last biscuit, shared.', 'Nobody blinked. Call it even.', 'All square after three. The table approves.',
    'Perfectly level. You may both be smug.',
  ],
  early: ['Called at {w}–{l}. The rest will keep.', 'A short evening, {w}–{l}. Still counts as an evening.', 'Lights out at {w}–{l}. Sleep well, both.', 'Boards away at {w}–{l}. More another night.'],
} as const;
export const STAKE_LINES = { settled: "{stake}. That's you, {L}.", tie: "{stake}. You'll have to share it." } as const;

// ---- travelling trophies (later) ---------------------------------------------------------------------------------

export const TROPHY_COPY = {
  board: {
    name: 'Driftwood Crown', legend: 'For whoever last won a best of three across your board games.',
    handover: [
      'The Driftwood Crown changes heads. It suits you, {W}.', '{W} lifts the Driftwood Crown, and {L} is already plotting.',
      'The twigs have spoken: the Driftwood Crown sits with {W}. {L} kept it beautifully.',
    ],
    claim: ['{W} is the first to wear the Driftwood Crown. {L} gets to polish the sea-glass.', 'One crown, fresh off the beach, for {W}. {L} saw it first, to be fair.'],
  },
  hands: {
    name: 'Kelp Cup', legend: 'For whoever last won a best of three at cards and tiles.',
    handover: [
      'The Kelp Cup sloshes over to {W}.', '{W} takes the Kelp Cup, and {L} would like a word with the deck.',
      'Mind the drips: the Kelp Cup is {W}’s now. {L} left it nearly full.',
    ],
    claim: ['{W} takes the first sip from the Kelp Cup. {L} brings the biscuits.', 'The Kelp Cup has a first name on it, and it is {W}. There is room for {L} underneath.'],
  },
  dice: {
    name: 'Lucky Limpet', legend: 'For whoever last won a best of three with dice.',
    handover: [
      'The Lucky Limpet has let go of {L} and stuck to {W}.', 'With a small wet pop, the Lucky Limpet moves to {W}. {L} may keep the pebble.',
      '{W} has the Lucky Limpet for now. It has always liked {L} too.',
    ],
    claim: ['The Lucky Limpet has picked its first rock: {W}. {L} is next in line.', '{W} is the first to be limpeted. {L} says it looks ticklish.'],
  },
} as const;
