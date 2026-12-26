// The Tide at the chess board (spec 4.12): alpha-beta on one mutable chess.js board. The kit adds the slips, the
// thinking beat, the worker and the level cards; this file only ranks the legal moves. Scores: 100 = one pawn.
import { BLUNDER_ANY, DECISIVE, WIN, tuneLevels } from '@/kits/table-bot-kit';
import type { BotSpec, Ranked, SearchContext, SearchJob, Strategy } from '@/kits/table-bot-kit';
import { BOT_WORDS } from './content';
import { cellOf, open } from './engine';
import type { Colour, Piece, Raw, RawMove } from './engine';
import { chessGame, keyOf } from './rules';
import type { ChessMove, ChessState } from './rules';

// ---- evaluation ------------------------------------------------------------------------------------------------

const VALUE: Record<Piece, number> = { p: 100, n: 310, b: 325, r: 500, q: 930, k: 0 };
const PAWN_STEP = [0, 0, 2, 6, 12, 22, 40, 0];
const ENDGAME_AT = 2600;
const BISHOP_PAIR = 30;
const FINISH = { lead: 300, left: 1500 };
/** 0 at the edge, 3 in the middle two files or ranks. */
const mid = (x: number): number => 3.5 - Math.abs(x - 3.5);

/** What a piece gains from where it stands. `f` file, `r` rank counted from its owner's home. */
function placed(piece: Piece, f: number, r: number, endgame: boolean): number {
  const c = mid(f) + mid(r);
  switch (piece) {
    case 'p':
      if (endgame) return 3 * r * r;
      return PAWN_STEP[r]! + (r >= 2 && r <= 4 ? Math.round(mid(f) * 2 * (r - 1)) : 0) - (r === 1 && (f === 3 || f === 4) ? 12 : 0);
    case 'n': return Math.round(8 * c - 24) - (r === 0 ? 6 : 0);
    case 'b': return Math.round(4 * c - 8) - (r === 0 ? 8 : 0);
    case 'r': return r === 6 ? 18 : r === 0 ? Math.round(3 * mid(f)) : 0;
    case 'q': return Math.round(2 * c - 4);
    case 'k':
      if (endgame) return Math.round(8 * c - 20);
      return r > 0 ? -16 * r : f <= 2 || f >= 6 ? 24 : -6;
  }
}

interface Totals { material: number; pieces: number; minors: number; heavy: number; bishops: number; king: number }
const none = (): Totals => ({ material: 0, pieces: 0, minors: 0, heavy: 0, bishops: 0, king: 0 });

/** The position as the side `me` sees it. */
export function evaluate(raw: Raw, me: Colour): number {
  const { board } = raw;
  const sum = { w: none(), b: none() };
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const man = board[sq];
    if (!man) continue;
    const t = sum[man.color];
    const v = VALUE[man.type];
    t.material += v;
    if (man.type === 'k') t.king = sq;
    else if (man.type === 'p') t.heavy += 1;
    else {
      t.pieces += v;
      if (man.type === 'n' || man.type === 'b') t.minors += 1;
      else t.heavy += 1;
      if (man.type === 'b') t.bishops += 1;
    }
  }
  if (sum.w.heavy + sum.b.heavy === 0 && sum.w.minors + sum.b.minors <= 1) return 0; // nobody can finish this
  const left = sum.w.pieces + sum.b.pieces;
  const endgame = left <= ENDGAME_AT;
  let light = sum.w.material - sum.b.material;
  if (left <= FINISH.left && Math.abs(light) >= FINISH.lead) light += Math.sign(light) * finishing(light > 0 ? sum.b.king : sum.w.king, light > 0 ? sum.w.king : sum.b.king);
  light += (sum.w.bishops >= 2 ? BISHOP_PAIR : 0) - (sum.b.bishops >= 2 ? BISHOP_PAIR : 0);
  for (let sq = 0; sq < 120; sq++) {
    if (sq & 0x88) {
      sq += 7;
      continue;
    }
    const man = board[sq];
    if (!man) continue;
    const row = sq >> 4;
    if (man.color === 'w') light += placed(man.type, sq & 7, 7 - row, endgame);
    else light -= placed(man.type, sq & 7, row, endgame);
  }
  return me === 'w' ? light : 0 - light;
}

/** Drives the weaker king to the edge and brings the stronger one closer, or a lone queen would never mate. */
function finishing(weak: number, strong: number): number {
  const edge = 6 - mid(weak & 7) - mid(weak >> 4);
  const distance = Math.abs((weak & 7) - (strong & 7)) + Math.abs((weak >> 4) - (strong >> 4));
  return 3 * (12 * edge + 5 * (14 - distance));
}

