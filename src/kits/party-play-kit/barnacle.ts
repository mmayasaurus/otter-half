// Barnacle: the dry little host, and the stand-in opponent for solo rounds. Everything is a pure function of its
// seed, so both phones hear the same line and see the same guess (spec 4.16).
import { LINES } from './lines';
import { PartyError } from './types';
import type { LineKind, Seeded } from './types';

/** 32-bit FNV-1a over UTF-16 code units. */
function fnv1a(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** The kit's own generator: FNV-1a seeds mulberry32. */
export function seeded(seed: string): Seeded {
  let a = fnv1a(seed);
  const next = (): number => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, int: (min, max) => min + Math.floor(next() * (max - min + 1)) };
}

function pick<T>(seed: string, options: readonly T[], weights?: readonly number[]): T {
  if (options.length === 0) throw new PartyError('invalid', 'nothing to pick from');
  const r = seeded(seed);
  if (!weights) return options[r.int(0, options.length - 1)] as T;
  const sum = weights.reduce((t, w) => t + w, 0);
  if (weights.length !== options.length || weights.some((w) => !(w >= 0)) || !(sum > 0) || !Number.isFinite(sum)) {
    throw new PartyError('invalid', 'weights');
  }
  let at = r.next() * sum;
  let last = 0;
  for (let i = 0; i < options.length; i++) {
    const w = weights[i]!;
    if (w === 0) continue;
    if (at < w) return options[i] as T;
    at -= w;
    last = i;
  }
  return options[last] as T; // only reached through floating-point dust
}

function decimalsOf(n: number): number {
  if (Number.isInteger(n)) return 0;
  for (let d = 1; d < 3; d++) if (Number(n.toFixed(d)) === n) return d;
  return 3;
}

function guessNumber(seed: string, truth: number, spread = 0.25): number {
  const r = seeded(seed);
  const u = r.next() + r.next() - 1;
  const decimals = decimalsOf(truth);
  const yearLike = Number.isInteger(truth) && truth >= 1000 && truth <= 2100;
  const round = (n: number): number => Number(n.toFixed(decimals));
  let guess = yearLike ? truth + Math.round(u * spread * 100) : round(truth * (1 + u * spread));
  if (truth >= 0) guess = Math.max(0, guess);
  if (guess === round(truth) && r.next() >= 0.15) {
    const unit = 10 ** -decimals;
    const down = u < 0 && (truth < 0 || round(truth) - unit >= 0);
    guess = round(truth) + (down ? -unit : unit);
  }
  return round(guess) + 0; // + 0 turns -0 into 0
}

/** A seed that ends in a step number, as in `${session.seed}:${step}`. */
const STEP_SEED = /^(.*[:.])(\d{1,9})$/s;

/**
 * A host line. With a step number at the end of the seed the lines are shuffled once per round and dealt in order, so a
 * round hears nothing twice; with any other seed it is a plain seeded pick.
 */
function line(kind: LineKind, seed: string): string {
  const step = STEP_SEED.exec(seed);
  if (!step) return pick(`${seed}:${kind}`, LINES[kind]);
  const order = [...LINES[kind]];
  const r = seeded(`${step[1]}${kind}`);
  for (let i = order.length - 1; i > 0; i--) {
    const j = r.int(0, i);
    [order[i], order[j]] = [order[j]!, order[i]!];
  }
  return order[Number(step[2]) % order.length]!;
}

const ACCURACY = [0.85, 0.6, 0.35] as const;

export const barnacle: {
  name: 'Barnacle';
  pick<T>(seed: string, options: readonly T[], weights?: readonly number[]): T;
  guessNumber(seed: string, truth: number, spread?: number): number;
  /** seeded trivia accuracy: 85 / 60 / 35% */
  knows(seed: string, difficulty: 1 | 2 | 3): boolean;
  line(kind: LineKind, seed: string): string;
} = {
  name: 'Barnacle',
  pick,
  guessNumber,
  knows: (seed, difficulty) => seeded(seed).next() < ACCURACY[difficulty - 1],
  line,
};
