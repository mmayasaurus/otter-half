import { BEST_MIN } from '../config';
import type { ShelfEntry, Tallies } from './types';

export const ZERO: Tallies = { v: 1, rounds: 0, solved: 0, points: 0, run: 0, best: 0, firstTry: 0, hard: 0, months: [] };

export type Counted = Pick<ShelfEntry, 'outcome' | 'points' | 'value' | 'guesses'> & { month: string };

/** One settled glyph on top of the pair's totals (spec 4.8). A miss costs nothing but the run. */
export function applyResult(t: Tallies, r: Counted): { next: Tallies; runAfter: number; newBest: boolean } {
  const solved = r.outcome === 'solved';
  const run = solved ? t.run + 1 : 0;
  const months = t.months.includes(r.month) ? t.months : [...t.months, r.month].sort().reverse();
  return {
    runAfter: run,
    newBest: solved && run > t.best && run >= BEST_MIN,
    next: {
      v: 1, rounds: t.rounds + 1, solved: t.solved + (solved ? 1 : 0), points: t.points + (solved ? r.points : 0),
      run, best: Math.max(t.best, run),
      firstTry: t.firstTry + (solved && r.guesses.length === 1 ? 1 : 0),
      hard: t.hard + (solved && r.value === 3 ? 1 : 0),
      months,
    },
  };
}
