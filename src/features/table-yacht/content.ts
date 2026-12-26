// Every sentence of the game. The dice misbehave, never the person; nobody is ever told they lost.
import type { Box } from './points';

export const BOX_NAMES: readonly string[] = [
  'Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes',
  'Three alike', 'Four alike', 'Full house', 'Short run', 'Long run', 'Five alike', 'Anything',
];
export const boxName = (b: Box): string => BOX_NAMES[b]!;

const FACES = ['', 'ones', 'twos', 'threes', 'fours', 'fives', 'sixes'];
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten'];

/** Why a move is refused. The same lines answer a tap that cannot do anything. */
export const WHY = {
  nothingKept: 'Nothing to keep yet. Give all five a roll.',
  allKept: 'All five are staying put. Pick a drawer.',
  noRolls: 'Three rolls is the lot. Pick a drawer.',
  rollFirst: 'Roll first, then choose.',
  filled: 'That drawer is already full.',
  lowerOnly: 'Only the lower drawers are in play.',
  turns: "You're already taking turns.",
  cardFull: 'Your card is full. Lovely work.',
  notYou: 'Not your go just yet.',
  odd: "The table can't read that move.",
  fullOf: (points: number, b: Box): string => `That drawer is full: ${points} in ${boxName(b)}.`,
};

/** The move log, Catch-up and screen readers. */
export const LOG = {
  put: (name: string, points: number, b: Box): string => `${name} put ${points} in ${boxName(b)}.`,
  bonus: (name: string, points: number, b: Box): string => `${name} put ${points} in ${boxName(b)} and landed the bonus.`,
  gaveUp: (name: string, b: Box): string => `${name} gave up ${boxName(b)}.`,
  turns: (name: string): string => `${name} suggests taking turns, one each.`,
  full: (name: string, total: number): string => `${name}'s card is full: ${total}.`,
  sharedFull: (total: number): string => `The card is full: ${total}.`,
};

export const STATUS = {
  turn: (n: number, of: number): string => `Turn ${n} of ${of}`,
  lastOne: 'Last one.',
  pick: 'Pick a drawer for these.',
  chosen: (points: number, b: Box): string => `${boxName(b)} for ${points}`,
  chosenBonus: (points: number, b: Box): string => `${boxName(b)} for ${points}. That lands the bonus!`,
  chosenZero: (b: Box): string => `Nothing for ${boxName(b)}. That's a zero.`,
  myCardFull: (total: number): string => `Your card is full on ${total}. Feet up.`,
  theirTurn: (name: string): string => `${name} has the dice.`,
  waiting: (name: string, left: string): string => `${name} has ${left}. No hurry.`,
};

export type Throw = 'short' | 'house' | 'long' | 'five' | 'nothing';
/** Four each, so the same two people hear something new now and then. Picked by turn and seat, never at random. */
export const THROWS: Record<Throw, readonly [string, string, string, string]> = {
  short: ['Four in a row.', "That's a short run.", 'Four steps and no gap.', 'A neat little run of four.'],
  house: ['A full house. Kettle on.', "That's a full house.", "Three and two. Everybody's home.", 'Full house. Mind the doorstep.'],
  long: ['Five in a row. Very tidy.', "That's a long run.", 'All five in step, like ducklings.', 'Five in a line. Not one splash.'],
  five: ["Five alike! Don't touch anything.", 'All five. That really happened.', 'Five of one mind. Frame it.', 'Five alike. Even the gulls went quiet.'],
  nothing: ["Well. That's a selection.", 'The dice are having a day.', 'Five dice, five opinions.', 'The dice have wandered off.'],
};

export const METER = {
  name: 'Bonus',
  onPace: 'on pace',
  ahead: (n: number): string => `${n} ahead`,
  short: (n: number): string => `${n} short`,
  out: 'out of reach',
  earned: 'landed',
  aloud: (sum: number, word: string): string => `Bonus: ${sum} of 63 in Ones to Sixes, ${word}. It is worth 35.`,
};

export const CHASE = {
  ahead: (name: string, total: number): string => `You're past ${name}'s ${total}. The rest is gravy.`,
  level: (name: string, total: number): string => `Level with ${name}'s ${total}. Any point does it.`,
  behind: (name: string, total: number, need: number): string => `${name} finished on ${total}. ${need} more puts you in front.`,
  far: (name: string, total: number): string => `${name} finished on ${total}. See how close you can get.`,
};

export const MOMENT = {
  twins: (turn: number, b: Box, points: number): string => `Turn ${turn}: great minds. Both of you, ${boxName(b)}, ${points}.`,
  five: (turn: number, face: number, name: string): string => `Turn ${turn} was the one: five ${FACES[face]} for ${name}.`,
  close: (margin: number): string => `${COUNT[margin]} ${margin === 1 ? 'point' : 'points'} in it. One kinder die would have done.`,
  level: 'Dead level. What are the odds?',
  bonus: (name: string): string => `${name}'s bonus made the difference.`,
  best: (b: Box, points: number, turn: number): string => `Best drawer of the day: ${boxName(b)}, ${points}, on turn ${turn}.`,
};

