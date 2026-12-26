import type { LevelTuning, SearchContext, SearchJob, Seat, Strategy, TableGame } from '../types';
import { mask, scrub } from '../blind';
import { movesFor } from '../decide';
import { humanize } from '../humanize';
import { levelOf } from '../levels';
import { clock } from '../util';

/** Adds the one-call `pick` to a resumable search. */
export function makeStrategy<S, M>(
  name: string,
  describe: (tune: LevelTuning) => string,
  begin: (ctx: SearchContext<S, M>) => SearchJob<M>,
  effective?: (tune: LevelTuning) => LevelTuning,
): Strategy<S, M> {
  return {
    name,
    describe,
    ...(effective ? { effective } : {}),
    begin,
    pick(game: TableGame<S, M, any, any>, given: S, seat: Seat, tune: LevelTuning, rng: () => number): M {
      // The same fair-play steps as `decide`; the stand-in seed is fixed so `rng` is left to the choice itself.
      const spec = { game } as Parameters<typeof mask<S>>[0];
      const view = scrub(spec, mask(spec, given, seat).view, () => 0);
      const legal = movesFor(game, view, seat);
      if (legal.length === 1) return legal[0]!;
      const job = begin({
        game, view, seat, level: levelOf(tune), tune, rng, now: clock, deadline: clock() + tune.timeBoxMs,
      });
      while (!job.step(Infinity)) {
        // keep stepping: each step makes progress
      }
      return humanize(job.result(), job.via?.tune ?? tune, rng).move;
    },
  };
}
