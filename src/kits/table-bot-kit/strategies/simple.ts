// greedy, ruleBased, switchStrategy, withTuning.
import type { BotLevel, LevelTuning, Ranked, Scored, SearchContext, SearchJob, Seat, Strategy } from '../types';
import { checkTuning, levelOf } from '../levels';
import { warnOnce } from '../util';
import { makeStrategy } from './make';

/** Best first; equal scores keep the order they came in. Non-finite scores count as 0. */
function rank<M>(list: Scored<M>[], owner: object, game: string): Ranked<M>['moves'] {
  return list
    .map(({ move, score }) => {
      if (Number.isFinite(score)) return { move, score, exact: true };
      warnOnce(owner, 'score', `${game}: a move was scored ${String(score)}; counting it as 0.`);
      return { move, score: 0, exact: true };
    })
    .sort((a, b) => b.score - a.score);
}

/** A job that does all its work in one step. */
function oneStep<M>(work: () => Ranked<M>): SearchJob<M> {
  let done: Ranked<M> | null = null;
  return {
    step() {
      done ??= work();
      return true;
    },
    result() {
      if (!done) throw new Error('result() was read before the search finished');
      return done;
    },
  };
}

/** Plays whatever its score function likes best right now. Never calls `apply`, so hidden parts are fine. */
export function greedy<S, M>(o: { score(s: S, m: M, seat: Seat): number }): Strategy<S, M> {
  return makeStrategy('greedy', () => 'Picks whatever looks best right now.', ({ game, view, seat }) =>
    oneStep(() => {
      const list = game.legalMoves(view, seat).map((move) => ({ move, score: o.score(view, move, seat) }));
      return { moves: rank(list, o, game.id), scored: true, depth: 1, nodes: list.length, timedOut: false };
    }));
}

function isScoredList<M>(x: M | Scored<M>[]): x is Scored<M>[] {
  return (
    Array.isArray(x) && x.length > 0 &&
    x.every((c) => typeof c === 'object' && c !== null && 'move' in c && typeof (c as Scored<M>).score === 'number')
  );
}

/**
 * A hand-written policy. Return a scored list (recommended: slips and noise then apply as the level card says)
 * or a bare move, which is played exactly as it is.
 */
export function ruleBased<S, M>(
  pick: (view: S, legal: M[], seat: Seat, level: BotLevel, rng: () => number, tune: LevelTuning) => M | Scored<M>[],
  o: { describe?: string } = {},
): Strategy<S, M> {
  return makeStrategy('ruleBased', () => o.describe ?? 'Follows a handful of sensible habits.',
    ({ game, view, seat, level, rng, tune }) =>
      oneStep(() => {
        const out = pick(view, game.legalMoves(view, seat), seat, level, rng, tune);
        if (isScoredList(out)) {
          return { moves: rank(out, pick, game.id), scored: true, depth: 1, nodes: out.length, timedOut: false };
        }
        return { moves: [{ move: out as M, score: 0, exact: true }], scored: false, depth: 0, nodes: 0, timedOut: false };
      }));
}

function delegate<S, M>(inner: Strategy<S, M>, ctx: SearchContext<S, M>): SearchJob<M> {
  const job = inner.begin(ctx);
  return {
    step: (d) => job.step(d),
    result: () => job.result(),
    via: job.via ?? { strategy: inner.name, tune: ctx.tune },
  };
}

/**
 * Choose a strategy per position: placement versus firing, midgame versus exact endgame, or a quick rule before a
 * search. `rng` and `tune` are the ones a `ruleBased` policy would get.
 */
export function switchStrategy<S, M>(
  choose: (view: S, seat: Seat, level: BotLevel, rng: () => number, tune: LevelTuning) => Strategy<S, M>,
  o: { describe?: string } = {},
): Strategy<S, M> {
  return makeStrategy('switch', () => o.describe ?? 'Changes its approach as the game goes on.', (ctx) =>
    delegate(choose(ctx.view, ctx.seat, ctx.level, ctx.rng, ctx.tune), ctx));
}

/** Run a strategy with some tuning fields replaced (for example a deeper, slower exact endgame). */
export function withTuning<S, M>(
  inner: Strategy<S, M>,
  patch: Partial<LevelTuning> | ((view: S, tune: LevelTuning) => Partial<LevelTuning>),
): Strategy<S, M> {
  // A patch that depends on the position cannot be known here, so the card then keeps the level's own numbers.
  const known = (tune: LevelTuning): LevelTuning =>
    typeof patch === 'function' ? tune : checkTuning({ ...tune, ...patch }, levelOf(tune), 'withTuning', patch);
  const describe = (tune: LevelTuning) => inner.describe(known(tune));
  const effective = (tune: LevelTuning) => inner.effective?.(known(tune)) ?? known(tune);
  return makeStrategy(inner.name, describe, (ctx) => {
    const fields = typeof patch === 'function' ? patch(ctx.view, ctx.tune) : patch;
    const tune = checkTuning({ ...ctx.tune, ...fields }, ctx.level, `${ctx.game.id} (withTuning)`, patch);
    const deadline = fields.timeBoxMs === undefined
      ? ctx.deadline
      : ctx.now() + (ctx.box ? ctx.box(tune.timeBoxMs) : tune.timeBoxMs);
    return delegate(inner, { ...ctx, tune, deadline });
  }, effective);
}
