import { useMemo } from 'react';
import type { CairnStone } from '../art';
import { useWorld } from '../context';
import { TIER_KEYS } from '../evaluate';
import { CAIRN_BUILDERS } from '../world';

/** Raised stones, oldest first: the Raft's (or, for the pocket, my own). */
export function useCairn(mine = false): CairnStone[] {
  const world = useWorld();
  return useMemo(() => {
    const all = (world?.states ?? []).filter((s) => s.mine === mine && s.id !== CAIRN_BUILDERS).flatMap((s) =>
      TIER_KEYS.filter((k) => s.state.at?.[k]).map((k) => ({ id: s.id, tier: Number(k) as 1 | 2 | 3, at: s.state.at![k]! })),
    );
    return all.sort((a, b) => a.at - b.at || (a.id + a.tier < b.id + b.tier ? -1 : 1)).map(({ id, tier }) => ({ id, tier }));
  }, [world, mine]);
}
