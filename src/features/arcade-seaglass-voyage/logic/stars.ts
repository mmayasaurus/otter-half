// Stars and the per-member progress document.
import type { LevelDef } from '@/kits/arcade-seaglass-kit';
import type { ClearRun, MemberId, ProgressDoc } from './types';

/** 0 when not cleared. A cleared level is never below one star. */
export function starsFor(level: Pick<LevelDef, 'stars'>, score: number, won: boolean): 0 | 1 | 2 | 3 {
  if (!won) return 0;
  const [, two, three] = [...level.stars].sort((a, b) => a - b);
  return (1 + (score >= two ? 1 : 0) + (score >= three ? 1 : 0)) as 1 | 2 | 3;
}

/** The two thresholds that matter (ascending), plus the scale the star meter fills against. */
export function starMarks(level: Pick<LevelDef, 'stars'>): { two: number; three: number; full: number } {
  const [, two, three] = [...level.stars].sort((a, b) => a - b);
  return { two, three, full: Math.max(1, Math.round(three * 1.1)) };
}

/**
 * Stars and best score each keep their maximum, independently. Returns `prev` itself (same object) when the
 * run improved nothing, so the caller can skip the write.
 */
export function mergeProgress(prev: ProgressDoc | undefined, level: number, member: MemberId, run: ClearRun): ProgressDoc {
  if (!prev) {
    return { level, member, stars: run.stars, best: run.score, comfort: run.comfort, helped: run.helped,
      firstAt: run.at, bestAt: run.at, rv: run.rv };
  }
  const starsUp = run.stars > prev.stars;
  const bestUp = run.score > prev.best;
  if (!starsUp && !bestUp) return prev;
  const describes = starsUp || (run.stars === prev.stars && bestUp);
  return {
    ...prev,
    stars: starsUp ? run.stars : prev.stars,
    best: bestUp ? run.score : prev.best,
    comfort: describes ? run.comfort : prev.comfort,
    helped: describes ? run.helped : prev.helped,
    bestAt: run.at,
    rv: run.rv,
  };
}
