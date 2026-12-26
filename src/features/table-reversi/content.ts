// Every word this game says, and the pictures of the rules pages as data. No JSX, no logic beyond filling in names.
import type { RulePreset, RuleSpec, Seat } from '@/kits/table-core-kit';
import type { RvEvent, RvRules } from './rules';

export type Names = readonly [string, string];

const pebbles = (n: number): string => (n === 1 ? '1 pebble' : `${n} pebbles`);
const other = (seat: Seat): Seat => (seat === 0 ? 1 : 0);

// ---- the log and the live region -----------------------------------------------------------------------------

/** From this many pebbles on, a turn is a wave: in words, in the bar and in sound. */
export const WAVE = 10;

export function describeEvent(e: RvEvent, names: Names): string {
  switch (e.t) {
    case 'place': {
      const n = e.lines.reduce((sum, line) => sum + line.length, 0);
      return `${names[e.seat]} turns ${pebbles(n)}.${n >= WAVE ? " That's a wave." : ''}`;
    }
    case 'set':
      return `${names[e.seat]} sets a pebble in the middle.`;
    case 'pass':
      return `${names[e.seat]} has nowhere to play. ${names[e.next]} again.`;
    case 'end': {
      if (e.winner === null) return `Dead level, ${e.counts[0]} each.`;
      if (e.reason === 'wipe-out') return `Every last pebble is ${names[e.winner]}'s.`;
      return `That's the beach. ${names[e.winner]} ${e.counts[e.winner]}, ${names[other(e.winner)]} ${e.counts[other(e.winner)]}.`;
    }
  }
}

/** Why a spot will not do. Also the sentences of the rules' own errors. */
export const WHY = {
  over: 'This beach is finished.',
  notYourTurn: 'Not your turn just yet.',
  offBoard: "That's off the sand.",
  occupied: "There's already a pebble there.",
  notMiddle: 'The first four go in the middle spots.',
  nothingNear: "That spot isn't next to anything to trap.",
  nothingTrapped: "That wouldn't trap anything.",
} as const;

// ---- the strip above the board -------------------------------------------------------------------------------

export const STRIP = {
  turns: (n: number): string => `Turns ${pebbles(n)}`,
  middleSpot: 'A middle spot',
  over: (dark: number, light: number): string => `Dark ${dark}, light ${light}`,
  passed: (skipped: string, next: string): string => `${skipped} had no move. ${next} again.`,
  centre: 'First four go in the middle',
  mine: (tone: string): string => `You're ${tone}`,
  ours: (tone: string): string => `You two are ${tone}`,
  turnIs: (name: string, tone: string): string => `${name} is ${tone}`,
} as const;

// ---- spoken names --------------------------------------------------------------------------------------------

export const SPOKEN = {
  board: (dark: number, light: number): string => `Reversi board, dark ${dark}, light ${light}`,
  open: (cell: string): string => `${cell}: open`,
  taken: (cell: string, name: string, tone: string): string => `${cell}: ${name}'s ${tone} pebble`,
  turned: ', turned last move',
  wouldTurn: ', would turn',
} as const;

// ---- moments of a finished game ------------------------------------------------------------------------------

export const FEAT_LINES = {
  wipeOut: 'Turned every last pebble',
  lastPebble: 'Turned it on the very last pebble',
  comeback: (n: number): string => `Came back from ${n} behind`,
  corners: 'All four corners',
  bigTurn: (n: number): string => `Turned ${n} in one go`,
  whisker: 'By a whisker',
  seesaw: (n: number): string => `The lead changed hands ${n} times`,
} as const;

export const SCORE_LABELS = { pebbles: 'Pebbles', empties: 'Empty spots' } as const;

// ---- learner lines (when to say which: coach.ts) -------------------------------------------------------------

