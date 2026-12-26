// Every word Tidestack says. Pools are picked with a cosmetic random stream, never with the bag's.

import { rng } from '@/core/gamekit';
import type { PieceKind } from './pieces';

export const PIECE_NAMES: Readonly<Record<PieceKind, string>> = {
  twig: 'Twig', elbow: 'Elbow', plank: 'Plank', crate: 'Crate', cleat: 'Cleat', hook: 'Hook', boot: 'Boot',
  swash: 'Swash', backwash: 'Backwash', pearl: 'Pearl',
};

export const HOW_TO: ReadonlyArray<{ title: string; body: string }> = [
  {
    title: 'Stack the driftwood',
    body: 'Slide pieces sideways, tap to turn them, flick down to drop. Fill a whole row and it washes away.',
  },
  {
    title: 'Mind the tide',
    body: 'Water rises under your stack and lifts everything. It only moves between pieces, and the gauge shows when the next rise is due.',
  },
  {
    title: 'Clear rows to push it back',
    body: 'Every row you clear sends the tide down a row. A row with a pearl in it sends it down two.',
  },
  {
    title: 'Stay under the rope',
    body: 'If a piece settles above the top line you’re washed over. A clear that pulls it back under saves you.',
  },
  { title: 'Use your pocket', body: 'Tuck one piece away for later. Swipe up, or tap the pocket.' },
];

const ROW_CALLOUTS: readonly string[] = ['', '', 'Two-plank', 'Three-plank', 'Deck clear!'];
const CHAIN_CALLOUTS: Readonly<Record<number, string>> = { 2: 'Rolling', 3: 'On a swell', 4: 'Tide turner' };

export function chainCallout(c: number): string {
  if (c < 2) return '';
  return CHAIN_CALLOUTS[c] ?? `Unsinkable ×${c}`;
}

/** The words over a clear, biggest news first; at most three so they never pile up. */
export function clearCallouts(e: { rows: number; chain: number; pearlRows: number; lowTide: number; cleanRaft: boolean }): string[] {
  const all = [
    e.cleanRaft ? 'Clean raft!' : '', ROW_CALLOUTS[Math.min(e.rows, 4)], e.pearlRows > 0 ? 'Pearl row' : '',
    chainCallout(e.chain), e.lowTide > 0 ? `Low tide +${e.lowTide}` : '',
  ];
  return all.filter(Boolean).slice(0, 3);
}

export const WASHED_LINES: readonly string[] = [
  'Washed over. The sea borrowed your stack; it does that.',
  'Tide’s in. Your otter is already fishing the planks back out.',
  'That swell had opinions.',
  'Up and over. Even otters get splashed.',
  'A fine raft while it lasted.',
  'High water wins this round. The driftwood will drift back.',
  'The rope held. The water simply went round it.',
  'Your raft is now several smaller rafts.',
  'Splash. The gulls gave it a respectful silence.',
  'The sea says thank you for the lovely furniture.',
  'Everything floats eventually. Yours just floated early.',
  'Paws wet, spirits dry.',
];

export const SPRINT_LINES: readonly string[] = [
  'Time! Two tidy minutes.',
  'And that’s the tide table for today.',
  'Paws up. Let’s count the planks.',
  'Two minutes, well stacked.',
  'Time! The harbour clock is impressed.',
  'Down tools. The raft looks good from here.',
  'Two minutes gone, and most of them dry.',
  'Time! Your otter would like a biscuit.',
];

export const BAIL_LINES: readonly string[] = [
  'Bailing out! Back in three.',
  'Whoops, soggy. Fresh well coming up.',
  'Your otter grabs the bucket.',
  'Water out, planks in. One moment.',
  'A small splash. Starting the pile again.',
  'All paws to the pump!',
];

export const STAGES: ReadonlyArray<{ name: string; arrival: string }> = [
  { name: 'Harbour Mouth', arrival: 'Past the harbour wall. The open water says hello.' },
  { name: 'Sandbar Shallows', arrival: 'Over the sandbar with a paw’s width to spare.' },
  { name: 'Kelp Forest', arrival: 'Through the kelp, and only a little tangled.' },
  { name: 'Gull Rocks', arrival: 'The gulls had notes. You ignored them beautifully.' },
  { name: 'Lantern Reef', arrival: 'Halfway, and the reef left every lantern on for you.' },
  { name: 'Foggy Narrows', arrival: 'You couldn’t see a thing and stacked it anyway.' },
  { name: 'Whale Road', arrival: 'A whale waved. You two were too busy stacking to panic.' },
  { name: 'Storm Shelf', arrival: 'The shelf threw everything it had. You two threw it back.' },
  { name: 'Moonlit Deep', arrival: 'Quiet water, bright moon, and a very tall pile of planks.' },
  { name: 'Home Cove', arrival: 'Home Cove. Ten stages, one well, two paws.' },
];
/** Stage numbers run from 1. */
export const stageName = (stage: number): string => STAGES[Math.min(Math.max(stage, 1), STAGES.length) - 1].name;
export const stageArrival = (stage: number): string => STAGES[Math.min(Math.max(stage, 1), STAGES.length) - 1].arrival;

