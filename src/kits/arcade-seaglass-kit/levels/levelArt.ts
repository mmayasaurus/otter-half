// The inverse of parseLevelArt, for logs, the sandbox and failure messages.
import { barnacleOf, isAnchor, isHole } from '../board';
import { SG_COLS, SG_ROWS } from '../constants';
import { layoutOf } from '../engine';
import type { LevelDef } from '../types';

export function levelArt(level: LevelDef): string[] {
  const { b, tangled } = layoutOf(level);
  return Array.from({ length: SG_ROWS }, (_, row) => Array.from({ length: SG_COLS }, (_c, col) => {
    const i = row * SG_COLS + col;
    const c = b[i];
    if (isHole(c)) return '#';
    if (barnacleOf(c)) return c >> 6 ? 'x' : String(barnacleOf(c));
    if (isAnchor(c)) return 'A';
    if (tangled[i]) return 'k';
    return '.sS'[c >> 6];
  }).join(''));
}
