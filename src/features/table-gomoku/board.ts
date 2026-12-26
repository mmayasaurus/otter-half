// From a position to what the board kit draws. Pure.
import { squareGrid, type Geometry, type Mark, type Token } from '@/kits/table-board-kit';
import { finishing, toneNext, type GomokuMove, type GomokuState, type Size } from './rules';

const STARS: Record<Size, number[]> = { 13: [42, 48, 84, 120, 126], 9: [20, 24, 40, 56, 60] };
const grid = (n: Size): Geometry => squareGrid(n, n, { on: 'points', neighbours: 'all', stars: STARS[n], coords: true });
const GRIDS: Record<Size, Geometry> = { 13: grid(13), 9: grid(9) };
export const gridOf = (n: Size): Geometry => GRIDS[n];

/** One token per stone. `side` is the tone: 0 dark, 1 light. */
export const stonesOf = (log: readonly number[]): Token[] => log.map((cell, i) => ({ id: `s${i}`, cell, side: i % 2 ? 1 : 0 }));

/** Where a five could be finished right now, by either tone: [dark, light]. */
export const learnerPoints = (view: GomokuState): [number[], number[]] => finishing(view.cells, view.size, view.exact);

export function boardMarks({ view, proposed, ghost, hint, learner }: {
  view: GomokuState; proposed: GomokuMove | null; ghost: GomokuMove | null; hint: GomokuMove | null; learner: [number[], number[]] | null;
}): Mark[] {
  const marks: Mark[] = [];
  const last = view.log.at(-1);
  if (last !== undefined) marks.push({ kind: 'last-to', cell: last });
  const considered = proposed ?? ghost;
  if (considered?.t === 'stone') marks.push({ kind: 'ghost', cell: considered.cell, side: toneNext(view) === 1 ? 0 : 1 });
  if (hint?.t === 'stone') marks.push({ kind: 'hint', cell: hint.cell });
  if (view.over?.kind === 'win') for (const cell of new Set(view.over.lines.flat())) marks.push({ kind: 'win', cell });
  if (learner) for (const cell of new Set(learner.flat())) marks.push({ kind: 'legal', cell });
  return marks;
}