export const COACH = {
  dots: 'Dots show where you can play.',
  choices: "More pebbles now isn't always better. More choices is.",
  corner: 'A corner can never be turned back.',
  gift: 'The spot diagonal to an empty corner is a gift.',
  few: 'Few pebbles early can be a good thing.',
  late: 'Late on, count what each spot turns.',
} as const;

// ---- setting up ----------------------------------------------------------------------------------------------

export const RULE_SPECS: RuleSpec<RvRules>[] = [
  {
    key: 'emptiesToWinner', kind: 'toggle', default: false,
    label: 'Empty spots go to the winner', help: 'If the game ends with gaps, they count for whoever won.',
  },
];

export const PRESETS: RulePreset<RvRules>[] = [
  { id: 'classic', title: 'Classic', blurb: 'Eight by eight. The one you know.', kind: 'classic', rules: {} },
];

/** The Tide's own weak and strong spots, for the level cards. */
export const DISCLOSURES = {
  ripple: ['Likes a big turn more than a good spot.'],
  surge: ['Plays the last eight spots by looking right to the end.'],
};

// ---- how to play ---------------------------------------------------------------------------------------------

/** D dark, L light, . open; rows from the top. `play` is the pebble dark is about to set, as [row, column]. */
export interface Picture {
  rows: string[];
  label: string;
  play?: [row: number, col: number];
  /** What that pebble turns, nearest first in each line. */
  turns?: [row: number, col: number][];
  /** Plays the move once instead of only showing it. */
  plays?: boolean;
  /** Spots worth a second look, as [row, column]. */
  careful?: [row: number, col: number][];
  /** Spots where light may play. */
  dots?: [row: number, col: number][];
}

export const PAGES: { title: string; body: string; picture: Picture }[] = [
  {
    title: 'Trap a line, turn a line',
    body: "Set a pebble so that a straight line of your partner's sits between it and another of yours. Every pebble in that line **turns over to you**. Lines run across, up and down, and on the slant.",
    picture: { rows: ['....', 'DLL.', '....'], play: [1, 3], turns: [[1, 2], [1, 1]], label: 'A dark pebble, two light ones, and a dark one about to close the line' },
  },
  {
    title: 'All directions at once',
    body: 'One pebble can trap several lines. They **all turn together**. Pebbles only turn because of the one you just placed, so there are no chain reactions.',
    picture: { rows: ['D..D.', '.L.L.', '..LL.', 'DLL..', '.....'], play: [3, 3], turns: [[2, 3], [1, 3], [3, 2], [3, 1], [2, 2], [1, 1]], plays: true, label: 'One dark pebble turns three lines of light pebbles' },
  },
  {
    title: 'Nowhere to play?',
    body: "You have to trap at least one pebble. If you can't, your turn is **skipped** and your partner goes again. The table does this for you and tells you both.",
    picture: {
      rows: ['........', '........', '....D...', '...DD...', '...DD...', '..DD....', '.D.L....', '..LLL...'], dots: [[2, 3], [4, 1], [5, 0]],
      label: 'Dark has nowhere to play, so light goes again and may choose one of three spots',
    },
  },
  {
    title: 'Most pebbles wins',
    body: 'The game ends when **neither of you can play**, usually with the beach full. Count up. Equal is a draw. Being ahead early means very little here.',
    picture: {
      rows: ['DDDDDDDD', 'DLLDLLDL', 'DLLLDDLL', 'DLLDLLLL', 'DLLLLDDL', 'DDLDLDLL', 'DDDDDLLL', 'LDDDLLLL'],
      label: 'A full beach: light wins it, 33 to 31',
    },
  },
  {
    title: 'Corners never turn',
    body: 'Nothing can sit on both sides of a corner, so a pebble there is **yours for good**. Be careful with the spots beside an empty corner: they often hand it over.',
    picture: { rows: ['....', '....', '..L.', 'D.LD'], careful: [[0, 1], [1, 0], [1, 1]], label: 'Two corners are taken for good. The three spots beside an empty corner are marked' },
  },
];
