// Every word a player reads in Dots and Boxes, and the scripts of the four little rules demos. No JSX, no logic.
import type { RulePreset, RuleSpec } from '@/kits/table-core-kit';
import type { DotsRules, Size } from './rules';

export const PRESETS: RulePreset<DotsRules>[] = [
  { id: 'classic', kind: 'classic', title: 'Classic', blurb: '25 pools. Best side by side, or over a lazy week or two.', rules: { size: 5, border: false } },
  { id: 'quick', kind: 'quick', title: 'Small pool', blurb: '9 pools, about 15 turns. Good for playing apart.', rules: { size: 3, border: false } },
];

export const RULE_SPECS: RuleSpec<DotsRules>[] = [
  {
    key: 'size', kind: 'choice', label: 'Board size', help: 'How many pools across.', default: 5,
    options: [{ value: 3, label: '3 by 3' }, { value: 5, label: '5 by 5' }],
  },
];

/** Moves of a 3 by 3 demo, in the notation of the move log: a line id, or 's' for Scoop. */
export interface DemoScript {
  /** On the sand from the start. */
  before: string[];
  /** Drawn one by one. */
  steps: string[];
}

export interface Page { title: string; body: string; demo: DemoScript }

export const PAGES: Page[] = [
  {
    title: 'Draw a line',
    body: 'Take turns joining two dots that sit side by side, across or down. Any open line will do.\n\nThe squares between the dots are **tide pools**.',
    demo: { before: [], steps: ['h:1:1', 'v:2:2'] },
  },
  {
    title: 'Close it, claim it',
    body: 'Draw the fourth side of a pool and it is **yours**. It does not matter who drew the other three.\n\n• You **must** go again.\n• One line can close two pools at once: that is two for you, and still one more go.',
    demo: { before: ['h:1:0', 'h:1:1', 'h:2:0', 'h:2:1', 'v:1:0', 'v:1:2'], steps: ['v:1:1'] },
  },
  {
    title: 'The clever bit',
    body: 'Late on, every line gives something away. Take a whole run and you must open the next one.\n\nSo sometimes the best move is to **leave two pools** behind, and let your partner open the big run instead.',
    // A corridor of four, opened at the bottom: two pools taken, then the far line instead of the next one.
    demo: { before: ['v:0:0', 'v:1:0', 'v:2:0', 'h:3:0', 'v:0:1', 'v:1:1', 'h:2:1', 'h:3:1', 'v:2:2'], steps: ['v:2:1', 'h:2:0', 'h:0:0'] },
  },
  {
    title: 'Scoop and finish',
    body: '**Scoop** takes every pool on offer in one go. Handy, not always wise.\n\nWhen the last line is drawn, whoever has **more pools** wins.',
    demo: { before: ['h:1:0', 'h:1:1', 'h:1:2', 'h:2:0', 'h:2:1', 'h:2:2', 'v:1:0'], steps: ['s'] },
  },
];

export const WHY = {
  drawn: 'That line is already drawn.',
  unknown: "There's no line there to draw.",
  turn: "Hold on, it's not your go yet.",
  over: "Every line's been drawn. This one's done.",
  scoop: 'Nothing to scoop just now.',
} as const;

export const COACH = {
  scoop: 'Scoop takes them all in one go.',
  again: 'Yours! Go again.',
  late: 'Every line gives something away now. Pick the shortest run.',
  trap: 'A pool with two sides drawn is a trap. Try not to add the third.',
} as const;

export const TEXT = {
  grid: (n: number): string => `Tide pools, ${n} by ${n}`,
  left: (lines: number): string => (lines === 0 ? 'All drawn.' : lines === 1 ? '1 line left' : `${lines} lines left`),
  scoop: (pools: number): string => `Scoop ${pools} pools`,
  rare: (name: string): string => `Oh! ${name}.`,
} as const;

/** By resident number; 0 is nobody. */
export const RESIDENTS: readonly string[] = [
  '', 'A shore crab, one claw up', 'A periwinkle', 'A sea star', 'A hermit crab in its new house', 'A limpet, unmoved', 'A shrimp, mostly eyebrows',
  'An anemone', 'A small flat fish', 'A tiny octopus in a teacup', 'A message in a bottle', 'A seahorse with a scarf', 'A pearl, winking',
];

// ---- the move log --------------------------------------------------------------------------------------------

/** 'above row 2, pool 3'. The outer bottom and right edges are named from the pool they close. */
export function lineName(n: Size, line: string): string {
  const [dir, r, c] = line.split(':');
  const row = Number(r);
  const col = Number(c);
  if (dir === 'h') return row < n ? `above row ${row + 1}, pool ${col + 1}` : `below row ${n}, pool ${col + 1}`;
  return col < n ? `left of row ${row + 1}, pool ${col + 1}` : `right of row ${row + 1}, pool ${n}`;
}

export function describeLine(name: string, n: Size, line: string, pools: number, final: boolean): string {
  if (pools === 0) return `${name} drew ${lineName(n, line)}.`;
  if (pools === 2) return `${name} closed two pools with one line.`;
  return final ? `${name} closed a pool.` : `${name} closed a pool and goes again.`;
}
export const describeScoop = (name: string, pools: number): string => `${name} scooped ${pools} pools.`;
export const describeEnd = ([a, b]: readonly [number, number], names: readonly [string, string]): string =>
  (a === b ? `All drawn: ${a} each. Level.` : `All drawn: ${names[0]} ${a}, ${names[1]} ${b}.`);

/** Badges on the result card. They carry no names: the card stands under both. */
export const FEAT_LINES = {
  byOne: 'Won by a single pool.',
  longRun: (pools: number): string => `${pools} pools claimed in one go.`,
  leftTwo: 'Left pools on the table and still won.',
} as const;

/** What a level does that its slip rate does not say. */
export const DISCLOSURES = {
  ripple: ['Ripple grabs whatever is free and does not look ahead.'],
  swell: ['Swell never leaves pools behind on purpose.'],
  surge: ['Surge counts chains, and it will leave you two pools to win the next eight.'],
} as const;
