// The seams to other modules and to the parts of the Cove engine whose behaviour this module depends on.
import { useMemo } from 'react';
import { useSearch } from 'wouter';
import { useFeature } from '@/core/registry';
import { useMe } from '@/core/sdk';
import { CoveError, logCare, useCareItems } from '@/kits/pet-cove-kit';
import type { CareResult, ShareLevel } from '@/kits/pet-cove-kit';
import { parseQuery } from './logic/params';
import type { CareInput, Query } from './types';

/** The query of the current screen. `useNav()` speaks about paths only, so this is the one place that asks the router. */
export function useQuery(): Query {
  const search = useSearch();
  return useMemo(() => parseQuery(search), [search]);
}

/** Hand-off rows show only for modules that exist in this build. */
export function useInstalled(id: string | undefined): boolean {
  return useFeature(id).feature !== undefined;
}

/**
 * Who sees entries of the care item a session was started from. The engine logs them at the item's level, not
 * at the level it is given, so the rules of this module need to know it. Undefined: no such item of mine.
 */
export function useItemShare(itemId: string | undefined): ShareLevel | undefined {
  const me = useMe();
  const items = useCareItems({ includeArchived: true });
  return useMemo(() => {
    if (!itemId) return undefined;
    const item = items.find((i) => i.id === itemId || i.prevIds?.includes(itemId));
    if (!item) return undefined;
    if (item.owner === 'raft') return item.acceptedBy?.includes(me.id) ? 'full' : undefined;
    if (item.owner !== me.id) return undefined;
    if (item.mode === 'mine') return 'me';
    return item.mode === 'mine-flagged' && item.share !== 'full' ? 'sky' : 'full';
  }, [items, itemId, me.id]);
}

/**
 * `logCare`, for a session that really happened. A care item that is already done for the day refuses another
 * entry; the session still counts, just not toward that item.
 */
export async function logSession(input: CareInput, plainRef: string): Promise<CareResult> {
  try {
    return await logCare(input);
  } catch (error) {
    if (error instanceof CoveError && error.code === 'done-for-today' && input.refId !== plainRef) return logCare({ ...input, refId: plainRef });
    throw error;
  }
}

/** Trying again later can never help with input the engine calls invalid. */
export function isHopeless(error: unknown): boolean {
  return error instanceof CoveError && error.code === 'invalid';
}
