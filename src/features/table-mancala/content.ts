// Every string of the game, and the texts built from a position. No React and no imports from the engine: the rules file
// and the bot's worker load this file too.
import type { Seat } from '@/kits/table-core-kit';

const WORDS = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
/** Small numbers as words, larger ones as digits. */
export const inWords = (n: number): string => WORDS[n] ?? String(n);
export const pebbles = (n: number): string => (n === 1 ? '1 pebble' : `${n} pebbles`);
/** A name in the middle of a sentence. */
export const midName = (name: string): string => (name === 'The Tide' ? 'the Tide' : name);

// ---- the log, the caption strip and screen readers (both phones show the same line, so names) ----------------

export const LINES = {
  sow: (name: string, count: number, house: number): string => `${name} sows ${count} from house ${house}.`,
  scoop: (name: string, count: number): string => (count === 1 ? `${name} pockets the lone pebble.` : `${name} scoops ${count}.`),
  again: (name: string, chain: number): string =>
    chain >= 3 ? `Home again. That's ${inWords(chain)} in a row for ${midName(name)}.` : `Last one home. ${name} goes again.`,
  sweep: (name: string, count: number): string => (count === 1 ? `${name} picks up the last pebble.` : `${name} sweeps up the last ${count}.`),
  swap: (name: string): string => `${name} swaps sides.`,
  end: (names: readonly [string, string], totals: readonly [number, number]): string => {
    const [a, b] = totals;
    if (a === b) return `${a} each. Nobody minds.`;
    return `${Math.max(a, b)} to ${Math.min(a, b)}, ${midName(names[a > b ? 0 : 1])} takes it.`;
  },
};

// ---- why not ---------------------------------------------------------------------------------------------------

export const WHY = {
  empty: (house: number): string => `House ${house} is empty. Try one with pebbles in it.`,
  notAHouse: 'Pick one of your six houses.',
  turn: 'Not your turn just yet.',
  over: "This one's finished. The pebbles are resting.",
  swap: 'Swapping is only for the very first reply.',
  theirRow: (name: string): string => `That's ${midName(name)}'s row. Yours is the one nearest you.`,
  myStore: 'Pebbles in your store are yours to keep.',
  theirStore: (name: string): string => `${name}'s store. Hands off, sadly.`,
};

// ---- moments ---------------------------------------------------------------------------------------------------

// feats() is not told any names, and the feed puts the line after the winner's, so none of these names anybody.
export const FEATS = {
  longChain: (n: number): string => `Went again ${inWords(n)} times in one visit`,
  scoop: (n: number): string => `Scooped ${n} in one go`,
  roundTrip: 'Sowed all the way round and home',
  tripleChain: (n: number): string => `Chained ${inWords(n)} extra turns`,
  level: (each: number): string => `${each} each. Not a pebble in it.`,
  whisker: (margin: number): string => (margin === 1 ? 'Won by a single pebble' : 'Won by two pebbles'),
};

export const SCORE_LABELS = { dropped: 'Sown home', scooped: 'Scooped', swept: 'Swept up at the end', head: 'Head Start' };

// ---- what a sowing would do ------------------------------------------------------------------------------------

/** The part of the engine's preview the texts need. */
export interface Landing {
  to: number;
  count: number;
  again: boolean;
  scoop: number;
  dry: boolean;
  ends: boolean;
  /** Whose row ran empty when the match ends; 'both' when the board is bare. */
  emptied?: Seat | 'both';
  totals?: [number, number];
}

const houseNo = (pit: number): number => (pit % 7) + 1;
const ownerOf = (pit: number): Seat => (pit < 7 ? 0 : 1);
const result = (totals: readonly [number, number], me: Seat): string => {
  const [mine, theirs] = [totals[me], totals[me === 0 ? 1 : 0]];
  return mine === theirs ? `${mine} each` : `${mine} to ${theirs}`;
};

/** Where a pit is, as the viewer would say it: "your house 6", "Robin's house 2". */
const place = (pit: number, me: Seat, partner: string): string => `${ownerOf(pit) === me ? 'your' : `${midName(partner)}'s`} house ${houseNo(pit)}`;

