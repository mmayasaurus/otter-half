// From what happened in the engine to what the board's animator plays. Shared by the match and the rules pages.
import type { BoardAnim } from '@/kits/table-board-kit';
import { captureBetween, cellOf, type CkEvent, type Sq } from './rules';

/** Tokens are named after the square they stand on, so both phones and the tests agree on them. */
export const tokenId = (s: Sq): string => `p${cellOf(s)}`;

/** Five landings or more run without a breath in between, to stay well inside the shell's time limit for one event. */
export const chainGap = (landings: number): number | undefined => (landings >= 5 ? 0 : undefined);

export function routeSteps(path: readonly Sq[], quiet = false): BoardAnim[] {
  const token = tokenId(path[0]!);
  return path.slice(1).flatMap((to, i): BoardAnim[] => {
    const taken = captureBetween(path[i]!, to);
    if (taken === null) return [{ t: 'move', token, to: cellOf(to), ...(quiet ? { sfx: false } : {}) }];
    return [
      // each landing a little higher than the last: a stone skipping over the water
      { t: 'hop', token, to: cellOf(to), sfx: quiet ? false : { pitch: 1 + 0.06 * i } },
      { t: 'remove', cell: cellOf(taken), with: true, delay: 120, ...(quiet ? { sfx: false } : {}) },
    ];
  });
}

export function stepsOf(e: CkEvent): BoardAnim[] {
  switch (e.t) {
    case 'step': return routeSteps([e.from, e.to]);
    case 'jump': return routeSteps(e.path);
    case 'crown': return [{ t: 'promote', cell: cellOf(e.at) }];
    case 'end': return [];
  }
}
