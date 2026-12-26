// The decision pipeline: mask, scrub, search, humanize, validate. The worker, the main-thread fallback, hints
// and tests all go through `plan`, so they cannot drift apart.
import { BotNoMoves, BotNotToMove } from './types';
import type {
  BotLevel, BotSpec, Decision, LevelTuning, Seat, SearchContext, SearchInfo, SearchJob, TableGame,
} from './types';
import { mask, scrub } from './blind';
import { humanize, SHORT_BEAT_MS, thinkingBeat } from './humanize';
import { checkSpec, strategyFor } from './levels';
import { decisionKey, pickOne, streamsFor } from './rand';
import type { Purpose } from './rand';
import { clock, warnOnce } from './util';

export function moveKey<S, M>(game: TableGame<S, M, any, any>, m: M): string {
  return game.encode ? game.encode(m) : JSON.stringify(m);
}

/** The seat's legal moves, or the caller error that explains why there are none to choose from. */
export function movesFor<S, M>(game: TableGame<S, M, any, any>, view: S, seat: Seat): M[] {
  if (game.outcome(view)) throw new BotNoMoves();
  const turn = game.toMove(view);
  if (turn === null) throw new BotNoMoves();
  if (turn !== 'both' && turn !== seat) throw new BotNotToMove();
  const legal = game.legalMoves(view, seat);
  if (legal.length === 0) throw new BotNoMoves();
  return legal;
}

export function isLegal<S, M>(game: TableGame<S, M, any, any>, legal: M[], move: M): boolean {
  if (move === undefined) return false;
  try {
    const key = moveKey(game, move);
    return legal.some((m) => moveKey(game, m) === key);
  } catch {
    return false; // a move `encode` cannot even read is not a move of this game
  }
}

export interface Plan<M> {
  step(sliceDeadline: number): boolean;
  finish(): Decision<M>;
}

export interface PlanOptions {
  purpose?: Purpose;
  now?: () => number;
  where?: SearchInfo['where'];
  /** Real budget for a requested time box (the fallback uses a smaller one). */
  box?: (timeBoxMs: number) => number;
}

const HINT_BOX_MS = 600;

export function hintLevel(spec: BotSpec<any, any>): BotLevel {
  return (spec.hint && spec.hint.level) || 'surge';
}

/** Steps 1 to 5 of the pipeline: a resumable search, ready to be stepped. `key` comes from `decisionKey`. */
export function plan<S, M>(
  spec: BotSpec<S, M>, given: S, seat: Seat, level: BotLevel, key: number, o: PlanOptions = {},
): Plan<M> {
  const { purpose = 'move', now = clock, where = 'inline' } = o;
  const { game } = spec;
  const levelTune = checkSpec(spec)[level];
  const streams = streamsFor(key);

  const masked = mask(spec, given, seat);
  if (masked.leaked) warnOnce(spec, 'leak', leakMessage(game.id));
  const view = scrub(spec, masked.view, streams.blind);
  const legal = movesFor(game, view, seat);

  const info: SearchInfo = {
    strategy: strategyFor(spec, level).name, level, where, depth: 0, nodes: 0, searchMs: 0, thinkMs: 0,
    timedOut: false, blundered: false, nudged: false, gap: null, top: [],
  };
  if (legal.length === 1) {
    info.thinkMs = purpose === 'hint' ? 0 : SHORT_BEAT_MS;
    return { step: () => true, finish: () => ({ move: legal[0]!, info }) };
  }

  const hintBox = (spec.hint && spec.hint.timeBoxMs) || HINT_BOX_MS;
  const box = (ms: number): number => {
    const allowed = purpose === 'hint' ? Math.min(ms, hintBox) : ms;
    return o.box ? o.box(allowed) : allowed;
  };
  const honest = (t: LevelTuning): LevelTuning => (purpose === 'hint' ? { ...t, blunderRate: 0, evalNoise: 0 } : t);
  const tune = honest(levelTune);
  const start = now();
  const ctx: SearchContext<S, M> = {
    game, view, seat, level, tune, rng: streams.search, now, deadline: start + box(tune.timeBoxMs), box,
  };
  const job: SearchJob<M> = strategyFor(spec, level).begin(ctx);

  return {
    step: (sliceDeadline) => job.step(sliceDeadline),
    finish() {
      const ranked = job.result();
      const used = honest(job.via?.tune ?? tune);
      info.strategy = job.via?.strategy ?? info.strategy;
      info.depth = ranked.depth;
      info.nodes = ranked.nodes;
      info.timedOut = ranked.timedOut;
      info.searchMs = now() - start;
      const choice = humanize(ranked, used, streams.choose);
      info.blundered = choice.blundered;
      info.nudged = choice.nudged;
      let move = choice.move;
      if (isLegal(game, legal, move)) {
        if (ranked.scored) {
          info.top = ranked.moves.slice(0, 3).map((c) => ({ key: moveKey(game, c.move), score: c.score }));
          if (ranked.moves.length > 1) info.gap = ranked.moves[0]!.score - ranked.moves[1]!.score;
        }
      } else {
        warnOnce(spec, 'illegal', `${game.id}: ${info.strategy} chose a move that is not legal; playing a random legal one.`);
        move = pickOne(streams.choose, legal);
        info.blundered = info.nudged = false;
        info.degraded = 'illegal-move';
      }
      if (purpose === 'move') info.thinkMs = thinkingBeat(info.top, info.gap, used, streams.delay());
      return { move, info };
    },
  };
}

export function leakMessage(game: string): string {
  return `${game}: the state passed to the Tide showed more than its seat may see. It was masked; pass viewFor(state, seat).`;
}

/** The whole pipeline, synchronously. Pure given its arguments (the clock is read only to stop). */
export function decide<S, M>(
  spec: BotSpec<S, M>, view: S, seat: Seat, level: BotLevel, seed: string,
  o: { purpose?: 'move' | 'hint'; now?: () => number } = {},
): Decision<M> {
  return runPlan(plan(spec, view, seat, level, decisionKey(seed, level, seat, o.purpose ?? 'move'), o));
}

export function runPlan<M>(p: Plan<M>): Decision<M> {
  while (!p.step(Infinity)) {
    // keep stepping: each step makes progress
  }
  return p.finish();
}
