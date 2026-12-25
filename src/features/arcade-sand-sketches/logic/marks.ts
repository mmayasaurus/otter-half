// What the board tells a player: fading clue numbers, slips and Sniff (spec 4.4 and 4.5).
import { clueOf, lineOf, runsOf, sameRuns, type Axis, type Clues } from './clues';
import { solveLine } from './solver';

export interface ClueMarks { done: boolean[]; lineDone: boolean; lineOff: boolean }

/** Uses only the player's grid and the visible clue, never the picture, so it gives nothing away. */
export function clueMarks(clue: readonly number[], line: ArrayLike<number>): ClueMarks {
  if (sameRuns(runsOf(line), clue)) return { done: clue.map(() => true), lineDone: true, lineOff: false };
  const n = line.length;
  const done = clue.map(() => false);
  let sand = false;
  for (let k = 0; k < n; k++) if (line[k] === 0) sand = true;

  // Walk in from one end; every run that is closed by a pebble or the edge must match the next number from there.
  const walk = (at: (k: number) => number, clueAt: (j: number) => number): void => {
    let j = 0;
    let run = 0;
    for (let k = 0; k <= n; k++) {
      const v = k < n ? line[at(k)] : 2;
      if (v === 0) return;
      if (v === 1) run++;
      else if (run) {
        const c = clueAt(j++);
        if (c < 0 || c >= clue.length || clue[c] !== run) return;
        done[c] = true;
        run = 0;
      }
    }
  };
  walk((k) => k, (j) => j);
  walk((k) => n - 1 - k, (j) => clue.length - 1 - j);
  return { done, lineDone: false, lineOff: !sand };
}

/** Grains in the wrong state: traced where the picture is empty, or pebbled where it is traced. */
export function slipsOf(cells: ArrayLike<number>, mask: ArrayLike<number>): number[] {
  const slips: number[] = [];
  for (let i = 0; i < cells.length; i++) if ((cells[i] === 1 && !mask[i]) || (cells[i] === 2 && mask[i])) slips.push(i);
  return slips;
}

export interface Scent { axis: Axis; index: number; count: number }

/**
 * The visible line that would settle the most grains right now (rows before columns, then the lower index), or null
 * when no visible line has anything certain. The caller deals with slips first.
 */
export function sniff(cells: ArrayLike<number>, clues: Clues, axes: readonly Axis[] = ['row', 'col']): Scent | null {
  const size = clues.rows.length;
  let best: Scent | null = null;
  for (const axis of ['row', 'col'] as const) {
    if (!axes.includes(axis)) continue;
    for (let index = 0; index < size; index++) {
      const line = lineOf(cells, size, axis, index);
      const solved = solveLine(clueOf(clues, axis, index), line);
      if (!solved) continue;
      let count = 0;
      for (let k = 0; k < size; k++) if (!line[k] && solved[k]) count++;
      if (count > (best?.count ?? 0)) best = { axis, index, count };
    }
  }
  return best;
}
