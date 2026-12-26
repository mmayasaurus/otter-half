// Every word the game says. Nothing is fetched. Variants are picked with the 'cosmetic' random stream.
import { rng } from '@/core/gamekit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { EmoteId } from './logic/types';

/** 40 names, in launch order; later laps add II, III and so on. */
export const RAFT_NAMES: readonly string[] = [
  'The Dunked Biscuit', 'Unsinkable-ish', 'Second Breakfast', 'Slow Tuesday', "Barnacle's Regret",
  'The Long Nap', 'Mostly Rope', 'Kelp Yourself', 'Good Enough II', 'Whisker and Tide',
  'Floats, Technically', 'The Polite Splinter', 'Left a Bit', 'Nobody Measured', 'Damp Ambition',
  'The Borrowed Plank', 'Two Paws Up', 'Knot Today', 'Snack Boat', 'The Gentle Lean',
  'Early Supper', 'Clam Before Noon', 'Paddle Later', 'The Spare Sock', 'Probably North',
  'Wobbles by Design', 'The Quiet Creak', 'Driftwood Darling', 'One More Nail', 'Otterly Level',
  'The Warm Puddle', 'Low Expectations', 'Crumbs Aboard', 'The Sideways Hammock', 'Bring a Towel',
  'Admiral Pudding', 'The Tidy Mess', 'Half a Blanket', 'Mind the Gap', 'Home by Teatime',
];

export type LineKey =
  | 'full' | 'complete' | 'sharedFull' | 'plank' | 'mast' | 'lash' | 'sailing' | 'swap' | 'notMine' | 'theirs';

type Line = string | ((name: string) => string);

export const LINES: Readonly<Record<LineKey, readonly Line[]>> = {
  full: ['The deck is full.', "Not a gap left. That's a raft.", "No room for what's left. Good building.", 'Every bundle has had its turn. Down tools.'],
  complete: ['All twenty aboard!', 'Full order, neatly stowed.', "Twenty for twenty. That's the lot.", 'Last bundle down. Tools away.'],
  sharedFull: ['The deck is full. Launch it?', 'You two filled every corner. Ready to launch?', 'Nothing else fits, and it looks lovely. Launch it?'],
  plank: ['Plank!', "Row's done.", 'One tidy plank.', 'All the way across.'],
  mast: ['Mast raised!', 'Up she goes.', 'Straight as a reed.', 'Top to bottom.'],
  lash: ["Cross-lash! A section's away.", 'Lashed and launched.', 'Good knot. Off it floats.', 'Row, column, rope. Done.'],
  sailing: ['Clear sailing. Nothing but deck.', 'Swept clean. Listen to that quiet.', 'Not a splinter left aboard.'],
  swap: ['Swapped one in so something fits.', 'The pile lent you one that fits.', 'Look for the knot: that one fits.'],
  notMine: [
    (name) => `It's ${name}'s go. Leave a 🐾 to suggest a spot?`,
    (name) => `${name} is up. A 🐾 on the deck might help.`,
    (name) => `Paws off for now, it's ${name}'s bundle next.`,
  ],
  theirs: [(name) => `That one's ${name}'s.`, (name) => `${name} is holding that one.`, (name) => `Hands off, ${name} has plans for that.`],
};

/** One variant, chosen by (seed, n) so a replay says the same thing. Never touches the rules' random streams. */
export function line(key: LineKey, seed: number, n: number, name = ''): string {
  const picked = rng(seed).fork('cosmetic').fork(`${key}-${n}`).pick(LINES[key]);
  return typeof picked === 'string' ? picked : picked(name);
}

/** "laid a spar", "tucked a peg in" … */
const VERBS: Readonly<Record<string, string>> = {
  Peg: 'tucked a peg in', Twig: 'popped a twig down', Slat: 'laid a slat', Elbow: 'fitted an elbow', Spar: 'laid a spar',
  Crate: 'set down a crate', Hook: 'hung a hook', Tiller: 'fitted a tiller', Zig: 'slid a zig in', Beam: 'heaved a beam aboard',
  Knee: 'braced a knee', Thwart: 'fitted a thwart', Crossbrace: 'dropped in a crossbrace',
};

export function didWhat(bundleName: string): string {
  return VERBS[bundleName] ?? `laid a ${bundleName.toLowerCase()}`;
}

/** "Robin laid a spar. Mast raised!" */
export function catchUpLine(name: string, bundleName: string, move: { rows: number; cols: number; chain: number }): string {
  const tail = move.rows > 0 && move.cols > 0 ? " Cross-lash! A section's away."
    : move.cols > 0 ? ' Mast raised!'
      : move.rows > 0 ? ' Plank!' : '';
  const chain = move.chain >= 2 ? ` Chain's at ${move.chain}.` : '';
  return `${name} ${didWhat(bundleName)}.${tail}${chain}`;
}

