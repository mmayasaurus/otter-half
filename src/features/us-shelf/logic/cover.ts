// What a drawn cover looks like, worked out from its title and kind alone, so both phones draw the same one (spec 6.2).
import { rng } from '@/core/gamekit';
import type { Kind } from '../types';
import { nameKey } from './items';

export const PATTERNS = ['waves', 'kelp', 'moons', 'stripes', 'pebbles', 'scales', 'sunrise', 'beam'] as const;
export type Pattern = (typeof PATTERNS)[number];
export const COLOURS = ['primary', 'accent', 'shell', 'pearl', 'good', 'cove', 'play', 'adventure'] as const;
export type Colour = (typeof COLOURS)[number];

export interface CoverPlan { pattern: Pattern; colour: Colour; /** strong ground with a soft pattern, or the reverse */ bold: boolean; shift: number; initials: string }

const SKIP = new Set(['the', 'a', 'an']);
/** The first letters of the first two words that say something. */
export function initialsOf(title: string): string {
  const words = title.split(/\s+/).map((w) => w.replace(/^[^\p{L}\p{N}]+/u, '')).filter(Boolean);
  const telling = words.filter((w) => !SKIP.has(w.toLowerCase()));
  return (telling.length ? telling : words).slice(0, 2).map((w) => (Array.from(w)[0] ?? '').toUpperCase()).join('');
}

export function coverPlan(title: string, kind: Kind): CoverPlan {
  const r = rng(nameKey(title) + kind);
  return { pattern: r.pick(PATTERNS), colour: r.pick(COLOURS), bold: r.chance(0.55), shift: r.int(0, 24), initials: initialsOf(title) };
}
