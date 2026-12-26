// Every word this game says, as plain data. {S} is whoever acts, {W} the round's winner, {tile} "6-4", {n} a number.

/** Fills {slots}. */
export const fill = (text: string, words: Record<string, string | number>): string =>
  text.replace(/\{(\w+)\}/g, (slot, key: string) => (key in words ? String(words[key]) : slot));

/** "The Tide" is a name with an article: small in the middle of a sentence. */
export const tidy = (text: string): string => text.replace(/(?<![.!?:] )(?<!^)\bThe Tide\b/g, 'the Tide');

export const points = (n: number): string => (n === 1 ? '1 point' : `${n} points`);
const named = (n: number): string => (n === 0 ? 'blank' : String(n));
const a = (n: number): string => `a ${named(n)}`;

// ---- rules sheet ---------------------------------------------------------------------------------------------------

export type DemoId = 'match' | 'draw' | 'end' | 'lead' | 'read';

export const PAGES: { title: string; body: string; demo: DemoId }[] = [
  {
    title: 'Match the ends',
    body: "Take turns adding a tile to either end of the line. The halves that touch must show the same number. Doubles lie crosswise, but they don't start a new branch.",
    demo: 'match',
  },
  {
    title: 'Nothing fits? Draw',
    body: "Draw from the boneyard until something fits. The last two tiles always stay face down. If there's nothing left to draw, you pass.",
    demo: 'draw',
  },
  {
    title: 'Ending a round',
    body: 'Lay your last tile and you score every pip your partner is still holding. If the line jams, whoever holds fewer pips scores the difference.',
    demo: 'end',
  },
  {
    title: 'Who leads',
    body: 'In round one the highest double goes down by itself. After that, whoever won the last round leads with any tile.',
    demo: 'lead',
  },
  {
    title: 'Reading the table',
    body: "When someone draws, you've learned two numbers they didn't have. We note them for you both. Leave those numbers open and see what happens.",
    demo: 'read',
  },
];

export const DEMO_LABELS: Record<DemoId, string> = {
  match: 'A short line of tiles. Matching halves touch, and the double lies crosswise.',
  draw: 'A line that ends in fives, and two tiles left face down in the boneyard.',
  end: 'A finished line: one rack is empty, the other still holds two tiles worth twelve pips.',
  lead: 'The double six alone in the middle of the table.',
  read: 'A line with a five at both ends, and a note that says no five.',
};
export const DEMO_NOTES = { bones: 'These two stay', still: 'Still held: 12 pips', first: 'Highest double first', read: 'no 5' };

// ---- the log and the why-not lines ---------------------------------------------------------------------------------

export const LOG = {
  lead: '{S} leads the {tile}.',
  lay: '{S} lays the {tile} on the {side}.',
  draw: '{S} draws {n}. {left} left.',
  drawNothing: '{S} draws {n} and still nothing fits.',
  pass: '{S} passes.',
  out: '{W} goes out. {pts}.',
  jam: 'The line jams. {W} holds fewer: {pts}.',
  level: 'The line jams, dead level. Nobody scores.',
  deal: '{S} deals round {round}.',
};

export const needs = (x: number, y: number): string => (x === y ? `That one needs ${a(x)}.` : `That one needs ${a(x)} or ${a(y)}.`);
export const needsOne = (n: number): string => `That end needs ${a(n)}.`;

export const WHY = {
  otherEnd: 'It fits the other end.',
  noDraw: "You've got one that fits, so no drawing yet.",
  drawFirst: 'Nothing fits. Draw until something does.',
  floor: 'The last two stay where they are.',
  nothing: "Nothing fits, and there's nothing to draw. Time to pass.",
  noPass: "You've got one that fits, so no passing yet.",
  block: "No drawing in the Block game. If you can't go, you pass.",
  theyDeal: 'The other side of the table deals this one.',
  dealFirst: 'Deal the next round first.',
  stillPlaying: 'This round is still going.',
  turn: 'Not your go yet.',
  over: "This one's finished. The tiles are resting.",
  notYours: "That tile isn't in your rack.",
  odd: "That isn't a move the tiles know.",
  pickFirst: 'Pick a tile first.',
};
export const deals = (name: string): string => tidy(`${name} deals this one.`);

// ---- round headlines -----------------------------------------------------------------------------------------------

export type HeadlineCase = 'out' | 'double' | 'jam' | 'onePip' | 'level' | 'big';

