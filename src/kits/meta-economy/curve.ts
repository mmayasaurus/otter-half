// The Bond curve (spec 4.6). Pure. The same formula as the platform's level helper, so the ring here and the
// level the wallet service reports can never disagree.
import { BANDS } from './config';

/** XP to go from level n to n + 1: 50 + 25n + n². */
export function xpForNext(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return 50 + 25 * n + n * n;
}

/** XP needed to reach `level` from 0 (level 1 → 0). */
export function cumulativeXp(level: number): number {
  const L = Math.max(1, Math.floor(level));
  const k = L - 1;
  return 50 * k + (25 * L * k) / 2 + (k * L * (2 * L - 1)) / 6;
}

/** The largest level L with cumulativeXp(L) <= xp. Never below 1; no cap. */
export function levelForXp(xp: number): number {
  const total = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let lo = 1;
  let hi = 2;
  while (cumulativeXp(hi) <= total) {
    lo = hi;
    hi *= 2;
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (cumulativeXp(mid) <= total) lo = mid;
    else hi = mid;
  }
  return lo;
}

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