// ---- search ----------------------------------------------------------------------------------------------------

const CHECK_EVERY = 256;
const KILLER = 50;
const DELTA = 150;
const FIFTY = 100;
/** The Tide calls a draw only when it is clearly worse than this. */
export const CLAIM_SCORE = -150;
const SEEN_ONCE = 25;

const gain = (m: RawMove): number => (m.captured ? 10 * VALUE[m.captured] - VALUE[m.piece] : 0) + (m.promotion ? 5 * VALUE[m.promotion] : 0);
const sameMove = (a: RawMove | undefined, b: RawMove): boolean => a !== undefined && a.from === b.from && a.to === b.to && a.promotion === b.promotion;
const asMove = (m: RawMove): ChessMove => ({ t: 'move', from: cellOf(m.from), to: cellOf(m.to), ...(m.promotion ? { promo: m.promotion } : {}) });

function sorted(moves: RawMove[], killer?: RawMove): RawMove[] {
  return moves
    .map((m) => ({ m, s: gain(m) || (sameMove(killer, m) ? KILLER : 0) }))
    .sort((a, b) => b.s - a.s)
    .map((x) => x.m);
}

function search(quiesce: number, ctx: SearchContext<ChessState, ChessMove>): SearchJob<ChessMove> {
  const { view, tune, now, deadline } = ctx;
  const { chess, raw } = open(view.fen);
  const maxDepth = Math.max(1, tune.depth ?? 2);
  const maxNodes = tune.maxNodes ?? Infinity;
  const margin = Math.max(1, tune.blunderSpan ?? BLUNDER_ANY, 4 * tune.evalNoise);
  const start = now();
  const me = raw.turn();

  let nodes = 0;
  let stoppable = false; // the first iteration always completes
  let aborted = false;
  let capped = false;
  const killers: RawMove[] = [];

  function overBudget(): boolean {
    if (nodes >= maxNodes) capped = true;
    else if (now() < deadline) return false;
    return true;
  }
  function visit(): boolean {
    nodes += 1;
    if (stoppable && !aborted && nodes % CHECK_EVERY === 0 && overBudget()) aborted = true;
    return aborted;
  }

  /** The value for the side to move. Every `make` is undone, also when the clock runs out. */
  function value(depth: number, alpha: number, beta: number, ply: number): number {
    if (visit()) return 0;
    const mover = raw.turn();
    const drawn = raw.half() >= FIFTY; // unless it is mate
    // Right after a root move, a check is always looked into, so that mate in one is seen at every depth.
    if (depth <= 0 && !drawn && !(ply === 1 && raw.kingAttacked(mover))) return quiesce > 0 ? settle(quiesce, alpha, beta) : evaluate(raw, mover);
    let best = -Infinity;
    for (const m of sorted(raw.moves(false), killers[ply])) {
      raw.make(m);
      if (raw.kingAttacked(mover)) {
        raw.undo();
        continue;
      }
      if (drawn) {
        raw.undo();
        return 0;
      }
      const v = -value(depth - 1, -beta, -alpha, ply + 1);
      raw.undo();
      if (aborted) return 0;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) {
        if (!m.captured && !m.promotion) killers[ply] = m;
        break;
      }
    }
    if (best > -Infinity) return best;
    return raw.kingAttacked(mover) ? ply - WIN : 0;
  }

  /** Follows captures and new queens until the position is calm. Standing still is always allowed. */
  function settle(left: number, alpha: number, beta: number): number {
    const mover = raw.turn();
    const stand = evaluate(raw, mover);
    if (left <= 0 || stand >= beta) return stand;
    let best = stand;
    if (best > alpha) alpha = best;
    for (const m of sorted(raw.moves(false).filter((x) => (x.captured && !x.promotion) || x.promotion === 'q'))) {
      if (m.captured && !m.promotion && stand + VALUE[m.captured] + DELTA < alpha) continue;
      raw.make(m);
      if (raw.kingAttacked(mover)) {
        raw.undo();
        continue;
      }
      const v = visit() ? 0 : -settle(left - 1, -beta, -alpha);
      raw.undo();
      if (aborted) return 0;
      if (v > best) best = v;
      if (best > alpha) alpha = best;
      if (alpha >= beta) break;
    }
    return best;
  }

  interface Candidate { m: RawMove; seen: number; score: number; exact: boolean }
  let line: Candidate[] = sorted(raw.moves(true)).map((m) => {
    raw.make(m);
    const key = keyOf(chess.fen());
    raw.undo();
    return { m, seen: view.reps.filter((k) => k === key).length, score: 0, exact: true };
  });
  let settled: Candidate[] = [];
  let settledDepth = 0;
  let depth = 1;
  let current: Candidate[] = [];
  let best = -Infinity;
  let timedOut = false;
  let done = false;

  function searchCandidate(c: Candidate): void {
    const lo = current.length === 0 ? -Infinity : best - margin;
    raw.make(c.m);
    const v = -value(depth - 1, -Infinity, -lo, 1);
    raw.undo();
    if (aborted) return;
    const exact = v > lo;
    // A third time is a draw the other side may call, so it is worth nothing to a winning Tide (a losing one gains
    // nothing: the other side will not call it). A second time leads that way. Together: no shuffling about.
    let score = v;
    if (Math.abs(v) < DECISIVE && c.seen >= 2) score = Math.min(v, 0);
    else if (Math.abs(v) < DECISIVE && c.seen === 1) score -= SEEN_ONCE;
    current.push({ ...c, score: score + 0, exact });
    if (exact && score > best) best = score;
  }

  function endIteration(): void {
    current.sort((a, b) => b.score - a.score);
    settled = current;
    settledDepth = depth;
    line = settled;
    if (depth >= maxDepth || Math.abs(settled[0]!.score) >= DECISIVE || nodes >= maxNodes) done = true;
    else if (now() - start > (deadline - start) / 2) done = timedOut = true; // the next one would hardly finish
    depth += 1;
    current = [];
    best = -Infinity;
    stoppable = true;
  }

  return {
    step(sliceDeadline) {
      while (!done) {
        if (stoppable && current.length > 0 && overBudget()) aborted = true;
        else searchCandidate(line[current.length]!);
        if (aborted) {
          done = true; // the unfinished iteration is dropped; the last whole one stands
          timedOut = !capped;
        } else if (current.length === line.length) endIteration();
        if (!done && now() >= sliceDeadline) return false;
      }
      return true;
    },
    result(): Ranked<ChessMove> {
      const moves = settled.map(({ m, score, exact }) => ({ move: asMove(m), score, exact }));
      if (chessGame.legalMoves(view, ctx.seat).some((m) => m.t === 'claim')) {
        const worse = moves.length === 0 || moves[0]!.score < CLAIM_SCORE;
        // Inexact unless it is the best: then neither noise nor a slip can ever pick it.
        const claim = { move: { t: 'claim' } as ChessMove, score: CLAIM_SCORE, exact: worse };
        if (worse) moves.unshift(claim);
        else moves.push(claim);
      }
      return { moves, scored: true, depth: settledDepth, nodes, timedOut };
    },
  };
}

