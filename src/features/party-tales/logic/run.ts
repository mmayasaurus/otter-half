// What is kept about a finished tale (spec 5.2). Both phones work it out from the same documents, so it is the same.
import { nodeOf } from './walk';
import type { Pair, Run, Seat, StopAnswer, Tale, Walk } from '../types';

const told = (n: string, fork: boolean): StopAnswer => (fork ? { n, v: 'easy' } : { n, s: 'told' });

/** Null until the ending is reached. */
export function runOf(tale: Tale, walk: Walk, pairs: readonly (Pair | undefined)[], people: Record<Seat, string>, at: number): Run | null {
  if (!walk.ending) return null;
  return {
    taleId: tale.id, rev: tale.rev, endingId: walk.ending, a: people.a, b: people.b, path: [...walk.path],
    stops: walk.stops.map((s) => {
      const n = walk.path[s.page] as string;
      const fork = nodeOf(tale, n).choices !== undefined;
      const pair = pairs[s.slot];
      return {
        n, a: pair?.a ?? told(n, fork), b: pair?.b ?? told(n, fork),
        ...(s.how ? { how: s.how } : {}), ...(s.pick ? { pick: s.pick } : {}),
      };
    }),
    tideNext: people[walk.tide], at,
  };
}
