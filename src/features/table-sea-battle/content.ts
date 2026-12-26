// Every word this game says (spec section 6). Plain data and small formatters: no React, so rules, bot and tests can use it.

/** 40 names, drawn by the match seed. Sentences add "the". */
export const BOAT_NAMES: readonly string[] = [
  'Damp Biscuit', 'Mild Peril', 'Aunt Tide', 'Soup Weather', 'Nearly There', 'Left Sock', 'Polite Cough', 'Borrowed Jumper',
  'Two Teaspoons', 'Wobbly Plank', 'Late Breakfast', 'Squeaky Gull', 'Spare Button', 'Crumbs Ahoy', 'Gentle Nudge', 'Tangled Kite',
  'Lost Umbrella', 'Warm Pebble', 'Slightly Left', 'Grumpy Mackerel', 'Marmalade', 'Half a Plan', 'Pocket Lint', 'Brave Radish',
  'Fog Appreciator', 'Who Packed This', 'Sandy Sandwich', 'Quiet Kettle', 'Reluctant Swan', 'Creaky Stair', 'Salted Custard', 'Good Enough',
  'Bit of Drizzle', 'Ask the Crab', 'Fancy Barnacle', 'Loose Change', 'Bread on Board', "Yesterday's Map", 'Hurried Parsnip', 'Unsent Postcard',
];

const BOAT_KINDS: Record<number, string> = { 2: 'skiff', 3: 'sloop', 4: 'ketch' };
export const boatKind = (len: number): string => BOAT_KINDS[len] ?? 'boat';
export const boatName = (name: number): string => BOAT_NAMES[name] ?? 'little boat';

const NUMBERS = ['no', 'one', 'two', 'three', 'four', 'five', 'six'];
export const numberWord = (n: number): string => NUMBERS[n] ?? String(n);
const capital = (text: string): string => text.charAt(0).toUpperCase() + text.slice(1);
export const plural = (n: number, one: string, many = `${one}s`): string => (n === 1 ? one : many);

/** 'c5', 'c5 and d2', 'c5, d2 and g7' */
export const listed = (items: readonly string[]): string =>
  items.length < 2 ? (items[0] ?? '') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

// ---- why a move is refused -----------------------------------------------------------------------------------

export const WHY = {
  over: "This one's finished.",
  alreadyAnchored: 'Your fleet is already anchored.',
  five: 'All five boats need a mooring.',
  offChart: 'That boat is hanging off the chart.',
  shared: "Two boats can't share a mooring.",
  notAnchored: 'Both fleets need to be anchored first.',
  notYourGo: "It isn't your go just yet.",
  water: 'Each pebble needs its own patch of water.',
  looked: 'Already looked there.',
  unreadable: 'That is not a move for this chart.',
  useAll: (n: number): string => (n === 1 ? 'One pebble to throw.' : n === 2 ? 'Use both pebbles.' : `Use all ${numberWord(n)} pebbles.`),
} as const;

// ---- the log -------------------------------------------------------------------------------------------------

export const LOG = {
  placed: (a: string): string => `${a}'s fleet is anchored.`,
  volley: (a: string, cells: readonly string[]): string => `${a} throws at ${listed(cells)}.`,
  hit: (cell: string): string => `Plonk! A hit at ${cell}.`,
  miss: (cell: string): string => `Splash. Just water at ${cell}.`,
  sunk: (a: string, name: number, len: number): string => `That's the ${boatName(name)}, a ${boatKind(len)}. ${a} found it.`,
  reply: (b: string): string => `The whole fleet is found. ${b} has one last reply.`,
  fleet: (a: string): string => `${a} found the whole fleet.`,
  held: (a: string): string => `Close, but not quite. ${a} found the fleet first.`,
  double: 'Both fleets found. Call it a draw and put the kettle on.',
} as const;

// ---- the screen ----------------------------------------------------------------------------------------------

export const TEXT = {
  lastReply: { label: 'Last reply', help: 'If the starter finds the fleet first, the other player gets one final volley when it could level things.' },
  classic: { title: 'Classic', blurb: 'An 8 by 8 chart, five boats each, three pebbles a go.' },
  headStart4: 'Two pebbles for four volleys',
  headStart6: 'Two pebbles for six volleys',

  dropAnchor: 'Drop anchor',
  fire: 'Fire',
  bothStatus: 'Anchor your fleet. {name} can do it at the same time.',

  ready: 'This fleet is ready. Drag a boat to move it, or tap it and then the water.',
  readyTaps: 'This fleet is ready. To move a boat, tap it and then the water.',
  partnerReady: (name: string): string => `${name}'s fleet is anchored. Take your time.`,
  waiting: (name: string): string => `Your fleet is anchored. ${name}'s is still to come.`,
  shuffle: 'Shuffle',
  turn: 'Turn',
  noRoom: 'No room to turn here. Try it further out.',
  blocked: (len: number): string => `The ${boatKind(len)} is moored there already.`,
  pickBoat: 'Tap a boat first, then the water.',

  mine: 'My waters',
  theirs: (name: string): string => `${name}'s waters`,
  chartOfMine: 'My waters, my own chart',
  news: 'new pebbles here',
  switcher: 'Which chart',

  pebblesOut: 'Your pebbles are all out. Tap one to pick it back up.',
  splashHere: 'Already looked there.',
  hitHere: "You've hit that one already.",
  clearedHere: 'Nothing can be moored there.',

  myBoat: (name: number, len: number, hits: number, sunk: boolean): string =>
    sunk ? `The ${boatName(name)}, a ${boatKind(len)}. Found, and resting on the sand.`
    : hits === 0 ? `That's the ${boatName(name)}, a ${boatKind(len)}. Not a scratch.`
    : `That's the ${boatName(name)}. ${capital(numberWord(hits))} ${plural(hits, 'plonk')} so far.`,
  foundBoat: (name: number, len: number): string => `The ${boatName(name)}, a ${boatKind(len)}. Found.`,
  neverFound: (name: number, len: number): string => `The ${boatName(name)}, a ${boatKind(len)}. Never found.`,
  stillOut: (len: number): string => `A ${boatKind(len)} of ${numberWord(len)}. Still out there.`,
  replyOffered: (name: string): string => `That's the whole fleet. ${name} has one last reply.`,
  banner: (name: number, len: number): string => `The ${boatName(name)}, a ${boatKind(len)}`,
  replyBanner: (name: string, mine: boolean): string => (mine ? 'One last reply for you' : `One last reply for ${name}`),
  lastReplyNote: 'One last reply',
  lightLeft: (left: number): string => `Head Start: ${left} to go`,
  names: 'Boats on this chart',
  badView: 'This chart got soaked on the way here.',
  inHand: (left: number, all: number): string => `${left} of ${all} ${plural(all, 'pebble')} in hand`,
} as const;