type WaitingLine = (partner: string) => string;
export const WAITING_LINES: readonly WaitingLine[] = [
  (p) => `It’s ${p}’s turn. The well will keep.`,
  (p) => `Three pieces are waiting for ${p}. No rush on a raft.`,
  () => 'Your otter is minding the well.',
  (p) => `Over to ${p}. The planks have been told to behave.`,
  (p) => `The well is bobbing about, saving a spot for ${p}.`,
  (p) => `Good stacking. ${p} takes it from here, whenever.`,
];

export type DuelOutcome = 'survived' | 'points' | 'tie';
type DuelLine = (winner: string, other: string) => string;
export const DUEL_LINES: Readonly<Record<DuelOutcome, readonly DuelLine[]>> = {
  survived: [
    (w, o) => `${w} takes the round. The water was rude to ${o}.`,
    (w) => `${w} stays dry. Round to the drier otter.`,
    (w, o) => `${o} got the splash, ${w} gets the round.`,
    (w) => `Last raft floating: ${w}.`,
    (w, o) => `${w} rode it out while ${o} went for a swim.`,
    (w) => `The tide picked a favourite, and it was ${w}.`,
  ],
  points: [
    (w) => `Both washed over; ${w} was drier on points.`,
    (w) => `Two splashes, one neater pile. ${w} takes it.`,
    (w) => `Everyone is soaked. ${w} is soaked with more points.`,
    (w, o) => `${w} and ${o} went under together; the planks counted for ${w}.`,
    (w) => `A photo finish at the waterline. ${w}, by a plank.`,
    (w) => `Both rafts gone. ${w} had stacked a little more of theirs.`,
  ],
  tie: [
    () => 'Dead heat. The rope stays put.',
    () => 'Exactly level. The sea is very impressed.',
    () => 'Same splash, same score. Uncanny.',
    () => 'A tie! Shake paws.',
    () => 'Nobody wins, nobody dries off.',
    () => 'Perfectly matched. As suspected.',
  ],
};

/** Pick from a pool with a named cosmetic stream; the same seed always gives the same line. */
export function pick<T>(pool: readonly T[], seed: number, label: string): T {
  return pool[rng(seed).fork(`cosmetic:${label}`).int(0, pool.length - 1)];
}

const plural = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;
const NUMBER_WORDS = ['No', 'One', 'Two', 'Three', 'Four'];

/** Spoken lines for the hidden status element. */
export const SAY = {
  clear: (rows: number, tide: number): string =>
    `${NUMBER_WORDS[rows] ?? rows} ${rows === 1 ? 'row' : 'rows'} cleared. Tide ${tide}.`,
  rise: (tide: number): string => `The tide rises to ${tide}.`,
  swell: (rows: number): string => `A swell lands: ${plural(rows, 'row', 'rows')}.`,
  incoming: (rows: number): string => `${plural(rows, 'row', 'rows')} of swell on the way.`,
  bail: 'Bailing out. A fresh well in three seconds.',
  washed: 'Washed over.',
  time: 'Time is up.',
  myTurn: 'Your turn in the shared well.',
  theirTurn: (partner: string): string => `It’s ${partner}’s turn in the shared well.`,
} as const;

