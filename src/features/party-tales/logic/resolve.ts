// What two votes come to (spec 4.3). Pure: the same votes and seed give both phones the same page.
import { seeded } from '@/kits/party-play-kit';
import type { ChoiceId, How, Seat, StopAnswer, TaleNode } from '../types';

export interface Resolution {
  how: How;
  to: string;
  /** The choice that was taken. Absent for a third way. */
  pick?: ChoiceId;
  tideAfter: Seat;
}

export const otherSeat = (seat: Seat): Seat => (seat === 'a' ? 'b' : 'a');

/** The vote in an answer. Anything that does not belong to this fork counts as "happy either way". */
export function voteOf(node: TaleNode, answer: StopAnswer | null | undefined): ChoiceId | 'easy' {
  if (!answer || answer.n !== node.id || !('v' in answer)) return 'easy';
  return node.choices?.some((c) => c.id === answer.v) ? answer.v : 'easy';
}

export function resolveFork(
  node: TaleNode, a: StopAnswer | null, b: StopAnswer | null, tide: Seat, seed: string, slot: number,
): Resolution {
  const choices = node.choices ?? [];
  const va = voteOf(node, a);
  const vb = voteOf(node, b);
  const take = (id: ChoiceId, how: How, tideAfter: Seat = tide): Resolution => {
    const choice = choices.find((c) => c.id === id);
    if (!choice) throw new Error(`[party-tales] ${node.id} has no choice ${id}`);
    return { how, to: choice.to, pick: id, tideAfter };
  };
  if (va === 'easy' && vb === 'easy') {
    const drifted = choices[seeded(`${seed}:${slot}`).int(0, choices.length - 1)];
    if (!drifted) throw new Error(`[party-tales] ${node.id} is not a fork`);
    return take(drifted.id, 'drift');
  }
  if (va === 'easy' && vb !== 'easy') return take(vb, 'easy');
  if (vb === 'easy' && va !== 'easy') return take(va, 'easy');
  if (va === vb && va !== 'easy') return take(va, 'sync');
  if (node.compromise) return { how: 'compromise', to: node.compromise.to, tideAfter: tide };
  return take((tide === 'a' ? va : vb) as ChoiceId, 'tide', otherSeat(tide));
}
