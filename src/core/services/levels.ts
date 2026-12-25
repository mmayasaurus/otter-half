// The Bond level curve. One shared couple level, driven by the wallet's xp.
//
//   XP needed to go from level n to level n + 1  =  50 + 25·n + n²
//
// Level 1 starts at 0 XP. The first steps are short (76, 104, 134 …) so a new couple levels up several times in
// their first days; each later level asks a little more than the one before and the curve never caps.

/** XP needed to go from `level` to `level + 1`. */
export function xpForNext(level: number): number {
  const n = Math.max(1, Math.floor(level));
  return 50 + 25 * n + n * n;
}

/** Total XP at which `level` is reached (level 1 → 0). */
export function xpForLevel(level: number): number {
  const k = Math.max(1, Math.floor(level)) - 1; // number of completed steps
  // Σ(n=1..k) 50 + 25n + n²
  return 50 * k + (25 * k * (k + 1)) / 2 + (k * (k + 1) * (2 * k + 1)) / 6;
}

/** The Bond level for a total XP amount. Never below 1; no upper limit. */
export function levelFor(xp: number): number {
  const total = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  let lo = 1;
  let hi = 2;
  while (xpForLevel(hi) <= total) {
    lo = hi;
    hi *= 2;
  }
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (xpForLevel(mid) <= total) lo = mid;
    else hi = mid;
  }
  return lo;
}

export interface LevelInfo {
  level: number;
  /** XP earned inside the current level. */
  xpIntoLevel: number;
  /** XP the current level takes in total. */
  xpForNext: number;
  /** 0 … 1 through the current level. */
  progress: number;
}

export function levelInfo(xp: number): LevelInfo {
  const total = Number.isFinite(xp) ? Math.max(0, xp) : 0;
  const level = levelFor(total);
  const into = total - xpForLevel(level);
  const need = xpForNext(level);
  return { level, xpIntoLevel: into, xpForNext: need, progress: Math.min(1, into / need) };
}
