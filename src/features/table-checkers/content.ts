// Every word this game shows around the board, and the rules pages as data. No JSX. The sentences the engine itself says
// (why-not lines, move log) live in rules.ts, because the engine must be able to say them without this file.
import type { RulePreset, Seat } from '@/kits/table-core-kit';
import type { Tone } from '@/kits/table-board-kit';
import { CLASSIC, hasJump, type CkRules, type CkState, type Sq } from './rules';

// ---- presets -------------------------------------------------------------------------------------------------

export const PRESETS: RulePreset<CkRules>[] = [
  { id: 'classic', kind: 'classic', title: 'Classic', blurb: 'If you can jump, you must.', rules: CLASSIC },
];

// ---- the note under the board --------------------------------------------------------------------------------

export const STATUS = {
  fork: 'Pick the next landing',
  startOver: 'Start over',
  crown: 'Gets a crown',
  mustJump: 'A jump is a must',
  /** Word for word what core says when it plays a compulsory move from this phone. */
  playedForYou: 'Only one move there, so the table played it for you.',
  takes: (n: number): string => (n === 1 ? 'Takes 1 piece' : `Takes ${n} pieces`),
  levelIn: (n: number): string => (n === 1 ? 'Level in 1 quiet move each' : `Level in ${n} quiet moves each`),
  mine: (tone: Tone): string => `You're ${tone}`,
  team: (tone: Tone): string => `You two are ${tone}`,
  named: (name: string, tone: Tone): string => `${name} is ${tone}`,
} as const;

/** The countdown to a level game starts with ten moves each to go. */
export const COUNTDOWN_FROM = 60;

// ---- spoken names --------------------------------------------------------------------------------------------

export const BOARD_LABEL = 'Checkers board';
export const pieceLabel = (square: string, name: string, tone: Tone, king: boolean): string => `${square}: ${name}'s ${tone} ${king ? 'crowned piece' : 'piece'}`;
export const openLabel = (square: string): string => `${square}: open`;
export const unusedLabel = (square: string): string => `${square}: not used`;

const pieces = (n: number, words: string): string => `${n} ${words}${n === 1 ? '' : 's'}`;
export function takenLabel(name: string, tone: Tone, men: number, kings: number): string {
  const parts = [...(men ? [pieces(men, `${tone} piece`)] : []), ...(kings ? [pieces(kings, `${tone} crowned piece`)] : [])];
  return parts.length ? `Taken by ${name}: ${parts.join(', ')}` : `Nothing taken by ${name} yet`;
}

// ---- learner lines ------------------------------------------------------------------------------------------

const COACH = {
  must: 'Rings mean a jump is a must.',
  tap: 'Tap a piece to see where it can go.',
  ahead: 'Ahead? Swap pieces. It gets easier.',
  turns: [
    "Pieces on the edge can't be jumped.",
    'Moving in pairs leaves fewer gaps.',
    'Your back row keeps crowns away. Leave it late.',
    'Giving one to take two is a good trade.',
  ],
} as const;

/** One line for this position. The shell decides when to show it. */
export function coachLine(view: CkState, me: Seat): string | null {
  if (view.over) return null;
  if (view.turn === me && view.rules.capture === 'must' && hasJump(view.cells, me)) return COACH.must;
  if (view.ply < 4) return COACH.tap;
  if (view.taken[me] - view.taken[me === 0 ? 1 : 0] >= 2) return COACH.ahead;
  // my own turns come at every other ply, so count in pairs
  return COACH.turns[(view.ply >> 1) % COACH.turns.length]!;
}

// ---- rules pages --------------------------------------------------------------------------------------------

type Men = { a?: Sq[]; A?: Sq[]; b?: Sq[]; B?: Sq[] };
/** A small board: where the pieces stand, what is marked, and the move it keeps showing. */
export interface Demo {
  label: string;
  /** Left out: `after` a few moves of a real game. */
  men?: Men;
  after?: string[];
  selected?: Sq;
  dots?: Sq[];
  rings?: Sq[];
  must?: Sq[];
  threat?: Sq[];
  ghost?: { at: Sq; crowned?: boolean };
  route?: Sq[];
  last?: [Sq, Sq];
  /** Played in turn, over and over, each from the same position. */
  loop?: string[];
}

export const PAGES: { title: string; body: string; demo: Demo }[] = [
  {
    title: 'Slide forward',
    body: 'Pieces live on the dark squares and slide one square at a time, diagonally, away from you. Dark starts. You swap who is dark as matches go by, so check the note under the board.',
    demo: { label: 'A dark piece and the two squares ahead of it', men: { a: [14] }, selected: 14, dots: [17, 18] },
  },
  {
    title: 'Jump to take',
    body: "If a partner's piece is next to yours and the square behind it is empty, jump over it. It leaves the board. Uncrowned pieces only jump forward.",
    demo: {
      label: 'A dark piece about to jump over a light one', men: { a: [1, 9], b: [14, 32] }, selected: 9, rings: [18], loop: ['9x18'],
    },
  },
  {
    title: 'Keep going',
    body: "If the piece that just jumped can jump again, it does, and it may turn a corner. When there are two ways to go, you choose. The longest route isn't compulsory.",
    demo: {
      label: 'After its first jump a dark piece can go on to either side', men: { a: [1, 9], b: [14, 22, 23, 32] }, route: [9, 18], ghost: { at: 18 }, threat: [14], rings: [25, 27],
      loop: ['9x18x25', '9x18x27'],
    },
  },
  {
    title: 'A jump is a must',
    body: 'If any of your pieces can jump, one of them has to. The table puts rings on them. Yes, this means you can leave a piece out as bait.',
    demo: { label: 'One dark piece has a ring: it has to jump', after: ['11-15', '22-18'], must: [15], loop: ['15x22'] },
  },
  {
    title: 'Crowns',
    body: 'Reach the far side and your piece is crowned. The turn ends there. From then on it slides and jumps backwards as well as forwards, still one square at a time.',
    demo: {
      label: 'A dark piece jumps to the far row and gets its crown', men: { a: [22], b: [19, 26, 27, 32] }, route: [22, 31], ghost: { at: 31, crowned: true }, threat: [26],
    },
  },
  {
    title: 'How it ends',
    body: "You win by taking every piece, or by leaving your partner nowhere to move. It's level if the same position comes round three times, or after forty moves each with nothing taken and only crowned pieces moving. You can also shake on a draw.",
    demo: { label: 'The last light piece is boxed in at the edge', men: { a: [3, 8], b: [12] }, last: [4, 8] },
  },
];
