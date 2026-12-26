// The random streams of one decision, and small helpers for policy authors.
// The deep path is deliberate: `rng.ts` is a pure module, while the gamekit index also exports canvas
// components and the SDK-backed daily seed, which must not load inside a game's worker.
import { rng, seedFrom } from '@/core/gamekit/rng';
import type { BotLevel, Seat } from './types';

export type Purpose = 'move' | 'hint';
export type RandFn = () => number;

export interface Streams {
  blind: RandFn;
  search: RandFn;
  choose: RandFn;
  delay: RandFn;
}

/**
 * The one number all of a decision's randomness grows from. The page works it out and gives the worker only this,
 * so the match seed inside `seed` stays where it is.
 */
export function decisionKey(seed: string, level: BotLevel, seat: Seat, purpose: Purpose): number {
  return seedFrom('tide', seed, level, seat, purpose);
}

/** Forks depend only on the key and the label, so the amount of searching never shifts the other draws. */
export function streamsFor(key: number): Streams {
  const base = rng(key);
  const stream = (label: string): RandFn => {
    const r = base.fork(label);
    return () => r.next();
  };
  return { blind: stream('blind'), search: stream('search'), choose: stream('choose'), delay: stream('delay') };
}

export function hintSeed(maskedView: unknown): string {
  return `hint:${seedFrom(JSON.stringify(maskedView))}`;
}

/** Mean 0, standard deviation 1, bounded at ±3.47. Built from uniforms, so identical on every JS engine. */
export function bell(rand: RandFn): number {
  const sum = rand() + rand() + rand() + rand();
  return (sum - 2) * 1.7320508;
}

/** One element of a non-empty list. Always consumes one number. */
export function pickOne<T>(rand: RandFn, items: readonly T[]): T {
  if (items.length === 0) throw new RangeError('pickOne needs at least one item');
  return items[Math.min(items.length - 1, Math.floor(rand() * items.length))]!;
}

/** True with probability `p`. Always consumes one number. */
export function chance(rand: RandFn, p: number): boolean {
  return rand() < p;
}

/** A shuffled copy. */
export function shuffleWith<T>(rand: RandFn, items: readonly T[]): T[] {
  const out = items.slice();
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.min(i, Math.floor(rand() * (i + 1)));
    const held = out[i]!;
    out[i] = out[j]!;
    out[j] = held;
  }
  return out;
}

/** The item with the highest score; the first of them when several tie. */
export function argMax<T>(items: readonly T[], score: (item: T) => number): T {
  if (items.length === 0) throw new RangeError('argMax needs at least one item');
  let best = items[0]!;
  let bestScore = score(best);
  for (let i = 1; i < items.length; i++) {
    const s = score(items[i]!);
    if (s > bestScore) {
      best = items[i]!;
      bestScore = s;
    }
  }
  return best;
}
