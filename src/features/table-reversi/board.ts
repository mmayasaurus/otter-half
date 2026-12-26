// From the rules' cells to what the board kit draws and plays. Pure.
import { rippleFlips, squareGrid, type BoardAnim, type Geometry, type Mark, type Token, type Tone } from '@/kits/table-board-kit';
import type { Seat } from '@/kits/table-core-kit';
import type { ViewProps } from '@/kits/table-shell-kit';
import { WAVE } from './content';
import { cornersOf, linesFor, type RvEvent, type RvMove, type RvState, type Size, type Spot } from './rules';

export const GRIDS: Readonly<Record<Size, Geometry>> = { 8: squareGrid(8, 8), 6: squareGrid(6, 6) };

/** Seats stay with their people; only the drawing follows who is dark. */
export const tonesOf = (dark: Seat): [Tone, Tone] => (dark === 0 ? ['dark', 'light'] : ['light', 'dark']);

/** One pebble per cell, and it keeps its name for as long as it lies there, whichever way up. */
export function tokensOf(cells: readonly Spot[]): Token[] {
  return cells.flatMap((spot, cell) => (spot === 0 ? [] : [{ id: `c${cell}`, cell, side: (spot - 1) as Seat, kind: 'stone' }]));
}

/** What a pebble on `cell` would turn, outward from it. Nothing in an open centre. */
export const wouldTurn = (s: RvState, cell: number, seat: Seat): number[] => (s.phase === 'play' ? linesFor(s.cells, s.size, cell, seat).flat() : []);

export type MarkInput = Pick<ViewProps<RvState, RvMove, RvEvent>, 'view' | 'me' | 'legal' | 'interactive' | 'playing' | 'proposed' | 'ghost' | 'hint' | 'hints'>;

export function marksOf(p: MarkInput): Mark[] {
  // the next pebble is on its way: what the one before it did is old news
  if (p.playing) return [];
  const { view, me, proposed, ghost, hint } = p;
  const marks: Mark[] = [];
  if (view.last) {
    marks.push({ cell: view.last.cell, kind: 'last-to' });
    for (const cell of view.last.turned) marks.push({ cell, kind: 'last-from' });
  }
  if (proposed) return [...marks, { cell: proposed.cell, kind: 'ghost', side: me, token: { kind: 'stone' } }];
  if (p.hints && p.interactive) for (const { cell } of p.legal) marks.push({ cell, kind: 'legal' });
  // a considered pebble can arrive a moment after the position has moved on
  if (ghost && view.cells[ghost.cell] === 0) marks.push({ cell: ghost.cell, kind: 'ghost', side: me === 0 ? 1 : 0, token: { kind: 'stone' } });
  if (hint) marks.push({ cell: hint.cell, kind: 'hint' });
  return marks;
}

type Placed = Extract<RvEvent, { t: 'place' }>;
export const turnedBy = (e: Placed): number => e.lines.reduce((n, line) => n + line.length, 0);
const PLACE_MS = 200;

/** The pebble lands, then everything it trapped turns, nearest first. A corner gets a small glow of its own. */
export function stepsFor(e: Extract<RvEvent, { t: 'place' | 'set' }>, size: Size): BoardAnim[] {
  const g = GRIDS[size];
  const steps: BoardAnim[] = [{ t: 'place', token: `c${e.cell}`, cell: e.cell, side: e.seat, kind: 'stone' }];
  if (e.t === 'set') return steps;
  steps.push(...rippleFlips(g, e.cell, e.lines.flat(), e.seat));
  if (cornersOf(size).includes(e.cell)) {
    const lastTurn = Math.max(PLACE_MS, ...steps.map((s) => s.delay ?? 0));
    steps.push({ t: 'pulse', cell: e.cell, token: `c${e.cell}`, with: true, delay: lastTurn, sfx: { name: 'match', volume: 0.35 } });
  }
  return steps;
}

/** Counts once the commit being shown has landed, so that the bar moves along with the pebbles. */
export function countsWith(now: [number, number], playing: readonly RvEvent[] | null): [number, number] {
  const [a, b] = now;
  const e = playing?.find((x): x is Extract<RvEvent, { t: 'place' | 'set' }> => x.t === 'place' || x.t === 'set');
  if (!e) return now;
  const n = e.t === 'place' ? turnedBy(e) : 0;
  return e.seat === 0 ? [a + 1 + n, b - n] : [a - n, b + 1 + n];
}

export const isWave = (e: RvEvent): boolean => e.t === 'place' && turnedBy(e) >= WAVE;
