// Every line of Splash Duels that is not a splash card or a how-to step. Lines name people, never tease them.
import { rng } from '@/core/gamekit';

/** `{name}` = who took it. */
export const RIBBONS = {
  won: ['{name} takes the splash', '{name} had the quicker paws', 'That one floats {name}\'s way', 'The pool nods to {name}'],
  close: ['{name} by a whisker', '{name}, by one drop'],
  even: ['Dead heat', 'Nothing in it. Share the towel.'],
} as const;
/** A splash this close counts as a whisker. */
export const WHISKER = 30;

export const SERIES_LINES = {
  won: [
    '{winner} takes the knot, {a} to {b}. Same Shells for you both.',
    '{a} to {b}, and the knot goes to {winner}. Same Shells for you both.',
    'The knot drifts to {winner}, {a} to {b}. Same Shells for you both.',
  ],
  close: ['{a} to {b}. Closer than it looks. {winner} takes the knot.', '{winner} takes the knot, {a} to {b}. The pool held its breath.'],
  even: [
    'Dead heat. The rope stays put.', 'A dead heat, {a} all. Same Shells, one towel.', '{a} all. The rope shrugs and stays where it is.',
  ],
} as const;

export const BOT_SERIES_LINES = {
  me: 'You take the series, {a} to {b}. Pebble floats on.',
  pebble: 'Pebble takes the series, {a} to {b}. Pebble would like a snack.',
  even: 'Dead heat, {a} all. Pebble calls it a nap.',
} as const;

export const UNFINISHED_LINES = [
  'The tide went out at {a}–{b}. No knot, no worries.', 'Paused by real life. It happens.',
  'Left floating at {a}–{b}. No knot, no worries.', '{a}–{b}, and then the day had other plans.',
] as const;

export const PEBBLE_LINES = {
  ahead: [
    'Pebble yawns. Politely.', 'Pebble barely got wet.', 'Pebble offers you a clam.', 'Pebble says it was the current.',
    'Pebble floats past, humming.', 'Pebble saved you a warm rock.',
  ],
  behind: [
    'Pebble demands a recount.', 'Pebble was distracted by a crab.', 'Pebble nods, impressed.', 'Pebble raises one eyebrow.',
    'Pebble blames the sun.', 'Pebble is taking notes.',
  ],
  even: 'Pebble calls that a tie.',
} as const;

export const SLIP_LINES = {
  early: ['Too keen!', 'Wait for the fish.'],
  leaf: ['That was a leaf.', 'Leafy decoy!'],
  beat: ['Nearly.', 'Off the swell.'],
  lull: ['Rest on the flat ones.', 'Flat water. Easy now.'],
} as const;

export const COPY = {
  modes: {
    live: { title: 'Best of five', blurb: 'Five tiny duels, about three minutes' },
    liveAway: 'Needs you both here',
    gauntlet: { title: 'Gauntlet', blurb: 'Three splashes, one score. Send it sealed.' },
    practice: { title: 'Practice with Pebble', blurb: 'Any splash, no audience' },
  },
  away: {
    title: 'Best of five needs you both',
    body: '{name} isn\'t here right now. Two good ways to get your paws wet:',
    practice: 'Practice with Pebble', gauntlet: 'Send a gauntlet', wait: 'Wait at the pool',
  },
  recent: {
    title: 'Recent series', empty: 'No series yet. Best of five takes about three minutes.',
    open: '{a}–{b} so far · pick it up', unfinished: 'unfinished at {a}–{b} · no knot, no worries',
  },
  sitOut: {
    row: 'Splashes we sit out', none: 'All six are in', title: 'Splashes we sit out',
    body: 'Each of you can switch off up to two. They stay out of best of five for both of you.',
    note: 'Gauntlets always draw from all six, so you both play the same three.',
    full: 'Two is the most one otter can sit out.', mine: 'Your pick', theirs: '{name}\'s pick', both: 'You both sit this out', on: 'In the mix',
    count: '{n} left in the mix',
  },
  go: 'Go!',
  skip: 'Tap to start',
  stepOut: { title: 'Step out?', body: 'This splash will start over with new prompts.', stay: 'Stay', leave: 'Step out' },
  washed: 'Washed out. Fresh prompts, no harm done.',
  gauntlet: {
    lineup: 'Three splashes, one score', begin: 'Tap to dive in', of: '{i} of 3', running: '{n} so far', next: 'Tap to carry on', upNext: 'Up next',
    resumeTitle: 'Picking up at splash {i} of 3', resumeBody: 'Your {n} points are safe and dry.', resumeZero: 'Nothing scored yet, so nothing to worry about.',
    carryOn: 'Carry on', startNew: 'Start a new one', table: 'Splash by splash', best: 'new splash best',
    offline: 'Saved on this phone; it will sync when you\'re back online.',
  },
  practice: {
    title: 'Practice', level: 'Pebble is on {level}, same as you.', none: 'Not tried yet', series: 'Best of five with Pebble',
    seriesBlurb: 'Five splashes against the pool\'s most relaxed otter', again: 'Again', next: 'Next splash', seeSeries: 'See the series', another: 'Another splash', done: 'Done', vs: 'You vs Pebble',
    you: 'You {n}', them: '{name} {n}',
  },
  live: {
    of: 'Splash {i} of 5', extra: 'Splash {i}', waiting: '{name} is still splashing…', waitingLine: 'You scored {n}', lineup: 'Getting the lineup…',
    startedOver: 'started over', pending: 'Counting the drops…', rematch: 'Rematch', done: 'Done', next: 'Next splash in a moment',
    table: 'Splash by splash', voided: 'washed out',
  },
  results: { you: 'You', pebble: 'Pebble', announce: 'You {a}, {name} {b}. {line}' },
  settings: { beatTone: 'Beat tone', beatToneHint: 'A soft note on every swell in Heave Ho. The wave shows the beat either way.' },
  feed: {
    won: 'played a best of five in Splash Duels. {winner} takes the knot, {a} to {b}.',
    even: 'played a best of five in Splash Duels. A dead heat, {a} all.',
  },
  pebble: 'Pebble',
} as const;

export function fill(text: string, values: Readonly<Record<string, string | number>>): string {
  return text.replace(/\{(\w+)\}/g, (whole, key: string) => (key in values ? String(values[key]) : whole));
}
/** The same line on both phones for the same seed. */
export const pickLine = (lines: readonly string[], seed: number, label = 'line'): string => rng(seed).fork('cosmetic').fork(label).pick(lines);

export type Side = 'a' | 'b' | 'tie';
export function ribbonLine(a: number, b: number, names: { a: string; b: string }, seed: number): string {
  if (a === b) return pickLine(RIBBONS.even, seed, 'ribbon');
  return fill(pickLine(Math.abs(a - b) <= WHISKER ? RIBBONS.close : RIBBONS.won, seed, 'ribbon'), { name: a > b ? names.a : names.b });
}
/** `a` and `b` are series scores; the higher one is named first. */
export function seriesLine(a: number, b: number, names: { a: string; b: string }, seed: number): string {
  const set = a === b ? SERIES_LINES.even : Math.abs(a - b) === 1 ? SERIES_LINES.close : SERIES_LINES.won;
  return fill(pickLine(set, seed, 'series'), { a: Math.max(a, b), b: Math.min(a, b), winner: a > b ? names.a : names.b });
}
export function pebbleLine(me: number, pebble: number, seed: number): string {
  return me === pebble ? PEBBLE_LINES.even : pickLine(pebble > me ? PEBBLE_LINES.ahead : PEBBLE_LINES.behind, seed, 'pebble');
}
