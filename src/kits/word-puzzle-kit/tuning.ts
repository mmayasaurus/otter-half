// Every number a designer might want to turn. Changing any of them changes what the generators return, so it
// needs a GEN_VERSION bump (spec 4.1). The measurements behind the values are in README.md, "Calibration".
import { RING_PACK_LIMITS } from './data/ringPack';

/** How many expected words a pool should hold: [fewest, most]. */
export const GRID_BANDS: Readonly<Record<4 | 5, readonly [number, number]>> = { 4: [35, 90], 5: [80, 180] };
export const GRID_TRIES = 200;
export const GRID_FALLBACK_TRIES = 200;

export const RACK_BANDS: Readonly<Record<6 | 7, readonly [number, number]>> = { 6: [10, 30], 7: [15, 40] };
export const RACK_TRIES = 300;

export const RING_RULES: Readonly<{
  /** Required answers in a pack ring or a runtime ring. Settled by the pack's build script. */
  required: readonly [number, number];
  /** Bonus answers must stay below this. */
  bonusMax: number;
  /** Required answers allowed in a ring made from a partner's word: a long ring is kinder than refusing their word. */
  customRequired: readonly [number, number];
  /** The count a custom ring aims for. */
  customTarget: number;
}> = { ...RING_PACK_LIMITS, customRequired: [12, 140], customTarget: 30 };
/** The smallest pack we are willing to ship, in rings and in letter sets: a year without a repeat. */
export const RING_PACK_MIN = 366;
export const RING_TRIES = 300;
/** Required floor for the second, softer round of tries in `generateRing`. */
export const RING_SOFT_FLOOR = 12;

export const LADDER_STARTS = 60;
export const LADDER_STARTS_PER_DISTANCE = 20;
/** Fewest one-letter neighbours a start or target needs, so nobody is boxed in on the first step. */
export const LADDER_MIN_DEGREE: Readonly<Record<4 | 5, number>> = { 4: 3, 5: 2 };

export const SEARCH_ATTEMPTS = 20;
export const SEARCH_PASSES = 30;
export const SEARCH_MAX_WORDS = 12;