/** The line under the board. `mover` owns the house; `me` reads the line. */
export function previewLine(p: Landing, mover: Seat, me: Seat, partner: string): string {
  const mine = mover === me;
  const start = mine ? `${pebbles(p.count)}. ` : `If ${midName(partner)} sows this: `;
  const first = (text: string): string => start + (mine ? text[0]!.toUpperCase() + text.slice(1) : text);
  if (p.ends && p.totals) {
    const row = p.emptied === 'both' ? 'clears the board' : `empties ${p.emptied === me ? 'your' : mine ? `${midName(partner)}'s` : 'their'} row`;
    return `${start}${mine ? 'That' : 'it'} ${row} and ends it, ${result(p.totals, me)}.`;
  }
  if (p.again) return mine ? `${start}The last one lands in your store: go again.` : `${start}lands in their store, and they go again.`;
  if (p.scoop === 1) return first('lands in an empty house and pockets the lone pebble.');
  if (p.scoop > 0) return first(`lands in an empty house and scoops ${p.scoop}.`);
  if (p.dry) return first("lands in an empty house, but there's nothing opposite.");
  return first(`the last one lands in ${place(p.to, me, partner)}.`);
}

/** The same landing for a spoken label: "Ends in your store, go again". */
export function landingLabel(p: Landing, mover: Seat, me: Seat, partner: string): string {
  const mine = mover === me;
  const ends = mine ? 'Ends' : 'Would end';
  if (p.ends && p.totals) return `${ends} the match, ${result(p.totals, me)}`;
  if (p.again) return mine ? 'Ends in your store, go again' : 'Would end in their store, and they go again';
  if (p.scoop > 0) return `${ends} in an empty house and ${mine ? 'scoops' : 'scoop'} ${p.scoop}`;
  if (p.dry) return `${ends} in an empty house with nothing opposite`;
  return `${ends} in ${place(p.to, me, partner)}`;
}

export const VIEW = {
  board: 'Mancala board',
  myRow: 'Your row',
  theirRow: (name: string): string => `${name}'s row`,
  goAgain: 'Go again.',
  again: 'Again',
  scoop: (n: number): string => `+${n}`,
  ends: 'Ends it',
  flourish: (n: number): string => `×${n}`,
  house: (pit: number, me: Seat, partner: string, count: number): string =>
    `${ownerOf(pit) === me ? 'Your' : `${partner}'s`} house ${houseNo(pit)}: ${count === 0 ? 'empty' : pebbles(count)}`,
  store: (pit: number, me: Seat, partner: string, count: number): string => `${ownerOf(pit) === me ? 'Your' : `${partner}'s`} store: ${count}`,
};

// ---- coaching --------------------------------------------------------------------------------------------------

export const COACH = {
  again: 'One of your houses ends exactly in your store. It has a star.',
  scoop: "There's a scoop on the board. Hold a house to see where it ends.",
  thin: 'Careful, an empty row ends the match.',
  hold: 'Hold a house to see where its last pebble lands.',
  tideEye: (house: number): string => `The Tide has its eye on house ${house}.`,
};

// ---- setting up ------------------------------------------------------------------------------------------------

export const SEEDS_RULE = {
  label: 'Pebbles per house',
  help: 'Three is quick, four is the usual game.',
  three: 'Three',
  four: 'Four',
};

export const PRESETS = {
  classic: { title: 'Classic', blurb: 'Four pebbles in every house. The usual game.' },
  quick: { title: 'Three pebbles', blurb: 'A lighter board, and about a third fewer turns.' },
};

export const HEAD_STARTS = { 'plus-2': 'Starts with 2 in the store', 'plus-4': 'Starts with 4 in the store' } as const;

export type DemoId = 'sow' | 'again' | 'scoop' | 'last-row';
export const PAGES: { title: string; body: string; demo: DemoId }[] = [
  {
    title: 'Sow',
    body: "Pick up every pebble from one of your six houses and drop them one at a time, moving to the right and on round the board. Your store gets one as you pass. Your partner's store is always skipped.",
    demo: 'sow',
  },
  {
    title: 'Go again',
    body: "If your last pebble lands in your own store, sow again. There's no limit, so look for the house that leads to another. **Hold** any house to see where it ends.",
    demo: 'again',
  },
  {
    title: 'Scoop',
    body: "If your last pebble lands in one of your own houses and that house was empty, you scoop it up along with everything in the house opposite. If there's nothing opposite, it just stays put.",
    demo: 'scoop',
  },
  {
    title: 'The last row',
    body: "When either row is empty, the match ends at once. Pebbles still on the board go to whoever's row they're in. Most pebbles wins, and level is a draw. The loser starts the next one, which is worth having.",
    demo: 'last-row',
  },
];
