// The Bond curve (spec 4.6). The maths belongs to the platform's rewards service (level n to n + 1 takes
// 50 + 25n + n² XP); this file only gives it the kit's names and adds the band.
import { levelFor, xpForLevel, xpForNext } from '@/core/services';
import { BANDS } from './config';

export { xpForNext };
/** XP needed to reach `level` from 0 (level 1 → 0). */
export const cumulativeXp = xpForLevel;
/** The largest level whose cumulativeXp is within `xp`. Never below 1; no cap. */
export const levelForXp = levelFor;

/** The band name for a level ("Paw in Paw"). */
export function bandFor(level: number): string {
  let name = BANDS[0].name;
  for (const band of BANDS) if (level >= band.from) name = band.name;
  return name;
}

export interface BondInfo {
  level: number;
  xp: number;
  intoLevel: number;
  forNext: number;
  band: string;
  introduced: boolean;
}

export function bondInfo(xp: number): BondInfo {
  const total = Number.isFinite(xp) ? Math.max(0, Math.floor(xp)) : 0;
  const level = levelForXp(total);
  return {
    level,
    xp: total,
    intoLevel: total - cumulativeXp(level),
    forNext: xpForNext(level),
    band: bandFor(level),
    introduced: level >= 2,
  };
}