/** Alpha-beta to `tune.depth` plies; `quiesce` more plies of captures at the end. */
export function chessSearch(o: { quiesce: number; words: string }): Strategy<ChessState, ChessMove> {
  const begin = (ctx: SearchContext<ChessState, ChessMove>): SearchJob<ChessMove> => search(o.quiesce, ctx);
  return {
    name: 'chessSearch',
    describe: () => o.words,
    begin,
    // Not part of the kit's pipeline; kept for tools that want the plain best move.
    pick(game, view, seat, tune, rng) {
      const job = begin({ game, view, seat, level: 'swell', tune, rng, now: () => 0, deadline: 1 });
      while (!job.step(Infinity));
      return job.result().moves[0]!.move;
    },
  };
}

export const botSpec: BotSpec<ChessState, ChessMove> = {
  game: chessGame,
  strategy: {
    ripple: chessSearch({ quiesce: 0, words: BOT_WORDS.ripple }),
    swell: chessSearch({ quiesce: 4, words: BOT_WORDS.swell }),
    surge: chessSearch({ quiesce: 6, words: BOT_WORDS.surge }),
  },
  levels: tuneLevels({
    ripple: { depth: 2, timeBoxMs: 300, blunderRate: 0.25, blunderSpan: BLUNDER_ANY, evalNoise: 60, thinkMs: [600, 1100] },
    swell: { depth: 2, timeBoxMs: 700, blunderRate: 0.1, blunderSpan: 250, evalNoise: 30, thinkMs: [600, 1200] },
    surge: { depth: 4, timeBoxMs: 1400, blunderRate: 0.02, blunderSpan: 80, evalNoise: 6, thinkMs: [500, 1100] },
  }),
  disclosures: { all: [BOT_WORDS.suits] },
};
