// Clear the Pool arithmetic (spec 4.8).
import { DIVE_MS, STAR_SHARES } from '../config';
import { byLength } from './score';
import type { FoundDoc, MemberId, PoolFinal, Stars } from './types';

export const coopScore = (found: readonly Pick<FoundDoc, 'pts'>[]): number => found.reduce((sum, f) => sum + f.pts, 0);

export function starThresholds(max: number): [number, number, number] {
  // Integer arithmetic: 0.6 × 120 must be 72, not 72.00000000000001.
  const at = (share: number): number => Math.ceil((Math.round(share * 100) * max) / 100);
  return [at(STAR_SHARES[0]), at(STAR_SHARES[1]), at(STAR_SHARES[2])];
}

export function starsFor(score: number, max: number): Stars {
  if (max <= 0) return 0;
  return starThresholds(max).filter((mark) => score >= mark).length as Stars;
}

export const percent = (score: number, max: number): number => (max > 0 ? Math.floor((100 * score) / max) : 0);

export const starText = (stars: number): string => '★'.repeat(stars) + '☆'.repeat(3 - stars);

/** Unfound common words counted by length, short to long. */
export function remainingByLength(common: readonly string[], found: ReadonlySet<string>): [length: number, count: number][] {
  const counts = new Map<number, number>();
  for (const w of common) if (!found.has(w)) counts.set(w.length, (counts.get(w.length) ?? 0) + 1);
  return [...counts].sort((a, b) => a[0] - b[0]);
}

export const isCleared = (common: readonly string[], found: ReadonlySet<string>): boolean => common.length > 0 && common.every((w) => found.has(w));

/** The larger of what this phone and the server remember; never more than the whole budget. */
export const spentOf = (...known: readonly (number | undefined)[]): number =>
  Math.min(DIVE_MS, Math.max(0, ...known.map((n) => (n !== undefined && Number.isFinite(n) ? n : 0))));
export const diveLeft = (spentMs: number): number => Math.max(0, DIVE_MS - spentMs);

export function poolFinal(found: readonly FoundDoc[], max: number, cleared: boolean): PoolFinal {
  const members = [...new Set(found.map((f) => f.by))].sort().slice(0, 2);
  const by: Record<MemberId, { count: number; pts: number }> = {};
  for (const id of members) {
    const mine = found.filter((f) => f.by === id);
    by[id] = { count: mine.length, pts: coopScore(mine) };
  }
  const list = [...found].sort((a, b) => byLength(a.w, b.w));
  const score = coopScore(found);
  return {
    score, pct: percent(score, max), stars: starsFor(score, max), cleared, by, members,
    words: list.map((f) => [f.w, f.by === members[1] ? 1 : 0]),
    longest: list[0]?.w ?? '',
  };
}
