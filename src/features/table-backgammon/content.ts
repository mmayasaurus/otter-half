// Every word of this game, and the rules pages as data (spec 6). No React and no kit beyond core's types: the engine says
// some of these lines itself, and it also runs in the Tide's worker. The dice do things; people are never unlucky.
import type { RulePreset, RuleSpec, Seat } from '@/kits/table-core-kit';
import { allHome, inContact, pips, type Both } from './moves';
import type { BgEvent, BgRules, BgState } from './rules';

// ---- what can be played ----------------------------------------------------------------------------------------

export const RULE_SPECS: RuleSpec<BgRules>[] = [
  {
    key: 'start', kind: 'choice', label: 'Checkers each', help: 'Three makes a quick, wild race.', default: 'classic',
    options: [{ value: 'classic', label: '15' }, { value: 'hyper', label: '3' }],
  },
];

export const PRESETS: RulePreset<BgRules>[] = [
  { id: 'classic', kind: 'classic', title: 'Classic', blurb: 'Fifteen checkers each. The full race.', rules: { start: 'classic' } },
  { id: 'quick', kind: 'quick', title: 'Hyper', blurb: 'Three checkers each. Over in five minutes, and anything can happen.', rules: { start: 'hyper' } },
];

// ---- what happened (spec 4.8) ---------------------------------------------------------------------------------------

const WINS = { 1: '', 2: ' A gammon!', 3: ' A backgammon!' } as const;

export function describe(e: BgEvent, names: readonly [string, string]): string {
  const who = names[e.seat];
  switch (e.t) {
    case 'roll':
      return `${who} rolled ${e.dice[0]} and ${e.dice[1]}.`;
    case 'blocked':
      return `${e.onBar ? 'No way in' : 'Nothing fits'} for ${who}. The turn passes.`;
    case 'step': {
      const what = e.to === 0 ? `brings one home from the ${e.from}` : e.from === 25 ? `comes in on the ${e.to}` : `moves ${e.from} to ${e.to}`;
      return `${who} ${what}${e.hit ? `, and sends one of ${names[e.seat === 0 ? 1 : 0]}'s back` : ''}.`;
    }
    case 'end':
      return `${who} brings the last one home.${WINS[e.value]}`;
  }
}

// ---- why not (spec 4.8) ----------------------------------------------------------------------------------------------

const list = (items: readonly (string | number)[]): string =>
  items.length < 2 ? items.join('') : `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`;

export const WHY = {
  over: "This one's finished. The board is just for looking.",
  notYet: 'Not your go yet.',
  rollFirst: 'Roll first, then the board is yours.',
  rolled: "You've rolled already. The dice are waiting for you.",
  barFirst: 'Your checker on the bar comes in first.',
  spent: (double: boolean): string => `That's ${double ? 'all four' : 'both dice'} spent. End turn, or tap a die to step back.`,
  notYours: 'None of yours there.',
  held: (other: string, points: readonly number[]): string => `${other} holds ${list(points.map((p) => `the ${p}`))}, so this one's stuck for now.`,
  notHome: 'Everyone has to be home before anyone leaves.',
  fromBehind: (die: number): string => `The ${die} has to move someone from further back first.`,
  strands: (die: number): string => `That would strand your ${die}. Both dice have to be played when they can be.`,
  strandsDouble: 'Play as many as you can: this leaves one behind.',
  onlyHigher: (die: number): string => `Only one die fits this turn, so it has to be the ${die}.`,
  cannot: "That one can't move with these dice.",
} as const;

// ---- around the board ------------------------------------------------------------------------------------------------

