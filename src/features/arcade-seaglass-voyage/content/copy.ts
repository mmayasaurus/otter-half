// Every sentence the voyage says. Warm, short, no blame; the partner's display name is always passed in.
import type { HowToStep } from '@/kits/arcade-kit';
import type { Comfort } from '../logic/constants';
import type { TipKey } from '../logic/levels';

export interface Tip { element: TipKey; title: string; body: string; }

export const TIPS: Readonly<Record<TipKey, Tip>> = {
  wave: { element: 'wave', title: 'Waves', body: 'Line up four and you get a Wave. Set it off and it washes a whole line clean.' },
  whirlpool: { element: 'whirlpool', title: 'Whirlpools', body: 'An L or T of five spins up a Whirlpool. It clears everything close to it.' },
  moonstone: { element: 'moonstone', title: 'Moonstones', body: 'Five in a row makes a Moonstone. Swap it with any glass to collect every piece of that colour.' },
  current: { element: 'current', title: 'The current', body: 'See the marked row? It slides one tile every few moves. Plan a move ahead and let it help.' },
  sand: { element: 'sand', title: 'Sand', body: 'Match on top of sand to brush it away. Clear it all to finish.' },
  'deep-sand': { element: 'deep-sand', title: 'Deep sand', body: 'The darker patches are two layers thick. Match there twice, or let a Wave do some of the sweeping.' },
  barnacle: { element: 'barnacle', title: 'Barnacles', body: 'Barnacles do not move. Match right next to them to crack them off.' },
  tangle: { element: 'tangle', title: 'Tangles', body: 'Tangled glass is stuck in kelp. Match it once to free it.' },
  anchor: { element: 'anchor', title: 'Anchors', body: 'Anchors want the seabed. Clear what is under them and down they go.' },
  holes: { element: 'holes', title: 'Rock pools', body: 'Some boards have gaps where the rock pokes through. Glass falls past them, so look at what lands where.' },
  'six-glass': { element: 'six-glass', title: 'A sixth colour', body: 'One more kind of glass has washed in. Matches are scarcer, so take a breath and look twice.' },
};

export const OUT_OF_MOVES: readonly string[] = [
  'The tide went out a touch early.',
  'That board was being difficult on purpose.',
  'Nearly. The sea respects the effort.',
  'Fresh board, fresh luck.',
  'Some boards are just showing off.',
  'The glass will still be here. So will you.',
  'A gull saw the whole thing and thought you were very good.',
  'The next tide is already on its way in.',
  'Shake the sand off and have another look.',
  'Nobody is counting. Least of all the sea.',
];

export const OUTRO_LINES: Readonly<Record<1 | 2 | 3, readonly string[]>> = {
  1: [
    'Cleared, and that is what counts.',
    'Across in one piece.',
    'Through with a splash to spare.',
    'The way ahead is open. Lovely work.',
    'Not every crossing needs to be tidy.',
    'You made it look like an adventure.',
  ],
  2: [
    'Tidy sailing.',
    'The gulls are impressed. They rarely are.',
    'Good hands on the wheel.',
    'Smooth enough to keep your tea level.',
    'That one had some real shine to it.',
    'A fine piece of seamanship.',
  ],
  3: [
    'Flawless. Somebody frame this board.',
    'Three stars and not a ripple wasted.',
    'The sea is taking notes.',
    'That was a masterpiece in glass.',
    'Even the barnacles clapped.',
    'Polished, start to finish.',
  ],
};

export const WHEEL_PRESETS: readonly string[] = [
  'Fresh eyes, please.',
  'That anchor will not budge.',
  'Find me a Whirlpool?',
  'I trust you completely.',
  'One corner is driving me up the mast.',
  'You always spot the good ones.',
];

export const RETURN_PRESETS: readonly string[] = [
  'Left you a Wave on the right.',
  'The sand is nearly gone.',
  'Go get it.',
  'I may have made it worse. Lovingly.',
  'Look at the bottom row first.',
  'All yours again, captain.',
];