export const SPOKEN = {
  fog: 'fog', water: 'open water', splash: 'splash', hit: 'hit', cleared: 'clear water', ready: 'pebble ready',
  mine: (name: number, len: number): string => `your ${boatKind(len)} ${boatName(name)}`,
  theirs: (name: number): string => boatName(name),
  found: 'found',
  selected: 'selected',
} as const;

// ---- coach ---------------------------------------------------------------------------------------------------

export const COACH = {
  firstAim: (n: number): string => `Pick ${numberWord(n)} ${plural(n, 'patch', 'patches')} of fog, then Fire.`,
  light: (left: number): string => `Head Start: two pebbles a go, for ${numberWord(left)} more ${plural(left, 'volley')}.`,
  loose: "Something's there. Try the water next to it.",
  reply: "One last volley. Find what's left and it's a draw.",
} as const;

/** After my own volley: one line by number of hits. */
const splashes = (n: number): string => `${capital(numberWord(n))} ${plural(n, 'splash', 'splashes')}`;
export const VOLLEY_LINES: readonly (readonly ((thrown: number) => string)[])[] = [
  [
    (n) => `${splashes(n)}. The fog is keeping quiet.`,
    () => 'Very wet. Very empty.',
    () => 'Only water. The gulls are sympathetic.',
    () => 'Nothing but ripples. That narrows it down.',
  ],
  [
    () => 'One plonk. Somebody spilled their tea.',
    () => "A plonk! There's a boat in there somewhere.",
    () => 'One of those sounded distinctly wooden.',
    () => 'One plonk, and a faint "oh" from the fog.',
  ],
  [
    () => "Two plonks. You're onto something.",
    () => 'Plonk, plonk. Lovely rhythm.',
    () => 'Two plonks. The fog is losing its nerve.',
    () => 'Two plonks. A biscuit tin just rattled over there.',
  ],
  [
    () => 'Three out of three. Were you peeking?',
    () => 'Plonk, plonk, plonk. The otters are impressed.',
    () => 'Three plonks. That one goes in the logbook.',
    () => 'All three. Your pebbles know the way.',
  ],
];

/** The same line for the same volley, on a replay and after a reload. */
export function volleyLine(volleys: number, cells: readonly number[], hits: number): string {
  const lines = VOLLEY_LINES[Math.min(hits, 3)]!;
  return lines[(volleys + (cells[0] ?? 0)) % lines.length]!(cells.length);
}

// ---- result --------------------------------------------------------------------------------------------------

export const SCORE_LABELS = { found: 'Boats found', volleys: 'Volleys', onTarget: 'Pebbles on target', best: 'Best volley' } as const;
export const FEATS = {
  double: 'Both fleets found in the very same round',
  dry: 'Found the lot without losing a boat',
  quick: (n: number): string => `Found five boats in ${n} volleys`,
  plonks: 'Three plonks in one volley',
} as const;

// ---- the Tide ------------------------------------------------------------------------------------------------

export const TIDE = {
  ripple: 'Throws first and thinks second.',
  heat: 'Weighs every spot where a boat could still be moored.',
  discloseRipple: 'At Ripple, the Tide throws at random until something goes plonk, then tries next door.',
  discloseAll: 'The Tide picks its pebbles one at a time and may slip on any of them.',
} as const;

// ---- rules pages ---------------------------------------------------------------------------------------------

export type DemoId = 'fleet' | 'volley' | 'found' | 'touching';
export const RULES_PAGES: readonly { title: string; body: string; demo?: DemoId }[] = [
  {
    title: 'Two coves, one fog', demo: 'fleet',
    body: 'You each hide five boats on your own chart: a ketch of four, two sloops of three and two skiffs of two. They lie straight, never overlap, and may touch.',
  },
  {
    title: 'Three pebbles a go', demo: 'volley',
    body: "On your go, pick three patches of fog and press **Fire**. You find out straight away: a splash is water, a plonk is a boat. A volley can't be taken back.",
  },
  {
    title: 'Finding a boat', demo: 'found',
    body: "Plonk every part of a boat and it settles on the sand. You learn its name and see where it lay. Until then you won't know which boat you hit.",
  },
  {
    title: 'The last reply',
    body: 'Whoever starts gets a small edge. So if they find the whole fleet first, and three pebbles could still level it, the other player gets **one last volley**. Both fleets found is a draw.',
  },
  {
    title: 'Hiding well', demo: 'touching',
    body: '• Edges are easy to forget.\n• Boats side by side look like one big one.\n• Try something you never do. Your partner has noticed what you always do.',
  },
];
