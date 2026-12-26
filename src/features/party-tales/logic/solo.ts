// Barnacle's half of a tale read alone (spec 4.12). Recomputed from the seed, never stored.
import { walk, nodeOf } from './walk';
import { otherSeat } from './resolve';
import type { Pair, SoloRun, StopAnswer, Tale, TaleNode, Walk } from '../types';

export type Pick = (seed: string, options: readonly string[]) => string;
type Choices = { seat: SoloRun['seat']; seed: string; answers: readonly StopAnswer[] };

/** Barnacle always has an opinion, and always tells the dramatic version. */
export function barnacleAnswer(node: TaleNode, seed: string, slot: number, pick: Pick): StopAnswer {
  if (!node.choices) return { n: node.id, s: 1 };
  const v = pick(`${seed}:${slot}`, node.choices.map((c) => c.id));
  return { n: node.id, v: node.choices.find((c) => c.id === v)?.id ?? 'a' };
}

/** The tide starts with me. */
export function soloWalk(tale: Tale, run: Choices, pick: Pick): { walk: Walk; pairs: Pair[] } {
  const pairs: Pair[] = [];
  let at = walk(tale, run.seat, pairs, run.seed);
  for (const mine of run.answers) {
    if (!at.open) break;
    const theirs = barnacleAnswer(nodeOf(tale, at.path[at.open.page] as string), run.seed, at.open.slot, pick);
    pairs.push(run.seat === 'a' ? { a: mine, b: theirs } : { a: theirs, b: mine });
    at = walk(tale, run.seat, pairs, run.seed);
  }
  return { walk: at, pairs };
}

/** The other half every second time. */
export function soloSeat(runs: readonly { taleId: string }[], taleId: string): SoloRun['seat'] {
  const before = runs.filter((r) => r.taleId === taleId).length;
  return before % 2 === 0 ? 'a' : otherSeat('a');
}
