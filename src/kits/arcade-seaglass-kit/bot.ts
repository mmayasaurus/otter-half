// The greedy one-pass bot: hints, the stand-in opponent and level calibration (spec 4.15). It never sees the
// refill stream and never looks past one pass or across a current shift.
import { type Bytes, bytesOf, colOf, isAnchor, rowOf } from './board';
import { SG_CELLS, SG_COLS } from './constants';
import { listLegalMoves } from './moves';
import { clearPhase, firstSeed } from './pass';
import type { BotRng, LevelDef, Move, SgState } from './types';

export interface BoardView { b: Bytes; level: LevelDef; progress: readonly number[]; }

const MADE_VALUE = { wave: 12, whirlpool: 16, moonstone: 24 } as const;
const scratch = new Uint8Array(SG_CELLS);

/** How good a legal swap looks after one pass. */
export function evaluateMove(view: BoardView, move: Move, glassWeight?: readonly number[]): number {
  const b = scratch;
  b.set(view.b);
  const seed = firstSeed(b, move.a, move.b);
  const anchorRow = new Int8Array(SG_COLS).fill(127);
  let anchors = false;
  for (let i = 0; i < SG_CELLS; i++) {
    if (isAnchor(b[i]) && rowOf(i) < anchorRow[colOf(i)]) { anchorRow[colOf(i)] = rowOf(i); anchors = true; }
  }
  const r = clearPhase(b, seed, view.level.specials ?? 3);

  let value = 0;
  for (let g = 0; g < 6; g++) if (r.byGlass[g]) value += 2 * r.byGlass[g] * (glassWeight?.[g] ?? 1);
  let gain = 0;
  view.level.objectives.forEach((o, i) => {
    const done = view.progress[i] ?? 0;
    if (o.kind === 'collect') gain += Math.min(Math.max(0, o.count - done), r.byGlass[o.glass] ?? 0);
    else if (o.kind === 'clear-sand') gain += r.sand.length;
    else if (o.kind === 'crack-barnacles') gain += done < o.count ? r.barnacleHits.length : 0;
    else if (o.kind === 'sink-anchors' && anchors) {
      for (const cell of r.removed) if (rowOf(cell) > anchorRow[colOf(cell)]) gain++;
    }
  });
  value += 20 * gain;
  for (const made of r.made) value += MADE_VALUE[made.kind];
  value += 10 * r.used.length;
  if (r.removed.length > 0) value += rowOf(r.removed[r.removed.length - 1]);
  return value;
}

/** The bot's choice on a board that has at least one legal move. */
export function pickMove(view: BoardView, rng: BotRng, skill: number, glassWeight?: readonly number[]): Move {
  const moves = listLegalMoves(view.b);
  if (moves.length === 0) throw new Error('arcade-seaglass-kit: the bot found no legal move');
  if (rng.next() >= skill) return moves[Math.floor(rng.next() * moves.length)];
  let best = -Infinity;
  let ties: Move[] = [];
  for (const move of moves) {
    const value = evaluateMove(view, move, glassWeight);
    if (value > best) { best = value; ties = [move]; }
    else if (value === best) ties.push(move);
  }
  return ties.length === 1 ? ties[0] : ties[Math.floor(rng.next() * ties.length)];
}

export function botMove(state: SgState, rng: BotRng, skill: number, opts?: { glassWeight?: readonly number[] }): Move {
  if (state.status !== 'playing') throw new Error(`arcade-seaglass-kit: botMove on a board that is '${state.status}'`);
  return pickMove({ b: bytesOf(state), level: state.level, progress: state.progress }, rng, skill, opts?.glassWeight);
}

/** The best-looking legal move, deterministic: ties go to the lowest a, then the lowest b. */
export function hintMove(state: SgState): Move | null {
  if (state.status !== 'playing') return null;
  const view: BoardView = { b: bytesOf(state), level: state.level, progress: state.progress };
  let best: Move | null = null;
  let bestValue = -Infinity;
  for (const move of listLegalMoves(view.b)) {
    const value = evaluateMove(view, move);
    if (value > bestValue) { best = move; bestValue = value; }
  }
  return best;
}