export const LINES = {
  upper: 'Ones to Sixes', bonus: 'Upper bonus', alike: 'Three and four alike', runs: 'House and runs',
  five: 'Five alike', any: 'Anything', headStart: 'Head Start',
};

export const FEATS = {
  five: (face: number): string => `Five alike, with ${FACES[face]}`,
  threeHundred: 'A 300-point card',
  bonus: 'Landed the upper bonus',
};

export const BEST = {
  better: (n: number): string => `Your best card yet: ${n}`,
  first: (n: number): string => `First card on the shelf: ${n}.`,
};

export const STRIP = {
  left: (n: number): string => `${n} ${n === 1 ? 'drawer' : 'drawers'} left`,
  leftShort: (n: number): string => `${n} left`,
  finished: 'finished',
  yourBest: (n: number): string => `your best ${n}`,
  open: 'Side by side',
  rolled: (name: string): string => `${name} rolled`,
  kept: (name: string, list: string): string => `${name} kept ${list}`,
  put: (name: string, points: number, b: Box): string => (points > 0 ? `${name} put ${points} in ${boxName(b)}` : `${name} gave up ${boxName(b)}`),
};

export const TABLE = {
  total: 'Total',
  drawers: 'Drawers',
  tray: 'Your five dice',
  theirTray: (name: string): string => `${name}'s five dice`,
  roll: 'Roll',
};

/** What a screen reader hears. */
export const ALOUD = {
  open: (b: Box, name?: string, theirs?: number | null): string => `${boxName(b)}, open.${theirsOf(name, theirs)}`,
  preview: (b: Box, points: number, name?: string, theirs?: number | null): string => `${boxName(b)}, open, would score ${points}.${theirsOf(name, theirs)}`,
  filled: (b: Box, points: number, name?: string, theirs?: number | null): string =>
    `${boxName(b)}, ${points > 0 ? points : 'given up, 0'}.${theirsOf(name, theirs)}`,
  // the shell's log reads out the roll and the drawer itself; these add what it leaves out
  bestDrawer: (b: Box | null, points: number): string => (b === null ? '' : `Best open drawer: ${boxName(b)}, ${points}.`),
  scored: (total: number): string => `Your total is ${total}.`,
  total: (total: number): string => `Your total, ${total}. Open both cards side by side.`,
  strip: (name: string, total: number, state: string): string => `${name}, ${total}, ${state}. Open both cards side by side.`,
};
const theirsOf = (name?: string, points?: number | null): string => (name === undefined || points === null || points === undefined ? '' : ` ${name} has ${points}.`);

export const SHEET = {
  title: 'Side by side',
  empty: 'Two empty chests. Give the dice a shake.',
  emptyOne: 'An empty chest. Give the dice a shake.',
  ribbon: 'Turn by turn',
  bonusHint: '35 at 63',
  noRolls: "Couldn't fetch the rolls just now.",
  again: 'Try again',
  fetching: 'Fetching the rolls',
  rolls: 'Every roll',
  notYet: 'not yet',
};

export const PRESETS = {
  classic: { title: 'Classic', blurb: 'Thirteen drawers each, whenever you like.' },
};
export const HEAD_START = '20 points';

export const COACH = {
  hold: 'Tap a die to hold it. It stays while the others roll.',
  preview: 'The faint numbers are what each drawer would pay.',
  stuck: 'Stuck with nothing? Ones is a cheap place to hide it.',
};

export const BOT = {
  ripple: 'Takes the points in front of it.',
  swell: 'Knows what each drawer is usually worth.',
  surge: 'Weighs every drawer and chases the bonus.',
  rippleTell: 'Never saves a good drawer for later.',
  fair: 'Rolls the same fair dice as you.',
};

export type DemoId = 'hold' | 'drawers' | 'worth' | 'bonus' | 'pace';
export const PAGES: { title: string; body: string; demo: DemoId }[] = [
  {
    title: 'Five dice, three rolls', demo: 'hold',
    body: 'Roll all five. Tap the ones you like to hold them, then roll the rest. You get three rolls a turn, and you can stop sooner.',
  },
  {
    title: 'Thirteen drawers', demo: 'drawers',
    body: 'Put each result in one empty drawer. Every drawer is used once, so a bad roll has to go somewhere. A zero is allowed, and sometimes wise.',
  },
  {
    title: 'What goes where', demo: 'worth',
    body: '• Ones to Sixes: add up that face\n• Three and four alike: add up all five dice\n• Full house 25 · Short run (four in a row) 30\n• Long run (five in a row) 40 · Five alike 50\n• Anything: add up all five',
  },
  {
    title: 'The bonus', demo: 'bonus',
    body: "Reach 63 in Ones to Sixes and 35 points drop in. Three of each face gets you there exactly. The meter tells you whether you're on pace.",
  },
  {
    title: 'Your own pace', demo: 'pace',
    body: "You each have your own card and your own dice. Play one turn or all thirteen; nobody has to wait. The higher total wins when both cards are full. Five alike isn't a full house here, and there are no jokers.",
  },
];
export const DEMO = {
  hold: 'Three sixes stay. Two dice go again.',
  drawers: 'A zero gets a limpet to keep it company.',
  bonus: 'Fifteen to go, and Sixes is still open.',
  pace: 'Two cards, filling up side by side.',
};

