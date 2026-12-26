// Every sentence of the game, the rules pages and the preset texts. No React and no rules in here.
// The dice and the waves do things. Nobody is ever unlucky, greedy or wrong.

/** 1234 → "1,234". By hand, because a device's locale would give two phones two versions of one line. */
export const fmt = (n: number): string => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

/** "1, 5 and 5" */
const list = (items: readonly number[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six'];
/** "Three" for 3; dice only ever count to six. */
const word = (n: number): string => NUMBERS[n] ?? String(n);
export const diceLeft = (n: number): string => `${n} ${n === 1 ? 'die' : 'dice'}`;

// ---- the move log ----------------------------------------------------------------------------------------------

export const LOG = {
  keep: (name: string, dice: readonly number[], points: number): string => `${name} set aside ${dice.length === 1 ? 'a ' : ''}${list(dice)} for ${fmt(points)}.`,
  hot: (name: string, pot: number): string => `All six scored. ${name} gets fresh dice, ${fmt(pot)} in the basket.`,
  bust: (name: string, lost: number): string => (lost > 0 ? `A wave took ${fmt(lost)} from ${name}'s basket.` : `Nothing in that one for ${name}.`),
  bank: (name: string, points: number, total: number): string => `${name} banked ${fmt(points)}. That makes ${fmt(total)}.`,
  last: (first: string, next: string, target: number, toBeat: number): string =>
    `${first} is past ${fmt(target)}. One last turn for ${next}, with ${fmt(toBeat)} to beat.`,
};

// ---- friendly refusals -----------------------------------------------------------------------------------------

export const WHY = {
  nothing: 'Set aside at least one die that scores first.',
  lone: (face: number): string => `A lone ${face} doesn't score. It needs two more ${face}s from this roll.`,
  pair: (face: number): string => `Two ${face}s don't score yet. A third from this roll would.`,
  combination: "One of those isn't scoring. Every die you set aside has to count.",
  kept: "That one's already in the basket.",
  rollFirst: "Roll first. The basket's empty.",
  opening: (needs: number, togo: number): string => `Your first bank needs ${fmt(needs)}. ${fmt(togo)} to go.`,
  behind: (by: number): string => `That still leaves you ${fmt(by)} behind. It's the last turn, so roll on.`,
  over: 'This one is finished.',
  notYou: "It isn't your go just now.",
};

// ---- the basket ------------------------------------------------------------------------------------------------

/** By number of dice about to be thrown; index 0 is never used. */
export const SEA = ['', 'Wild', 'Heavy sea', 'Rough', 'Choppy', 'Light chop', 'Calm'] as const;

export const SET_NAMES = {
  one: () => 'a 1',
  five: () => 'a 5',
  three: (face: number) => `three ${face}s`,
  four: (face: number) => `four ${face}s`,
  fiveKind: (face: number) => `five ${face}s`,
  six: (face: number) => `six ${face}s`,
  straight: () => 'a straight',
  pairs: () => 'three pairs',
  triples: () => 'two triples',
};

const capital = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export const BASKET = {
  title: 'Basket',
  soFar: (pot: number): string => (pot > 0 ? `${fmt(pot)} so far` : 'Nothing in it yet'),
  both: (pot: number, picked: number): string => `${fmt(pot)} + ${fmt(picked)} picked`,
  sets: (names: string[], points: number): string => `${capital(names.join(', '))}: ${fmt(points)}`,
  needs: (more: number): string => `Needs ${fmt(more)} more to bank`,
  left: (n: number, all: boolean): string => (all ? 'All six! Fresh dice next' : `${diceLeft(n)} left`),
  sea: (n: number, percent: number | null): string => (percent === null ? SEA[n]! : `${SEA[n]} ${percent}%`),
  seaHint: 'How often a roll of that many dice scores nothing',
  aloud: (total: number, n: number, all: boolean, percent: number | null): string =>
    `Basket ${fmt(total)}. ${all ? 'All six scored, fresh dice next' : `${word(n)} ${n === 1 ? 'die' : 'dice'} left`}, ${SEA[n]!.toLowerCase()}${percent === null ? '' : `, ${percent} percent`}.`,
};

export const ACTIONS = {
  roll: (n: number, fresh: boolean): string => (fresh ? 'Roll 6 fresh dice' : `Roll ${diceLeft(n)}`),
  rollRest: 'Roll the rest',
  pickAll: 'Pick all that score',
  clear: 'Clear pick',
  picked: 'picked',
  tray: 'Dice',
};

// ---- the line under the track ----------------------------------------------------------------------------------

type Three = readonly [string, string, string];
const three = (lines: Three, rollNo: number): string => lines[rollNo % 3]!;

export const STATUS = {
  mine: 'Your go. Six dice, empty basket.',
  picking: 'Tap what you want to keep.',
  chosen: (n: number, fresh: boolean): string =>
    (fresh ? 'Bank it, or throw all six again?' : `Bank it, or roll the last ${n === 1 ? 'one' : n}?`),
  notYet: 'Not enough to bank yet. Roll on.',
  theirs: (name: string): string => `${name}'s go.`,
  midTurn: (name: string, pot: number): string => (pot > 0 ? `${name} is mid-turn with ${fmt(pot)} in the basket.` : `${name} is mid-turn.`),
  banked: (points: number, rollNo: number, nudge: boolean): string => {
    const lines: Three = [`${fmt(points)} up the beach.`, `${fmt(points)}, safe and dry.`, `That's ${fmt(points)} in the jar.`];
    return `${three(lines, rollNo)}${nudge ? " You'll get a nudge when it's your go." : ''}`;
  },
  theyBanked: (name: string, points: number): string => `${name} carried ${fmt(points)} up the beach.`,
  bust: (lost: number, rollNo: number): string => {
    const n = fmt(lost);
    return three([`Whoosh. That wave took ${n}.`, `The sea fancied that basket. ${n} gone.`, `So close to sensible. ${n} back to the tide.`], rollNo);
  },
  bustEmpty: (rollNo: number): string => three([
    'Six dice, not a crumb. It happens to every otter.', 'Nothing but driftwood in that throw.', 'The tide kept that one for itself.',
  ], rollNo),
  theyBust: (name: string, lost: number): string => (lost > 0 ? `A wave took ${name}'s ${fmt(lost)}.` : `Nothing in that throw for ${name}.`),
  hot: (rollNo: number): string => three(['All six! Fresh dice, same basket.', 'Every last one scored. Six fresh dice.', 'A clean sweep. The dice are yours again.'], rollNo),
  lastMine: (toBeat: number): string => `You need more than ${fmt(toBeat)}.`,
  lastTheirs: (name: string, target: number): string => `You're past ${fmt(target)}. ${name} gets one last turn.`,
  lastChip: 'Last turn',
};

export const COACH = 'The glowing dice score. Fewer dice left means a rougher sea.';

/** The name plate over the tray for a set worth a cheer. */
export const plate = (name: string): string => `${capital(name.replace(/^a /, ''))}!`;

// ---- after the match -------------------------------------------------------------------------------------------

export const FEATS = {
  lastWave: 'won it on the very last turn',
  sixKind: 'set aside six of a kind',
  bigBasket: (points: number): string => `banked ${fmt(points)} in one turn`,
  doubleHot: 'had hot dice twice in one turn',
  dryPaws: 'never lost a basket',
};

export const SCORE_LABELS = { turns: 'Turns taken', best: 'Best turn', hot: 'Hot dice', busts: 'Busts' };

export const LUCK = {
  choosy: 'The waves were choosy tonight.',
  choppy: 'A choppy night for baskets.',
  calm: 'Calmer seas than the odds promised.',
  straight: 'The dice played it straight down the middle.',
  rolls: 'Rolls',
  busts: 'Busts',
  expected: 'Busts by the odds',
};

// ---- setting up ------------------------------------------------------------------------------------------------

export const PRESETS = {
  classic: { title: 'Classic', blurb: 'First past 5,000, about ten minutes.' },
  quick: { title: 'To 2,500', blurb: 'One pot of tea long.' },
};
export const TARGET = { label: 'Play to', help: 'Whoever banks this many first sets up the last turn.', values: [5000, 2500] };
export const HEAD_START = '+500 points';

// ---- the rules sheet -------------------------------------------------------------------------------------------

export type DemoId = 'basket' | 'scoring' | 'wave' | 'hot' | 'last';
export const PAGES: { title: string; body: string; demo: DemoId }[] = [
  {
    title: 'Fill the basket',
    body: 'Roll all six dice. Set aside at least one that scores and it goes in your basket.\n\nThen choose: **bank** the basket and end your turn, or **roll** the dice you have left and try for more.',
    demo: 'basket',
  },
  {
    title: 'How scoring works',
    body: 'Only 1s and 5s score alone. Everything else needs company, and all of it from **one roll**: dice you set aside earlier never join a later set.',
    demo: 'scoring',
  },
  {
    title: 'When a wave comes',
    body: 'If a roll has nothing that scores, a wave takes the basket and your turn is over.\n\nWhatever you banked on earlier turns is safe up the beach.',
    demo: 'wave',
  },
  {
    title: 'Hot dice',
    body: 'Set aside all six and you may roll six fresh dice, with the same basket. It can happen again and again in one turn.\n\nYou can still **bank** instead. The basket is yours either way.',
    demo: 'hot',
  },
  {
    title: 'The last turn',
    body: 'The first to bank past the target sets up one last turn for the other player. After it, the higher score wins, and level is a draw.\n\nOn that turn you can only bank enough to draw level or better.',
    demo: 'last',
  },
];

/** Captions of the drawings in the rules sheet. */
export const DEMO = {
  basket: 'A 1 and a 5 set aside make 150.',
  wave: 'A 3 and a 6 score nothing. The basket goes from 450 to 0.',
  hot: 'Three pairs use all six dice.',
  last: '5,150 to beat, 4,700 so far. 450 draws level, 500 wins.',
  scoring: 'What each set is worth',
  each: { one: 'each', triple: '3 of a kind', four: '4 of a kind', five: '5 of a kind', six: '6 of a kind', straight: '1 to 6', pairs: '3 pairs', triples: '2 triples' },
};
