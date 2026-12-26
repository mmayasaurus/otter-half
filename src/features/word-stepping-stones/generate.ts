// Making a crossing (spec 4.2). Pure given the dictionary: the same seed and word list give the same stream.
import { rng } from '@/core/gamekit';
import { sharesStem } from '@/kits/word-kit';
import type { Dictionary, Word } from '@/kits/word-kit';
import { GEN_VERSION, checkLadder, generateLadder } from '@/kits/word-puzzle-kit';
import { FALLBACKS } from './data/fallbacks';
import { AUTHOR_PAR, GEN_ATTEMPTS } from './rules';
import type { Crossing, DistTier, Len, PlayTier } from './rules';

/** The two calls into the puzzle kit; tests pass their own. */
export interface Ladders {
  generate(dict: Dictionary, next: () => number, opts: { length: Len; distance: number }): { start: Word; target: Word; par: number; commonPath: readonly Word[] };
  check(dict: Dictionary, start: Word, target: Word): { solvable: boolean; par: number | null };
}
const KIT: Ladders = {
  generate: (dict, next, opts) => generateLadder(dict, next, opts as Parameters<typeof generateLadder>[2]),
  check: checkLadder,
};

export interface MakeOpts { len: Len; tier: PlayTier; /** Bank words of recent crossings. */ avoid?: ReadonlySet<Word> }

function wanted(tier: PlayTier, next: () => number): number {
  if (tier === 'short') return 3;
  return (tier === 'middle' ? 4 : 6) + Math.floor(next() * 2);
}

/** The everyday route without its start, ending with the target. */
export function tidyRoute(start: Word, target: Word, path: readonly Word[]): Word[] {
  const route = path[0] === start ? path.slice(1) : [...path];
  if (route[route.length - 1] !== target) route.push(target);
  return route;
}

export function makeCrossing(dict: Dictionary, seed: number | string, { len, tier, avoid }: MakeOpts, kit: Ladders = KIT): Crossing {
  const r = rng(seed);
  const next = () => r.next();
  const build = (start: Word, target: Word, par: number, route: Word[]): Crossing =>
    ({ v: 1, len, tier, start, target, par, route, dictVersion: dict.version, genVersion: GEN_VERSION });

  for (let d = wanted(tier, next); d >= 3; d--) {
    for (let i = 0; i < GEN_ATTEMPTS; i++) {
      let made: ReturnType<Ladders['generate']>;
      try {
        made = kit.generate(dict, next, { length: len, distance: d });
      } catch {
        continue; // the kit throws when a draw leads nowhere: that is simply another try gone
      }
      const { start, target, par, commonPath } = made;
      const route = tidyRoute(start, target, commonPath);
      if (par < Math.max(2, d - 1) || route.length !== d || sharesStem(start, target) || avoid?.has(start) || avoid?.has(target)) continue;
      return build(start, target, par, route);
    }
  }
  const spare = FALLBACKS[len][Math.floor(next() * FALLBACKS[len].length)];
  const checked = kit.check(dict, spare.start, spare.target);
  return build(spare.start, spare.target, checked.par ?? spare.route.length, spare.route);
}

/** A crossing between two given banks, or null when there is no way across. */
export function crossingFromPair(dict: Dictionary, start: Word, target: Word, tier: DistTier = 'custom', route: Word[] = []): Crossing | null {
  if (start.length !== target.length || (start.length !== 4 && start.length !== 5)) return null;
  const checked = checkLadder(dict, start, target);
  if (!checked.solvable) return null;
  return { v: 1, len: start.length, tier, start, target, par: checked.par, route, dictVersion: dict.version, genVersion: GEN_VERSION };
}

// ---- writing one for each other (spec 3.9 and 4.12) ----------------------------------------------------------------------

export type PairCheck =
  | { kind: 'incomplete' | 'same' | 'no-way' | 'one-hop' }
  | { kind: 'unknown'; word: Word }
  | { kind: 'ok' | 'long' | 'too-far'; par: number };

export function checkPair(dict: Dictionary, start: string, target: string, len: Len): PairCheck {
  if (start.length !== len || target.length !== len) return { kind: 'incomplete' };
  for (const word of [start, target]) if (!dict.has(word)) return { kind: 'unknown', word };
  if (start === target) return { kind: 'same' };
  const checked = checkLadder(dict, start, target);
  if (!checked.solvable) return { kind: 'no-way' };
  const { par } = checked;
  if (par < AUTHOR_PAR.min) return { kind: 'one-hop' };
  return { kind: par > AUTHOR_PAR.max ? 'too-far' : par > 7 ? 'long' : 'ok', par };
}

export const canSend = (check: PairCheck): check is { kind: 'ok' | 'long'; par: number } => check.kind === 'ok' || check.kind === 'long';