export const COPY = {
  newHere: 'New here? Start with Rising Tide on calm.',
  modes: {
    endless: { title: 'Rising Tide', blurb: 'Endless. The water climbs; your clears push it back.' },
    sprint: { title: 'Sprint', blurb: 'Two minutes on one seed. Send it over, or race an echo.' },
    duel: { title: 'Swell Duel', blurb: 'Live, best of three. Your clears raise their tide.' },
    well: { title: 'One Well, Two Paws', blurb: 'One shared well, three pieces a turn, a ten-stage voyage.' },
  },
  badge: { live: 'Live', myTurn: 'Your turn', ready: 'Ready to pass', stage: (n: number): string => `Stage ${n} of 10` },
  sprintSheet: {
    title: 'Sprint',
    lead: 'Two minutes. A wash-over costs points and three seconds, never the dip.',
    dip: 'Dip now',
    race: (name: string): string => `Race ${name}’s echo`,
    raceMine: 'Race my own echo',
  },
  dipAgain: 'Dip again',
  /** Facts on the results screen; the kit prints the key itself. */
  detail: { rows: 'Rows', chain: 'Best chain', tide: 'Highest tide', bails: 'Bail-outs' },
  noEcho: 'No echo to race yet — setting one now.',
  savedHere: 'Saved on this phone; it will sync when you’re back online.',
  ready: 'Ready…',
  go: 'Go',
  time: 'Time!',
  paused: 'Paused',
  tide: (n: number): string => `Tide ${n}`,
  next: 'NEXT',
  pocket: 'POCKET',
  bag: 'BAG',
  echo: 'ECHO',
  controls: {
    title: 'Controls',
    row: (scheme: 'drag' | 'pads', left: boolean): string =>
      `${scheme === 'drag' ? 'Drag' : 'Thumb pads'}, ${left ? 'left-handed' : 'right-handed'}`,
    scheme: 'How you steer',
    drag: 'Drag',
    pads: 'Thumb pads',
    dragHint: 'Drag sideways to move, tap to turn, flick down to drop, swipe up for the pocket.',
    padsHint: 'Real buttons under the well. Hold a direction to keep moving.',
    left: 'Left-handed layout',
    leftHint: 'Swaps the side column and the pads. Other arcade games follow this too.',
    distance: 'Drag distance per column',
    distances: { relaxed: 'Relaxed', standard: 'Standard', quick: 'Quick' },
    tapSides: 'Tap left side to rotate the other way',
    delay: 'Repeat delay',
    speed: 'Repeat speed',
    ms: (n: number): string => `${n} ms`,
    tryOut: 'Try it here',
    tryOutHint: 'No tide, no score. Change a setting and feel it at once.',
  },
  comfort: { calm: 'calm water', rolling: 'rolling water', choppy: 'choppy water' },
  pads: {
    left: 'Move left', right: 'Move right', down: 'Step down', cw: 'Rotate clockwise', ccw: 'Rotate counter-clockwise',
    drop: 'Drop', pocket: 'Pocket',
  },
  duel: {
    title: 'Swell Duel',
    away: 'Swell Duel needs you both here.',
    awayBody: (name: string): string => `${name} is off swimming. There is plenty to do meanwhile.`,
    race: 'Race their echo instead',
    challenge: 'Send a sprint challenge',
    solo: 'Play Rising Tide',
    theyPaused: (name: string): string => `${name} paused`,
    waitPaused: 'Both wells are holding still.',
    same: 'Same Shells for you both.',
    nextSoon: 'Next round in a moment.',
    waiting: (name: string): string => `Counting up with ${name}…`,
  },
  well: {
    title: 'One Well, Two Paws',
    empty: 'One well, two paws',
    emptyBody: 'Take turns of three pieces and sail ten stages together.',
    setSail: 'Set sail',
    needsNet: 'Setting sail needs a connection. The well will still be here.',
    skip: 'Skip to my turn',
    pieces: (placed: number): string => `${placed} of 3 pieces placed`,
    again: 'Set sail again',
    rows: (n: number, need: number): string => `${Math.min(n, need)} / ${need} rows`,
    rise: (pieces: number): string => `Tide rises in ${plural(pieces, 'piece', 'pieces')}`,
    /** Beside a wave icon, where there is no room for the sentence. */
    riseShort: (pieces: number): string => `in ${pieces}`,
    lift: 'Lift',
    undo: 'Undo',
    pass: (name: string): string => `Pass the well to ${name}`,
    /** The third piece of the last stage: nothing is left to pass on. */
    bringHome: 'Bring the raft home',
    docked: 'All ten stages. The rope is ready.',
    passed: (name: string): string => `Passed. ${name}’s paws next.`,
    offline: 'Saved on this phone. It sails as soon as the app is online again.',
    sailed: (name: string): string => `Your turn in the shared well has sailed. ${name}’s paws next.`,
    sailedHome: 'Your last turn sailed, and the well is in Home Cove!',
    sailedLate: 'The shared well had already moved on, so your saved turn was let go.',
    conflict: 'The well changed while you were away. Here’s the latest.',
    watch: 'Watch again',
    watching: (name: string): string => `What ${name} just did`,
    watchingMine: 'What you just did',
    endless: 'Play Rising Tide',
    sprint: 'Dip a Sprint',
    bail: 'Bailed out! This stage starts again; the voyage sails on.',
    oldRules: 'This voyage was sailed on an older tide table.',
    oldRulesBody: 'It stays as it is. A fresh one is one tap away.',
    newRules: 'This voyage sails on a newer tide table.',
    newRulesBody: 'This phone still has the older game. Refresh to carry on where you two left off.',
    refresh: 'Refresh',
    arrived: 'Home Cove!',
    arrivedBody: 'Ten stages, one well, two paws.',
    totals: { pieces: 'Pieces placed', rows: 'Rows cleared', bails: 'Bail-outs' },
    record: { pieces: 'Fewest pieces yet', bails: 'Fewest bail-outs yet' },
    stage: (n: number): string => `Stage ${n} of 10`,
  },
  notify: {
    turnTitle: 'Your paws on the well',
    turnBody: (name: string, rows: number): string =>
      rows === 0 ? `${name} placed three. Your move.` : `${name} placed three and cleared ${plural(rows, 'row', 'rows')}.`,
    arrivedTitle: 'Home Cove!',
    arrivedBody: 'The voyage is complete. Come and see.',
  },
  feed: {
    stage5: 'reached Lantern Reef in the shared well',
    arrived: 'sailed the well all the way to Home Cove',
  },
} as const;
