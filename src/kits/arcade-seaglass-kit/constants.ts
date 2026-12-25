import type { GridSize, SeaTokenId } from './deps';

export const SG_COLS = 7;
export const SG_ROWS = 8;
export const SG_SIZE: GridSize = Object.freeze({ cols: SG_COLS, rows: SG_ROWS });
export const SG_CELLS = 56;
/** Bump when a seed + moves would produce a different result. */
export const SG_RULES_VERSION = 1;
/** Bump when VOYAGE_LEVELS is regenerated. */
export const SG_LEVELS_VERSION = 1;
/** Glass value of anchors and moonstones. */
export const NO_GLASS = -1;

/** Glass index -> sea token. A level with `glasses: 4` uses indices 0 to 3. Order is fixed forever. */
export const SG_GLASS: readonly SeaTokenId[] = Object.freeze(['teal', 'amber', 'coral', 'violet', 'moss', 'pearl'] as const);

export const SG_POINTS = Object.freeze({
  tile: 10,
  chainCap: 6,
  wave: 30, whirlpool: 50, moonstone: 100,
  combo: 100,
  sandLayer: 20, barnacleHit: 20, barnacleGone: 30, untangle: 20, anchor: 150,
  leftoverMove: 50,
} as const);

/** The bot skill used by the level build script. */
export const CALIBRATION_SKILL = 0.75;
/** From this pass of a single move onward, refills avoid colours that would line up on entry. */
export const SAFETY_PASS = 30;
