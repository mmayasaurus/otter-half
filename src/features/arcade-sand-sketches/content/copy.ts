// The module's voice, in one file: warm, specific, never scolding, never about speed or who did more.
import type { Axis } from '../logic/clues';
import { colLetter, lineName } from '../logic/clues';
import type { Grade } from '../logic/solver';

export type RibbonId = 'kelp' | 'shell' | 'star' | 'driftwood';
export const RIBBONS: ReadonlyArray<{ id: RibbonId; name: string }> = [
  { id: 'kelp', name: 'kelp ribbon' },
  { id: 'shell', name: 'shell paper' },
  { id: 'star', name: 'star net' },
  { id: 'driftwood', name: 'driftwood box' },
];
export const ribbonName = (id: RibbonId): string => RIBBONS.find((r) => r.id === id)?.name ?? 'kelp ribbon';

export const GRADE_WORDS: Readonly<Record<Grade, string>> = { gentle: 'gentle', standard: 'standard', deep: 'deep' };

export const SOLVED_SOLO: readonly string[] = [
  'Uncovered.', 'There it is.', 'The tide approves.', 'Hello, you.', 'It was under there all along.',
  'Grain by grain.', 'Neatly done.', 'That one was hiding well.',
];
export const SOLVED_TOGETHER: readonly string[] = [
  'Two paws, one picture.', 'Drawn by both of you.', 'Four paws make light work.', 'The two of you found it.',
  'One stick, shared.', 'That is going on the driftwood.',
];
export const SOLVED_GIFT: readonly string[] = [
  'Look what was in there.', 'Unwrapped, grain by grain.', 'Made for you, found by you.',
];
export const DOZE_LINES: readonly string[] = ['No rush.', 'The tide can wait.', 'Resting my whiskers.'];

/** The same line for the same picture, so a reload never shuffles the words. */
export const pick = (lines: readonly string[], key: string): string => {
  let h = 7;
  for (let i = 0; i < key.length; i++) h = (h * 31 + key.charCodeAt(i)) >>> 0;
  return lines[h % lines.length]!;
};

const nGrains = (n: number): string => `${n} ${n === 1 ? 'grain' : 'grains'}`;
const lineIn = (axis: Axis, i: number): string => (axis === 'row' ? `row ${i + 1}` : `column ${colLetter(i)}`);

export const COPY = {
  checkClean: 'All good so far.',
  slipHint: 'A ripple means that grain isn\'t right yet. No harm done.',
  sniffSlips: 'Something\'s off where the ripples are.',
  sniffLine: (axis: Axis, i: number): string =>
    axis === 'row' ? `${lineName(axis, i)} has something to give.` : `${lineName(axis, i)} is worth a look.`,
  sniffCount: (axis: Axis, i: number, n: number): string => `${nGrains(n)} in ${lineIn(axis, i)} can be settled.`,
  sniffNothing: (mine: 'rows' | 'columns', partner: string): string =>
    `Nothing certain in your ${mine} right now. Ask ${partner} about a ${mine === 'rows' ? 'column' : 'row'}.`,
  smoothTitle: 'Smooth this sketch over?',
  smoothBody: 'The sand forgets everything.',
  smoothSharedBody: 'It goes for both of you. The sand forgets everything.',
  tideMoved: 'The tide moved a few grains while you were apart. Nearly there.',
  partnerHere: (name: string): string => `${name} is here`,
  partnerAway: (name: string): string => `${name} isn't on this board right now`,
  fourOpen: 'Four sketches are already in the sand. Finish or smooth one to start another.',
  togetherEmpty: 'Pick a picture and trace it together, at the same time or hours apart.',
  galleryEmpty: 'The first picture is five grains wide.',
  washedAway: 'This sketch washed away with an update.',
  smoothedOver: 'This sketch was smoothed over.',
  giftSent: (name: string): string => `Wrapped and left on ${name}'s shore.`,
  giftCard: (name: string, ribbon: RibbonId): string => `A sketch from ${name}, tied with ${ribbonName(ribbon)}`,
  giftGone: (name: string): string => `${name} took this one back to touch it up.`,
  giftTooLate: (name: string): string => `${name} just uncovered it!`,
  shoreFull: (name: string): string => `${name}'s shore is full (5 waiting). This one keeps as a draft.`,
  patternLine: 'No two tides leave the same pattern.',
  sealIt: 'Send it sealed',
  sealBody: (name: string): string => `${name} gets this pattern, one dip each. The times stay sealed until you've both uncovered it.`,
  sealed: (name: string): string => `Sealed and on its way to ${name}.`,
  sealFull: 'Three sealed patterns are already out at sea. Let the tide bring one back first.',
  sealFailed: 'That one wouldn\'t seal. Try the next pattern.',
  thin: 'A few more grains and we can check it.',
  full: 'Leave a little sand showing.',
  fair: (grade: Grade): string => `Fair: solvable with no guessing · ${grade}`,
  stuck: (n: number): string => `Needs a nudge: ${nGrains(n)} can't be worked out`,
  searching: 'Looking for the gentlest fix…',
  noFix: 'This one needs more than a nudge. Longer strokes and fewer scattered grains solve best.',
  addGrain: (row: number, col: number): string => `Add one grain at row ${row + 1}, column ${colLetter(col)}`,
  brushGrain: (row: number, col: number): string => `Brush away the grain at row ${row + 1}, column ${colLetter(col)}`,
  keepExactly: (n: number, name: string): string => `Keep it exactly. Reveal ${nGrains(n)} for ${name} before they start.`,
  coverStart: 'Tap to uncover the clues. The clock starts when you do.',
  coverResume: (time: string): string => `Tap to keep going · ${time} so far`,
  splitBanner: (mine: 'rows' | 'columns', partner: string): string =>
    `You hold the ${mine}. ${partner} holds the ${mine === 'rows' ? 'columns' : 'rows'}.`,
} as const;

export const PINGS: ReadonlyArray<{ emoji: string; label: string }> = [
  { emoji: '👀', label: 'Look here' },
  { emoji: '✅', label: 'This one\'s done' },
  { emoji: '❓', label: 'Not sure' },
  { emoji: '🧹', label: 'Clear this' },
  { emoji: '💛', label: 'Nice' },
];

export const HOW_TO: ReadonlyArray<{ title: string; body: string }> = [
  { title: 'Numbers are grooves', body: 'Each number is a run of traced grains, in order, with at least one empty grain between runs.' },
  { title: 'Trace and Pebble', body: 'Trace what must be there. Pebble what cannot be, so you remember.' },
  { title: 'Drag along a line', body: 'Strokes lock to a row or a column and count as you go. Tapping one grain works too.' },
  { title: 'No guessing', body: 'Every picture here can be finished by logic alone.' },
];

export function describeComfort(level: 'calm' | 'rolling' | 'choppy'): string[] {
  const shared = 'Comfort is yours alone. On a shared grid each of you sees your own setting; Tide Pattern times show the comfort they were set at.';
  if (level === 'calm') return ['Slips ripple the moment you make them', 'Sniff: your otter points at a line worth a look', shared];
  if (level === 'rolling') return ['No ripples while you work', 'Tide check shows slips when you ask', shared];
  return ['No slip checking and no Sniff', 'Finished clues still fade', shared];
}
