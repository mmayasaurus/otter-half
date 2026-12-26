// Where the buoys lie (spec 4.1). Derived from the session's seed, never stored; `visibleTarget` is the only gate
// through which a screen may learn a position.
import { rng } from '@/core/gamekit';
import { TARGET_GAP, TARGET_MAX, TARGET_MIN, TARGET_TRIES } from '../config';
import type { Marks, Seat } from './types';

export function targetsFor(seed: string, lines: readonly { giver: Seat }[]): number[] {
  const r = rng(seed).fork('targets');
  const out = lines.map(() => 0);
  for (const g of [0, 1] as const) {
    const chosen: number[] = [];
    lines.forEach((line, i) => {
      if (line.giver !== g) return;
      let t = 0;
      for (let n = 0; n < TARGET_TRIES; n++) {
        t = r.int(TARGET_MIN, TARGET_MAX);
        if (chosen.every((c) => Math.abs(t - c) >= TARGET_GAP)) break;
      }
      chosen.push(t); // after the last try the draw stands as it is
      out[i] = t;
    });
  }
  return out;
}

export interface TargetInput {
  seed: string;
  lines: readonly { giver: Seat }[];
  mySeat: Seat;
  revealed: readonly number[];
  /** Live markers that are already locked. */
  open: Marks;
}

/** My own buoys always; a buoy I am looking for only once its marker is locked or both mark sheets are open. */
export function visibleTarget(input: TargetInput, line: number): number | undefined {
  const row = input.lines[line];
  if (!row) return undefined;
  const mayKnow = row.giver === input.mySeat || input.revealed.includes(1) || typeof input.open[line] === 'number';
  return mayKnow ? targetsFor(input.seed, input.lines)[line] : undefined;
}

/** Every position, for scoring: undefined until both mark sheets are open. */
export function allTargets(input: Pick<TargetInput, 'seed' | 'lines' | 'revealed'>): number[] | undefined {
  return input.revealed.includes(1) ? targetsFor(input.seed, input.lines) : undefined;
}