export const HOW_TO: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Lay a bundle', body: 'Drag a bundle onto the deck. It floats above your thumb so you can see where it lands.' },
  { title: 'Planks and masts', body: "Fill a row of 7 and that plank is finished. Fill a column of 9 and you've raised a mast. Finished lines lift away and leave room." },
  { title: 'Cross-lash', body: 'Finish a row and a column with one bundle for a cross-lash. A raft section floats off to join your fleet.' },
  { title: 'Chains', body: 'Clear lines with back-to-back bundles to build a chain.' },
  { title: 'The lumber pile', body: 'The lumber pile hides nothing. Tap it to see every bundle still to come.' },
  { title: 'The Shared Deck', body: "On the Shared Deck you each hold two bundles and take turns. Leave a paw print where you'd like the other to build." },
];

export const EMOTES: ReadonlyArray<{ id: EmoteId; emoji: string; label: string }> = [
  { id: 'paw', emoji: '🐾', label: 'Try here' },
  { id: 'clear', emoji: '✋', label: 'Keep this clear' },
  { id: 'star', emoji: '⭐', label: 'Lash spot' },
  { id: 'heart', emoji: '💛', label: 'Nice one' },
];

export function emoji(id: EmoteId): string {
  return EMOTES.find((e) => e.id === id)?.emoji ?? '🐾';
}

export const COMFORT_TEXT: Readonly<Record<ComfortLevel, string[]>> = {
  calm: ['Tap a bundle to turn it', 'A tick marks the bundles that still fit', 'Standard lumber pile'],
  rolling: ['Bundles stay the way they are tied', 'Standard lumber pile'],
  choppy: [
    'Five-cell beams, knees, thwarts and crossbraces join the pile in Endless and on the Shared Deck',
    'Deck of 20, the Daily Dip and challenges always use the standard pile, so you both get the same lumber',
  ],
};

export const COMFORT_HEADER: Readonly<Record<ComfortLevel, string>> = {
  calm: 'Calm deck: turning on',
  rolling: 'Rolling deck: no turning',
  choppy: 'Choppy deck: bigger bundles',
};

const plural = (n: number, one: string, many = `${one}s`): string => `${n.toLocaleString('en-US')} ${n === 1 ? one : many}`;

