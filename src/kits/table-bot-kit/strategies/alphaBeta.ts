// Time-boxed iterative-deepening alpha-beta for deterministic, open-information games.
import { DECISIVE, WIN } from '../types';
import type { Ranked, SearchContext, SearchJob, Seat, Strategy } from '../types';
import { spanOf } from '../levels';
import { other, warnOnce } from '../util';
import { makeStrategy } from './make';

export interface AlphaBetaOptions<S, M> {
  /** From `seat`'s point of view. 100 is one clear unit of advantage; keep it within ±100,000. */
  evaluate(s: S, seat: Seat): number;
  /** Static ordering, best first; may also drop moves (candidate restriction). */
  order?(s: S, moves: M[]): M[];
  /** false: do not stop the search here (captures pending ...). */
  quiet?(s: S): boolean;
  /** The moves worth extending on (captures, promotions). */
  noisy?(s: S, moves: M[]): M[];
  /** How the searching seat values a draw. Default 0. */
  drawScore?: number;
  /** Extra plies; default 6 with `noisy`, 2 with `quiet` only. */
  maxQuiesce?: number;
}

const CHECK_EVERY = 256;
const EVAL_LIMIT = DECISIVE - 1;

export function alphaBeta<S, M>(o: AlphaBetaOptions<S, M>): Strategy<S, M> {
  return makeStrategy(
    'alphaBeta',
    (tune) => ((tune.depth ?? 4) === 1 ? 'Looks one step ahead.' : `Looks up to ${tune.depth ?? 4} steps ahead.`),
    (ctx) => search(o, ctx),
  );
}