export const TEXT = {
  board: 'Backgammon board',
  dice: 'Dice',
  me: 'You have',
  toGo: (n: number): string => `${n} to go`,
  home: (n: number): string => `${n} home`,
  pipsSpoken: (mine: string, me: number, other: string, them: number): string => `${mine} ${me} pips to go, ${other} has ${them}`,
  /** Shown to both once the player to move could finish with a single roll. */
  oneGoodRoll: 'One good roll',
  pip: 'pips',
  whatIsPip: 'What are pips? Open the rules',
  ask: 'More than one can land there. Tap the one you mean.',
  stillHere: 'Your roll is still here. Line them up again.',
  noWayIn: 'No way in this time. The turn passes.',
  nothingFits: 'Nothing fits this time. The turn passes.',
  playedForYou: 'Only one way to play that, so the table played it for you.',
  opening(dice: readonly (readonly [number, number])[], names: readonly [string, string]): string {
    const last = dice[dice.length - 1]!;
    const starter = names[last[0] > last[1] ? 0 : 1];
    const tied = dice.slice(0, -1).map(([d]) => d);
    const ties = [...new Set(tied)].map((d) => {
      const times = tied.filter((x) => x === d).length;
      return `${d}s${times > 1 ? ` ${times === 2 ? 'twice' : `${times} times`}` : ''}`;
    });
    return `${ties.length ? `You tied on ${list(ties)} first. ` : ''}Opening roll: ${names[0]} ${last[0]}, ${names[1]} ${last[1]}. ${starter} starts with both.`;
  },
  sealed: (words: readonly string[]): string => `These dice were sealed at the start under four words: ${words.join(', ')}.`,
  /** Announced while a turn is being lined up. */
  local: (from: number, to: number, left: string): string => `${from === 25 ? 'In' : from} to ${to === 0 ? 'home' : to}, ${left}`,
  leftToPlay(dice: readonly number[]): string {
    if (!dice.length) return 'ready to end your turn';
    const same = dice.length > 1 && dice.every((d) => d === dice[0]);
    return `${same ? `${['two', 'three', 'four'][dice.length - 2]} ${dice[0]}s` : list(dice)} left to play`;
  },
  steppedBack: (from: number): string => `Stepped back to the ${from === 25 ? 'bar' : from}`,
  hint: (steps: readonly { from: number; to: number }[]): string =>
    `The Tide would play ${list(steps.map(({ from, to }) => `${from === 25 ? 'the bar' : from} to ${to === 0 ? 'home' : to}`))}.`,
} as const;

export const DIE = {
  first: (n: number): string => `${n}, unused, plays first`,
  unused: (n: number): string => `${n}, unused`,
  used: (n: number): string => `${n}, used. Activate to step back.`,
  shown: (n: number): string => `${n}`,
} as const;

/** What a point is called, in the viewer's own numbering (spec 9). */
export const cellName = {
  point: (p: number, what: string): string => `${p} point, ${what}`,
  bar: (what: string): string => `Bar, ${what}`,
  shelf: (whose: string, n: number): string => `${whose} shelf, ${n} home`,
  yours: (n: number): string => `${n} of yours`,
  theirs: (n: number, other: string): string => `${n} of ${other}'s`,
  empty: 'empty',
  blocked: 'blocked',
  canMove: 'can move',
  comesFirst: 'comes in first',
} as const;

// ---- the result --------------------------------------------------------------------------------------------------------

export const RESULT = {
  home: 'Checkers home',
  left: 'Pips left',
  hits: 'Checkers sent back',
  size: 'Size of the win',
  sizes: { 1: 'Single', 2: 'Gammon · counts double', 3: 'Backgammon · counts triple' },
  blocked: 'Turns with no move',
} as const;

export const FEATS = {
  backgammon: 'Won with a backgammon, the rarest way home.',
  gammon: 'Won with a gammon, before anyone else got home.',
  comeback: (trail: number): string => `Came from ${trail} pips behind.`,
  wall: 'Built a wall six points long.',
  unbumped: 'Got everyone home without a single bump.',
} as const;

/** One line per level of the Tide, for the new-match sheet. */
export const TIDE_CARDS = {
  ripple: 'Loves to run. Leaves checkers alone on the beach.',
  swell: 'Builds a decent wall and usually spots the bump.',
  surge: 'Counts every shot before it moves.',
} as const;

// ---- learner lines (spec 6.2) ------------------------------------------------------------------------------------------

export const COACH = [
  'Tap a checker and it moves by the bigger die. Tap it again to carry on.',
  'Want the small die first? Tap it.',
  'Tap a used die to step back one move.',
  'Two together are safe. One alone can be bumped.',
  'Count the gap: a checker six or fewer steps away is easy to hit.',
  'Blocks side by side are much harder to pass than blocks apart.',
  "You're ahead in the race. Slipping past quietly is a fine plan.",
  "You're behind in the race. Holding a point in their home gives you a chance later.",
  "Everyone's home. Now it's pure dice.",
  'Nobody can bump anyone any more. Just run.',
] as const;

const CLEAR_LEAD = 20;

