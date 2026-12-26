// Every line with more than one version, tag labels and date words (spec 6.5). No line here says that somebody
// passed on something, tucked it away or still owes anything.
import { rng } from '@/core/gamekit';
import type { Category, Cost, DrawPhase, Energy, Idea, JarFilters, Length, LocalDay, Place } from './types';
import type { DeckFilter } from './logic/deal';

export type Words = Record<string, string | number>;
export const fill = (line: string, words: Words): string => line.replace(/\{(\w+)\}/g, (_, k: string) => String(words[k] ?? ''));
/** The same line every time for the same thing. */
export const pickLine = (lines: readonly string[], seed: string, words: Words = {}): string => fill(rng(`${seed}:line`).pick(lines), words);

export const CATEGORY: Record<Category, { label: string; glyph: string }> = {
  cozy: { label: 'Cozy In', glyph: '🛋️' },
  food: { label: 'Table for Two', glyph: '🍽️' },
  make: { label: 'Makers', glyph: '🎨' },
  play: { label: 'Game On', glyph: '🎲' },
  outdoors: { label: 'Open Air', glyph: '🌿' },
  culture: { label: 'Curious', glyph: '🎭' },
  explore: { label: 'Wander', glyph: '🧭' },
  move: { label: 'In Motion', glyph: '🚲' },
  talk: { label: 'Heart to Heart', glyph: '💬' },
  care: { label: 'Slow Tide', glyph: '🫖' },
  ours: { label: 'Made Up', glyph: '✏️' },
};
export const PLACE: Record<Place, string> = { home: 'At home', out: 'Out' };
export const COST: Record<Cost, string> = { free: 'Free', low: 'A little', splurge: 'Splurge' };
export const LENGTH: Record<Length, string> = { short: '30 min', evening: 'An evening', day: 'A day' };
export const ENERGY: Record<Energy, string> = { low: 'Low-key', medium: 'Lively', high: 'Full tilt' };
export const FILTER_LABEL: Record<DeckFilter, string> = {
  home: 'At home', out: 'Out', free: 'Free', short: '30 min', low: 'Low-key', apart: 'Works from afar', access: 'Open to all',
};

/** "At home · Free · An evening" */
export const tagLine = (c: Idea): string => [PLACE[c.place], COST[c.cost], LENGTH[c.len]].join(' · ');

export const MATCH = [
  'You both said yes: {title}',
  'Great minds. {title} is in the pile.',
  'A match washed up: {title}',
  'Two yeses, one plan: {title}',
  'Same wave, same idea: {title}',
] as const;
export const HANDFUL_END = ["That's a handful.", 'Twelve down. Nicely flicked.', 'A fine catch for one sitting.', 'Paws off the deck for a moment.'] as const;
export const SEALED = [
  'Saved for when {name} surfaces.',
  "Your order's in the clam.",
  'Shut tight. Nobody peeks, not even the otters.',
  'Tucked in. {name} can order theirs whenever they like.',
] as const;
export const NO_OVERLAP = [
  "Your lists didn't cross tonight. No harm done.",
  'Two fine lists, zero overlap. Shake again?',
  'The otters looked twice. Nothing in common this time.',
] as const;
export const STAMP_LINES = [
  "The bit you'll remember…", 'Best moment?', 'What surprised you?', 'One word would do.',
  'What did it smell like?', 'Funniest second of it?', 'What would you do again?', 'Say it like a postcard.',
] as const;
export const DID_IT = ["Did '{title}' happen?", "How did '{title}' go?", "So, was '{title}' the plan that stuck?"] as const;
export const LET_GO = ['Back in the pile for another day.', 'No matter. It keeps.'] as const;
export const PAW = [
  "{name} stamped '{title}'. Add your paw print?",
  "'{title}' is in the passport. Room for your paw.",
  "{name} inked '{title}'. Were you there too?",
] as const;
export const FLOATED = ["Floated. They'll see these first.", 'Off they drift, to the top of their deck.'] as const;

export const OFFLINE = 'Out of range. Everything here still works and will sync.';

/** One line under the winner. `me` decides whether a solo pick reads "You" or a name. */
export function resultLine(phase: Extract<DrawPhase, { phase: 'picked' }>, me: string, partnerName: string): string {
  if (phase.via === 'only-one') return 'It was the only slip in the jar.';
  if (phase.via === 'solo') return `${phase.soloBy === me ? 'You' : partnerName} went ahead with this one.`;
  if (phase.via === 'tide') return 'A dead heat, so the tide chose.';
  return phase.bothFirst ? 'You both put this first.' : 'The best overlap of your two lists.';
}

const LOOSENED: Partial<Record<keyof JarFilters, string>> = { energy: 'energy', cost: 'cost', len: 'length', place: 'place' };
export const loosenedLine = (relaxed: readonly (keyof JarFilters)[], count: number): string | null =>
  (relaxed.length === 0 ? null : `Loosened to find ${count === 3 ? 'three' : count === 2 ? 'two' : 'one'}: ${relaxed.map((k) => LOOSENED[k] ?? k).join(', ')}`);

const dayOf = (d: LocalDay): Date => new Date(`${d}T00:00:00Z`);
const SHORT = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short', timeZone: 'UTC' });
const LONG = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'UTC' });
const YEAR = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
/** "Sat 12 Jun" */
export const shortDay = (d: LocalDay): string => SHORT.format(dayOf(d)).replace(',', '');
/** "Saturday 12 June", or with the year when it is not this one. */
export const longDay = (d: LocalDay, today: LocalDay): string =>
  (d.slice(0, 4) === today.slice(0, 4) ? LONG.format(dayOf(d)).replace(',', '') : YEAR.format(dayOf(d)));
export const weekdayName = (d: LocalDay): string => new Intl.DateTimeFormat('en-GB', { weekday: 'long', timeZone: 'UTC' }).format(dayOf(d));

export const plural = (n: number, one: string, many = `${one}s`): string => `${n} ${n === 1 ? one : many}`;