function search<S, M>(o: AlphaBetaOptions<S, M>, ctx: SearchContext<S, M>): SearchJob<M> {
  const { game, seat: root, tune, now, deadline } = ctx;
  const maxDepth = Math.min(64, Math.max(1, tune.depth ?? 4));
  const maxNodes = tune.maxNodes ?? Infinity;
  const maxQuiesce = o.maxQuiesce ?? (o.noisy ? 6 : 2);
  const drawScore = o.drawScore ?? 0;
  const extends_ = Boolean(o.quiet || o.noisy);
  // Never below 1, so a move that was only bounded can never tie with the best one.
  const rootMargin = Math.max(1, spanOf(tune), 4 * tune.evalNoise);
  const start = now();

  let nodes = 0;
  let stoppable = false; // iteration 1 always completes
  let aborted = false;
  let capped = false;

  const overBudget = (): boolean => {
    if (nodes >= maxNodes) capped = true; // read the cap first: it is the same on every device, the clock is not
    else if (now() < deadline) return false;
    return true;
  };

  function visit(): boolean {
    nodes += 1;
    if (stoppable && !aborted && nodes % CHECK_EVERY === 0 && overBudget()) aborted = true;
    return aborted;
  }

  function rate(s: S, seat: Seat): number {
    const v = o.evaluate(s, seat);
    if (Number.isFinite(v)) return v > EVAL_LIMIT ? EVAL_LIMIT : v < -EVAL_LIMIT ? -EVAL_LIMIT : v;
    warnOnce(o, 'evaluate', `${game.id}: evaluate returned ${String(v)}; counting it as 0.`);
    return 0;
  }

  /** Score of a finished position for `mover`, or null while the game goes on. */
  function ended(s: S, mover: Seat, ply: number): number | null {
    const out = game.outcome(s);
    if (!out) return null;
    if (out.kind === 'win') return out.winner === mover ? WIN - ply : ply - WIN;
    return mover === root ? drawScore : -drawScore;
  }

  function ordered(s: S, moves: M[]): M[] {
    if (!o.order) return moves;
    const list = o.order(s, moves);
    return list.length > 0 ? list : moves;
  }

  function value(s: S, mover: Seat, depth: number, alpha: number, beta: number, ply: number): number {
    if (visit()) return 0;
    const over = ended(s, mover, ply);
    if (over !== null) return over;
    const side = game.toMove(s);
    if (side === null || side === 'both') return rate(s, mover); // a leaf the search cannot cross
    if (depth <= 0) return extends_ ? quiesce(s, side, alpha, beta, ply, 0) : rate(s, side);
    const moves = ordered(s, game.legalMoves(s, side));
    if (moves.length === 0) return rate(s, side);
    let best = -Infinity;
    for (const m of moves) {
      const child = game.apply(s, m, side).state as S;
      const them = other(side);
      const v = game.toMove(child) === them
        ? -value(child, them, depth - 1, -beta, -alpha, ply + 1)
        : value(child, side, depth - 1, alpha, beta, ply + 1); // the same seat again, or the game ended
      if (aborted) return 0;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  /** Settle a noisy position before judging it. `s` is not terminal and `side` is to move. */
  function quiesce(s: S, side: Seat, alpha: number, beta: number, ply: number, used: number): number {
    const stand = rate(s, side);
    if (used >= maxQuiesce || o.quiet?.(s)) return stand;
    let moves = game.legalMoves(s, side);
    let best = -Infinity;
    if (o.noisy) {
      if (stand >= beta) return stand;
      if (stand > alpha) alpha = stand;
      best = stand;
      moves = o.noisy(s, moves);
    }
    if (moves.length === 0) return stand;
    for (const m of moves) {
      const child = game.apply(s, m, side).state as S;
      const them = other(side);
      const v = game.toMove(child) === them
        ? -settle(child, them, -beta, -alpha, ply + 1, used + 1)
        : settle(child, side, alpha, beta, ply + 1, used + 1);
      if (aborted) return 0;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  function settle(s: S, mover: Seat, alpha: number, beta: number, ply: number, used: number): number {
    if (visit()) return 0;
    const over = ended(s, mover, ply);
    if (over !== null) return over;
    const side = game.toMove(s);
    if (side === null || side === 'both') return rate(s, mover);
    return quiesce(s, side, alpha, beta, ply, used);
  }

  type Candidate = Ranked<M>['moves'][number];
  let line: M[] = ordered(ctx.view, game.legalMoves(ctx.view, root));
  let settled: Candidate[] = []; // the last completed iteration
  let settledDepth = 0;
  let depth = 1;
  let current: Candidate[] = [];
  let bestSoFar = -Infinity;
  let timedOut = false;
  let done = false;

  function searchCandidate(m: M): void {
    const lo = depth === 1 || current.length === 0 ? -Infinity : bestSoFar - rootMargin;
    const child = game.apply(ctx.view, m, root).state as S;
    const them = other(root);
    const raw = game.toMove(child) === them
      ? -value(child, them, depth - 1, -Infinity, -lo, 1)
      : value(child, root, depth - 1, lo, Infinity, 1);
    if (aborted) return;
    const v = raw + 0; // turns -0 into 0
    if (v > lo) {
      current.push({ move: m, score: v, exact: true });
      if (v > bestSoFar) bestSoFar = v;
    } else current.push({ move: m, score: v, exact: false }); // an upper bound, often far below `lo`
  }

  function endIteration(): void {
    current.sort((a, b) => b.score - a.score); // stable: equal scores keep the previous order
    settled = current;
    settledDepth = depth;
    line = settled.map((c) => c.move);
    if (depth >= maxDepth || Math.abs(settled[0]!.score) >= DECISIVE || nodes >= maxNodes) done = true;
    else if (now() - start > (deadline - start) / 2) done = timedOut = true; // the next one would hardly finish
    depth += 1;
    current = [];
    bestSoFar = -Infinity;
    stoppable = true;
  }

  return {
    step(sliceDeadline) {
      while (!done) {
        // Between candidates too, so a game with a slow `apply` cannot overrun the box by hundreds of nodes.
        if (stoppable && current.length > 0 && overBudget()) aborted = true;
        else searchCandidate(line[current.length]!);
        if (aborted) {
          done = true; // the unfinished iteration is dropped; the last completed one stands
          timedOut = !capped;
        } else if (current.length === line.length) endIteration();
        if (!done && now() >= sliceDeadline) return false;
      }
      return true;
    },
    result: () => ({ moves: settled, scored: true, depth: settledDepth, nodes, timedOut }),
  };
}