/** Six for each, taken in turn by round number. */
export const HEADLINES: Record<HeadlineCase, readonly string[]> = {
  out: [
    '{W} goes out on the {tile}.',
    'Last tile down. {W} takes it.',
    'An empty rack for {W}.',
    'The {tile} closes it for {W}.',
    '{W} had just the tile: the {tile}.',
    'And that was the last one from {W}.',
  ],
  double: [
    '{W} finishes with a flourish: double {n}.',
    'Out on the double {n}. Tidy, {W}.',
    'Double {n}, crosswise, and done. {W} takes it.',
    '{W} saved the double {n} for last.',
    'A double {n} to finish. The table approves of {W}.',
    'Thump. Double {n}, and {W} is out.',
  ],
  jam: [
    'Jammed solid. {W} was travelling lighter.',
    'Nothing moves. {W} holds the smaller pile.',
    'The line is stuck. {W} has less to carry.',
    'Both ends shut. {W} kept a light rack.',
    'A proper jam, and it suits {W}.',
    'No way on from here. Fewer pips with {W}.',
  ],
  onePip: [
    'One pip in it. One.',
    'Counted twice: a single pip apart.',
    'By the width of one pip, {W}.',
    'One lonely pip decides it for {W}.',
    'So close you could hear the pip. {W} has it.',
    'One pip. Someone tell the otters.',
  ],
  level: [
    'Jammed, and dead level. Stir them again.',
    'The same pips on both sides. What are the odds?',
    'All square and stuck fast. Nobody scores.',
    'Two racks, one total. Call it a truce.',
    'Level to the last pip. On to the next.',
    'A jam with no winner. The tiles shrug.',
  ],
  big: [
    '{pts} points. That was a heavy rack to be left with.',
    '{pts} in one go. The table creaked.',
    'A big one: {pts} points to {W}.',
    '{pts} points, all at once, for {W}.',
    'That round weighed {pts} points.',
    '{W} hauls in {pts} points.',
  ],
};

export function headline(which: HeadlineCase, round: number, words: { W: string; tile: string; n: string; pts: number }): string {
  const list = HEADLINES[which];
  return tidy(fill(list[round % list.length]!, words));
}

// ---- learner lines -------------------------------------------------------------------------------------------------

export const COACH = {
  heavy: 'Heavy tiles cost you if you get caught with them.',
  variety: 'Try to keep one of every number.',
  doubles: 'Doubles only fit one number. Get rid of them early.',
};

// ---- presets and Our Rules -----------------------------------------------------------------------------------------

export const PRESETS = {
  classic: { title: 'Draw to 100', blurb: 'Ten rounds or so. Best on an evening in.' },
  quick: { title: 'To 50', blurb: 'Five or six rounds, about half as long.' },
  single: { title: 'Just one round', blurb: "One deal, one winner. Best when you're playing apart." },
  block: { title: 'Block game', blurb: "No drawing. If you can't go, you pass." },
};

export const RULES = {
  target: { label: 'Play to', help: 'One round ends as soon as somebody wins it.', options: { 100: '100', 1: 'One round', 50: '50', 150: '150' } },
  variant: { label: 'When nothing fits', help: 'Draw takes tiles until one fits.', options: { draw: 'Draw', block: 'Pass' } },
  blocked: { label: 'A jammed round scores', help: 'House rules vary. Pick yours.', options: { difference: 'The difference', total: 'All their pips' } },
  opening: { label: 'Round one opens with', help: 'Whoever starts may lead any tile.', options: { double: 'The highest double', seat: 'Whoever starts' } },
} as const;

/** The shell has one line for a Head Start, so its three sizes are in it. */
export const HEAD_START_LABEL = 'Start 20 ahead (10 in a game to 50, one tile fewer in a single round)';

// ---- the result card -----------------------------------------------------------------------------------------------

export const SCORE_LABELS = { points: 'Points', rounds: 'Rounds won', jams: 'Rounds won by jamming' };
export const LUCK = {
  headline: "{S} drew {n} {tiles} to {other}'s {m}.",
  same: 'You drew the same number of tiles.',
  drawn: 'Tiles drawn',
  biggest: 'Biggest round',
  led: 'Rounds led',
};
export const FEATS = {
  onePip: 'Won a jammed round by a single pip',
  comeback: 'Came back from {n} points down',
  doubleOut: 'Finished on the double {n}',
  doubleOutPlain: 'Finished on a double',
  bigHaul: 'A {pts}-point round',
};