export const copy = {
  modes: {
    shared: { title: 'Shared Deck', blurb: 'One deck, two bundles each. Build it a bit at a time.' },
    deck20: { title: 'Deck of 20', blurb: 'Twenty bundles, one pile. Send it as a challenge.' },
    endless: { title: 'Endless', blurb: 'No clock. Build until nothing fits.' },
  },
  badge: {
    start: 'Start one',
    mine: 'Your turn',
    theirs: (name: string) => `${name}'s turn`,
    full: "Deck's full: launch it",
    resume: 'Resume',
    resume20: (placed: number) => `Resume (${placed}/20)`,
  },
  fleet: {
    title: 'The Fleet',
    none: 'No rafts yet. Lash a row and a column together to launch your first section.',
    strip: (rafts: number, onNext: number) => `Fleet: ${plural(rafts, 'raft')} · ${onNext} of 5 sections on the next`,
    more: 'Show older rafts',
    building: 'Being built',
    sections: (k: number) => `${k} of 5 sections`,
    number: (n: number) => `Raft ${n}`,
    lashed: (name: string, n: number) => `${name} lashed ${n}`,
    emptyTitle: 'No rafts yet',
    emptyBody: "Finish a row and a column with one bundle. That's a cross-lash, and each one launches a section.",
    milestoneFeed: (n: number) => `the fleet grew to ${plural(n, 'raft')}`,
    milestoneToast: (n: number) => `Your fleet has grown to ${plural(n, 'raft')}!`,
  },
  play: {
    nextUp: 'Next up',
    pile: 'Pile',
    pileLabel: (n: number) => `Lumber pile, ${plural(n, 'bundle')} left. Open`,
    undo: 'Undo',
    turn: 'Turn',
    place: 'Place here',
    pickSpot: 'Now tap the deck',
    noSpot: "It doesn't fit there. Try another spot.",
    fits: 'fits',
    noRoom: 'no room yet',
    seeHow: 'See how you did',
    takeBack: 'Take it back',
    points: (n: number) => plural(n, 'point'),
    updated: 'Fresh deck after an update.',
    kept: 'Your deck is kept. Come back any time.',
    keptToday: 'Your deck is kept. Come back any time today.',
    chain: (n: number) => `Chain ${n}`,
    laid: (n: number) => `${plural(n, 'bundle')} laid`,
    sections: (n: number) => plural(n, 'raft section'),
    notCounted: "That deck couldn't be counted. Open it again to retry.",
    offline: "Offline. We'll send your score when you're back.",
    deckLabel: (filled: number, score: number) => `Deck, 7 by 9. ${plural(filled, 'cell')} filled. Score ${score.toLocaleString('en-US')}.`,
    tray: 'Bundles',
  },
  pile: {
    title: (no: number) => `Lumber pile ${no}`,
    empty: 'Every bundle from this pile is out on deck.',
    always: "Every pile is the same 18 bundles, shuffled by this deck's seed. Bundles only leave the pile for your tray.",
    promise: 'Fit promise: if nothing in a fresh tray fits but something in the pile would, the first one that fits swaps in. Look for the knot.',
    swaps: (n: number) => `Swaps this deck: ${n}`,
    final: 'Final delivery',
    finalBody: 'The last two bundles, once this pile is used up.',
  },
  settings: {
    startOver: 'Start over',
    startOverTitle: 'Start a fresh deck?',
    startOverBody: (score: number) => `This deck is at ${plural(score, 'point')}. It won't be counted.`,
    startOverYes: 'Fresh deck',
    startOverNo: 'Keep building',
    lift: 'Lift bundles higher',
    liftHint: 'More room between your thumb and the bundle',
    confirm: 'Ask before placing',
    confirmHint: 'Dropping a bundle waits for "Place here"',
    nextUp: 'Show next tray',
    comfortNote: 'Your deck is kept when you leave. A comfort change starts with your next deck.',
    sharedComfortNote: 'This deck keeps its comfort level until it is launched.',
    launchNow: 'Launch this deck now',
    launchTitle: 'Launch the Shared Deck?',
    launchBody: (score: number) => `It goes out with a joint score of ${score.toLocaleString('en-US')}. You can build another straight away.`,
    launchYes: 'Launch it',
    launchNo: 'Keep building',
  },
  shared: {
    title: 'Shared Deck',
    intro: 'One deck, built by both of you, a bundle at a time.',
    start: 'Start a Shared Deck',
    another: 'Build another',
    yours: 'Yours',
    theirs: (name: string) => `${name}'s`,
    mineTurn: 'Your turn',
    theirTurn: (name: string) => `${name}'s turn`,
    fullPill: 'Deck full',
    jointBest: (score: number) => `Joint best ${score.toLocaleString('en-US')}`,
    launch: 'Launch our deck',
    launchedTitle: 'Launched!',
    launchedRecord: 'A new joint best',
    changed: 'The deck changed while you were placing. Have another look.',
    offline: "You're offline. The Shared Deck needs a connection to pass the turn. Solo decks work anywhere.",
    unsent: 'No connection just now, so nothing has changed.',
    older: 'This deck was built before an update.',
    olderLaunch: 'Launch it as it stands',
    newer: "Your partner's app is newer. Reload to keep building.",
    reload: 'Reload',
    tookBack: (name: string) => `${name} took that one back.`,
    emotes: 'Leave a note on the deck',
    wait: (name: string) => `While ${name} thinks`,
    playDeck20: 'Play a Deck of 20',
    playEndless: 'Play Endless',
    sections: 'Raft sections',
    bestChain: 'Best chain',
    jointScore: 'Joint score',
    laidBy: (name: string) => `${name} laid`,
    comfortRule: (header: string) => `${header}. A Shared Deck always takes the calmer of your two levels.`,
    startFailed: "That didn't reach the server. Try again in a moment.",
    missedTitle: 'Your last deck has sailed!',
    toNewDeck: 'On to the new deck',
    keepTurn: (name: string) => `Nothing ${name} holds fits, so it's still your go.`,
  },
  results: { bundles: 'Bundles', planks: 'Planks', masts: 'Masts', lashes: 'Cross-lashes', chain: 'Best chain' },
  notify: {
    turnTitle: 'Your bundle on the Shared Deck',
    turnBody: (name: string, bundleName: string, waiting: number) =>
      `${name} ${didWhat(bundleName)}. ${waiting === 1 ? 'One of yours is' : 'Two of yours are'} waiting.`,
    fullTitle: 'The Shared Deck is full',
    fullBody: 'Have a look, then launch it together.',
  },
  feed: {
    launched: (score: number, sections: number, record: boolean) =>
      `launched a Shared Deck: ${plural(score, 'point')} and ${plural(sections, 'raft section')}${record ? ', a new joint best' : ''}`,
  },
} as const;
