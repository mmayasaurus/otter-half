// Which splashes are played, and from which seed (spec 4.3 and 4.5).
import { rng, seedFrom } from '@/core/gamekit';
import type { Seed } from '@/kits/arcade-kit';
import { SPLASH_IDS, isSplashId } from './splashes';
import type { SplashFamily, SplashId } from './types';

export const FAMILIES: Readonly<Record<SplashFamily, readonly SplashId[]>> = {
  reflex: ['quick-paws', 'heave-ho'],
  mind: ['number-nibbles', 'shell-count'],
  fingers: ['thumb-type', 'tide-order'],
};
export const GAUNTLET_SPLASHES = 3;
export const SERIES_SPLASHES = 5;
export const MAX_SIT_OUT = 2;

/** One splash from each family. The pool is frozen for RULES_VERSION 1. */
export function pickGauntlet(seed: Seed): SplashId[] {
  const r = rng(seed).fork('lineup');
  return r.shuffle([r.pick(FAMILIES.reflex), r.pick(FAMILIES.mind), r.pick(FAMILIES.fingers)]);
}

/** Five splashes, never the same one twice running (for a pool of two or more). */
export function pickSeries(seed: Seed, pool: readonly SplashId[]): SplashId[] {
  const order = rng(seed).fork('lineup').shuffle([...new Set(pool)].sort());
  return Array.from({ length: SERIES_SPLASHES }, (_, i) => order[i % order.length]!);
}

export const seriesSplash = (order: readonly SplashId[], round: number): SplashId => order[round % order.length]!;

const again = (n: number): Array<string | number> => (n > 0 ? ['again', n] : []);
export const gauntletSeed = (seed: Seed, i: number, n = 0): Seed => seedFrom(seed, 'splash', i, ...again(n));
export const botRoundSeed = (seed: Seed, i: number, n = 0): Seed => seedFrom(seed, 'round', i, ...again(n));
export const liveSeed = (seed: Seed, startAt: number, n = 0): Seed => seedFrom(seed, 'splash', startAt, ...again(n));

export interface Prefs { sitOut: readonly SplashId[]; splashes: readonly SplashId[] }

/** Reads whatever another build may have written. */
export function asPrefs(value: { sitOut?: unknown; splashes?: unknown } | null | undefined): Prefs {
  const ids = (list: unknown): SplashId[] => (Array.isArray(list) ? [...new Set(list.filter(isSplashId))] : []);
  return {
    sitOut: ids(value?.sitOut).slice(0, MAX_SIT_OUT),
    splashes: Array.isArray(value?.splashes) ? ids(value.splashes) : [...SPLASH_IDS],
  };
}

/** What both builds have, minus what either sits out; if that leaves fewer than two, nobody sits out. */
export function seriesPool(mine: Prefs, theirs: Prefs): SplashId[] {
  const shared = SPLASH_IDS.filter((id) => mine.splashes.includes(id) && theirs.splashes.includes(id));
  const both = shared.length >= 2 ? shared : [...SPLASH_IDS];
  const left = both.filter((id) => !mine.sitOut.includes(id) && !theirs.sitOut.includes(id));
  return left.length >= 2 ? left : both;
}

export interface LineupEvent { k: 'lineup'; seed: number; sid: string; order: SplashId[] }
/** A lineup from the other phone, checked. Undefined for anything this build cannot play. */
export function readLineup(event: unknown, seed: Seed): LineupEvent | undefined {
  const e = event as Partial<LineupEvent> | null | undefined;
  if (!e || e.k !== 'lineup' || e.seed !== seed || typeof e.sid !== 'string' || e.sid === '') return undefined;
  if (!Array.isArray(e.order) || e.order.length === 0 || !e.order.every(isSplashId)) return undefined;
  return { k: 'lineup', seed, sid: e.sid, order: e.order };
}
