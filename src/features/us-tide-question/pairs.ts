// Tide Question — reading both sides of a day from the sealed pairs, across attempts (an answer that was taken
// back and written again lives in a later attempt, see attemptPairId). Pure.
import type { PairState } from '@/kits/us-seal-kit';
import { MAX_REDO, attemptPairId } from './model';
import type { LocalDay, TideAnswer } from './model';

export interface Side {
  /** an answer is in, whether or not I may read it yet */
  live: boolean;
  /** the answer, when this phone may read it */
  body?: TideAnswer;
  teaser?: string;
  /** there was an answer and it was taken back */
  removed: boolean;
  /** which attempt holds the live answer */
  gen: number | null;
}
export interface Sides {
  mine: Side;
  theirs: Side;
  /** the attempt a new answer of mine goes into */
  nextGen: number;
}

export type PairMap = ReadonlyMap<string, PairState<TideAnswer>>;

const EMPTY: Side = { live: false, removed: false, gen: null };

export function sidesOf(pairs: PairMap, dayId: LocalDay, promptId: string): Sides {
  let mine: Side = EMPTY;
  let theirs: Side = EMPTY;
  let nextGen = 0;
  for (let gen = 0; gen <= MAX_REDO; gen++) {
    const state = pairs.get(attemptPairId(dayId, promptId, gen));
    if (!state && gen > 0) break;
    const m = state?.mine;
    if (m) {
      nextGen = Math.min(gen + 1, MAX_REDO);
      if (!m.removed) mine = { live: true, removed: false, gen, ...(m.body ? { body: m.body } : {}), ...(m.teaser ? { teaser: m.teaser } : {}) };
      else if (!mine.live) mine = { live: false, removed: true, gen: null };
    }
    const t = state?.theirs;
    if (t) {
      if (!t.removed) theirs = { live: true, removed: false, gen, ...(t.body ? { body: t.body } : {}), ...(t.teaser ? { teaser: t.teaser } : {}) };
      else if (!theirs.live) theirs = { live: false, removed: true, gen: null };
    }
  }
  return { mine, theirs, nextGen: mine.gen ?? nextGen };
}
