// Urchin Hunt — constants shared by every mode. Pure data, no imports.
// Vocabulary: pool (a board), dip (reveal a cell), kelp (a marker), ouch (dipping on an urchin).

/** Bump whenever a change alters what a seed produces or how a score is earned. */
export const RULES_VERSION = 1;

export interface BoardSpec {
  cols: number;
  rows: number;
  urchins: number;
}

export type PoolSize = 's' | 'm' | 'l';
export type SpecId = PoolSize | 'q' | 'hunt';

export const SPECS = {
  s: { cols: 8, rows: 10, urchins: 11 }, // Puddle
  m: { cols: 10, rows: 12, urchins: 19 }, // Lagoon
  l: { cols: 12, rows: 14, urchins: 30 }, // Deep Pool
  q: { cols: 10, rows: 10, urchins: 15 }, // Quick Dip
  hunt: { cols: 10, rows: 12, urchins: 29 }, // The Hunt
} as const satisfies Record<SpecId, BoardSpec>;

export const POOL_SIZES: readonly PoolSize[] = ['s', 'm', 'l'];
export const SIZE_NAMES: Record<PoolSize, string> = { s: 'Puddle', m: 'Lagoon', l: 'Deep Pool' };

/** The pool washes out on the third ouch. */
export const OUCH_LIMIT = 3;
/** A majority of 29, so a hunt can never be drawn. */
export const HUNT_TARGET = 15;
/** Preferred size of each free opening in The Hunt. */
export const PATCH_TARGET = 12;
/** A think (or a day apart) costs at most this much tide time. */
export const TIDE_GAP_CAP_MS = 20_000;
/** Generation gives up looking for a no-guess layout here (unreachable in practice). */
export const MAX_GEN = 799;
/** Hunt layouts only need one decent opening; this is where that search stops. */
export const MAX_HUNT_GEN = 50;

export function isPoolSize(v: unknown): v is PoolSize {
  return v === 's' || v === 'm' || v === 'l';
}

export function cellCount(spec: BoardSpec): number {
  return spec.cols * spec.rows;
}