// ---- the Tide ------------------------------------------------------------------------------------------------------

export const TIDE = {
  style: 'Weighs the tiles that fit, one lay at a time.',
  ripple: "Plays its heaviest tile and doesn't plan ahead.",
  swell: 'Keeps its options open, but forgets what you had to draw for.',
  surge: "Remembers every number you've drawn for. So can you.",
};

// ---- on the table --------------------------------------------------------------------------------------------------

export const TEXT = {
  badView: 'This Dominoes table cannot be read.',
  yourTiles: (n: number): string => `Your tiles: ${n}`,
  sortBy: { id: 'low to high', fits: 'what fits first' },
  sortAria: (by: string): string => `Sorted ${by}. Tap to change.`,
  sorted: (by: string): string => `Your tiles, ${by}.`,
  lead: 'You lead. Any tile you like.',
  tapRaised: 'Tap a raised tile.',
  endButton: (end: 'L' | 'R', n: number): string => `${end === 'L' ? 'Left' : 'Right'} end · ${n}`,
  draw: 'Draw until one fits',
  drawNote: (n: number): string => `${n} left to draw · Can't be taken back`,
  drawing: 'Drawing…',
  boneyard: (n: number): string => `Boneyard ${n}`,
  no: (n: number): string => `no ${n}`,
  knows: (name: string): string => `${name} knows`,
  knowsAria: (name: string, list: string): string => tidy(`${name} knows you had no ${list}.`),
  opponent: (name: string, tiles: number, bones: number, none: string): string =>
    tidy(`${name} has ${tiles} ${tiles === 1 ? 'tile' : 'tiles'}. ${bones} in the boneyard.${none ? ` Known to have no ${none}.` : ''}`),
  drew: (n: number): string => `drew ${n}`,
  passes: 'passes',
  round: (n: number): string => `Round ${n}`,
  roundAria: (n: number): string => `Round ${n}. See all rounds`,
  end: (end: 'L' | 'R', n: number): string => `${end === 'L' ? 'Left' : 'Right'} end, ${n === 0 ? 'blank' : n}`,
  endFits: ', your tile fits here',
  emptySlot: 'Middle of the table',
  putBack: (tile: string): string => `Put the ${tile} back`,
  proposedAria: (tile: string): string => `Your ${tile}, ready to play`,
  line: (n: number, l: string, r: string, list: string): string =>
    `Line of ${n} ${n === 1 ? 'tile' : 'tiles'}. Left end ${l}, right end ${r}. From the left: ${list}.`,
  lineEmpty: 'The table is empty.',
  fits: { '': "doesn't fit", L: 'fits the left end', R: 'fits the right end', LR: 'fits both ends' } as const,
  fitsAny: 'any tile may lead',
  cap: (text: string): string => text.charAt(0).toUpperCase() + text.slice(1),
  rack: 'Your rack',
  youDrew: (list: string, fits: string | null): string => `You drew ${list}. ${fits ? `${fits} fits.` : 'Still nothing fits.'}`,
};

export const CARD = {
  aria: (round: number): string => `Round ${round} is over`,
  deal: (round: number): string => `Deal round ${round}`,
  on: (round: number): string => `On to round ${round}`,
  theyDeal: (name: string): string => tidy(`${name} deals next.`),
  sum: (r: { big: number; small: number; pts: number; total: boolean; out: boolean }, name: string): string =>
    tidy(r.out || r.total ? `${r.pts} to ${name}` : `${r.big} − ${r.small} = ${r.pts} to ${name}`),
  level: 'Level. Nobody scores.',
  empty: 'nothing left',
  pips: (n: number): string => (n === 1 ? '1 pip' : `${n} pips`),
};

export const ROUNDS = {
  title: 'The rounds so far',
  none: 'No rounds finished yet.',
  row: (n: number, name: string | null): string => (name === null ? `Round ${n}: nobody` : tidy(`Round ${n}: ${name}`)),
  how: { out: 'Went out', stuck: 'Jammed', closed: 'Line closed' } as const,
  outDouble: 'Went out on a double',
  left: (names: [string, string], pips: [number, number]): string => `Left: ${names[0]} ${pips[0]}, ${names[1]} ${pips[1]}`,
  drew: (names: [string, string], drew: [number, number]): string => `Drew: ${names[0]} ${drew[0]}, ${names[1]} ${drew[1]}`,
};