/** One line for this position. The shell decides when to show it. */
export function coachLine(view: BgState, me: Seat): string | null {
  if (view.phase !== 'move' || view.turn !== me) return null;
  const pts: Both = view.pts;
  if (!inContact(pts)) return COACH[allHome(pts[me]) ? 8 : 9];
  const lead = pips(pts[me === 0 ? 1 : 0]) - pips(pts[me]);
  if (Math.abs(lead) >= CLEAR_LEAD) return COACH[lead > 0 ? 6 : 7];
  return COACH[Math.floor(view.turnNo / 2) % 6]!;
}

// ---- rules pages (spec 6.1) --------------------------------------------------------------------------------------------

/** One checker's journey in a demo: which side's, and from where to where in that side's own numbering. */
export type DemoStep = { side: 'me' | 'them'; from: number; to: number; bumps?: boolean };
/** A small still board and what keeps happening on it. */
export interface Demo {
  label: string;
  me: Record<number, number>;
  them: Record<number, number>;
  dice?: readonly number[];
  steps: readonly DemoStep[];
  /** The last page shows a strip of rolls instead of a board. */
  rolls?: readonly { side: 'me' | 'them'; dice: readonly [number, number] }[];
}

export const PAGES: { title: string; body: string; demo: Demo }[] = [
  {
    title: 'The race home',
    body: "You move your checkers around the board to your home corner, bottom right, then off the shelf. Your partner does the same the other way.\n\nFirst to bring everyone off wins. The **pip** count is how many steps you still have to go.",
    demo: {
      label: 'Two checkers of each side pass each other on the way home.',
      me: { 11: 2 }, them: { 23: 2 },
      steps: [{ side: 'me', from: 11, to: 5 }, { side: 'them', from: 23, to: 18 }, { side: 'me', from: 11, to: 5 }, { side: 'them', from: 23, to: 18 }],
    },
  },
  {
    title: 'Spending the dice',
    body: "Each die moves one checker. One checker may use both. Roll a double and you play that number four times.\n\nYou can land anywhere your partner doesn't hold with two or more. If you can play both dice, you must. If only one fits, it's the higher.",
    demo: {
      label: 'A checker on the 12 point spends a 6 and then a 5. The 5 first would land on a point the other side holds.',
      me: { 12: 1, 3: 2 }, them: { 18: 2, 21: 1 }, dice: [6, 5],
      steps: [{ side: 'me', from: 12, to: 6 }, { side: 'me', from: 6, to: 1 }],
    },
  },
  {
    title: 'Bumps and the bar',
    body: "A checker on its own can be bumped. It goes to the **bar** and has to come back in at the far end before you move anything else.\n\nTwo together are safe, and block the way. Six blocks in a row can't be jumped.",
    demo: {
      label: 'A lone checker is bumped to the bar, and then comes back in.',
      me: { 9: 1, 6: 2 }, them: { 21: 1, 13: 2 },
      steps: [{ side: 'me', from: 9, to: 4, bumps: true }, { side: 'them', from: 25, to: 23 }],
    },
  },
  {
    title: 'Bringing them off',
    body: 'Once everyone is in your home corner you can bring them off. A 4 takes one from the 4 point.\n\nNobody there? Then move someone from further back. Nobody further back either? Take one from your highest point.',
    demo: {
      label: 'With a 6 and a 1, the checker on the 4 goes off and the one on the 2 moves up.',
      me: { 4: 1, 2: 1 }, them: {}, dice: [6, 1],
      steps: [{ side: 'me', from: 4, to: 0 }, { side: 'me', from: 2, to: 1 }],
    },
  },
  {
    title: 'Honest dice, bigger wins',
    body: "Every roll comes from a seed sealed when the match began. Open Rolls any time to see them all.\n\nWinning before your partner has brought anyone off is a **gammon** and counts double. If they're still on the bar or in your home, it's a **backgammon**: triple.",
    demo: {
      label: 'A strip of six rolls, three from each side.',
      me: {}, them: {}, steps: [],
      rolls: [
        { side: 'me', dice: [4, 2] }, { side: 'them', dice: [6, 5] }, { side: 'me', dice: [3, 3] },
        { side: 'them', dice: [2, 1] }, { side: 'me', dice: [6, 4] }, { side: 'them', dice: [5, 5] },
      ],
    },
  },
];