export const PASS_PRESETS: readonly string[] = [
  'This one has your name on it.',
  'Tag, you are it.',
  'I warmed it up for you.',
  'My paws need a rest. Yours look ready.',
];

/** Shown while a board is out with the partner. */
export const MOORED_LINES: ReadonlyArray<(name: string) => string> = [
  () => 'Your board is in good paws.',
  (name) => `Moored with ${name}. No rush.`,
  (name) => `${name} has the wheel. Have a biscuit.`,
  () => 'Tied up safely. It will keep as long as it needs to.',
];

export const HOW_TO: HowToStep[] = [
  { title: 'Line up three', body: 'Swap two neighbours to line up three of the same glass. Longer lines leave something special behind.' },
  { title: 'Meet the goals', body: 'Every level lists what to do before the moves run out. Leftover moves turn into a bright finish.' },
  { title: 'One chart for two', body: 'Clear a level and it opens the next for you both. Nobody waits for anybody.' },
  { title: 'Stars are your own', body: 'Each of you earns your own stars. A level you have both cleared gets a gold pin.' },
  { title: 'Stuck? Ask for a paw', body: 'Pause and send your exact board over for three free moves, or pass the level along.' },
  { title: 'Tide 15', body: 'Fifteen moves, one free board, as many points as you can find. Send the same board to your partner to compare.' },
];

export const COMFORT_LINES: Readonly<Record<Comfort, readonly string[]>> = {
  calm: ['+5 moves on every voyage level', 'Idle hint after 4 seconds'],
  rolling: ['Standard moves', 'Idle hint after 8 seconds'],
  choppy: ['3 fewer moves on every voyage level', 'No idle hint'],
};
export const COMFORT_FOOTER = 'Star scores are the same at every comfort level. Tide 15 always has exactly 15 moves.';
export const describeComfort = (level: Comfort): string[] => [...COMFORT_LINES[level]];

/** Deterministic pick, so a re-render never swaps the line under the reader. */
export function pick<T>(lines: readonly T[], seed: number): T {
  return lines[((Math.trunc(seed) % lines.length) + lines.length) % lines.length];
}

export const copy = {
  locked: (n: number, hasPartner: boolean) => `Clear Level ${n} first.${hasPartner ? ' Either of you will do.' : ''}`,
  sailOn: (n: number) => `Sail on · Level ${n}`,
  board: 'New tide charts arrived, so that board was set aside.',
  replaceTitle: 'Replace your saved board?',
  replaceBody: (next: number, saved: number) => `Starting Level ${next} replaces your saved Level ${saved} board.`,
  replayReplaces: (saved: number) => `Starting this replaces your saved Level ${saved} board.`,
  replayUndoes: (level: number) => `You have sailed on with this Level ${level} board since. Taking theirs puts your newer moves back in the sea.`,
  newDipReplaces: (left: number) => `A new board replaces the Tide 15 you left with ${left} ${left === 1 ? 'move' : 'moves'} to go.`,
  noSuchDip: 'There is no dip on that day.',
  comfortVoyage: 'Comfort changes the idle hint now, and the moves from your next board.',
  comfortTide: 'Comfort only changes the idle hint here. It is always fifteen moves.',
  offlineChip: 'Offline. Your progress will sync.',
  starsForTwo: 'Stars for two, once your partner joins the Raft.',
  notSailed: 'Not sailed yet',
  driftedOff: 'This board has drifted off. Nobody is stuck.',
  sailedOn: (name: string) => `${name} sailed on without it. No harm done.`,
  otherPrint: (name: string) => `Your chart is a different print from ${name}’s. Update both phones and ask again.`,
  offlineReturn: 'You are offline. Your moves are saved here; send them when you are back.',
  cancelOffline: 'Cannot reach the Raft right now. Try again in a moment, or start fresh.',
} as const;
