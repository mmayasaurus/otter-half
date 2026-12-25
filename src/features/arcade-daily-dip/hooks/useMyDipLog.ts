import { useCallback, useMemo } from 'react';
import { db, useDoc, useMe } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { useToday } from '@/core/services';
import type { Seen } from '../logic/dipState';
import { hasWaved, markSeenPatch, markWavedPatch, seenLevel } from '../logic/log';
import type { DipLogPatch, MyDipLog } from '../logic/log';

const LOG = 'arcade-daily-dip.log';

export interface DipLogApi {
  loading: boolean;
  seenOf(raftDay: string): Seen;
  wavedOn(raftDay: string): boolean;
  /** Returns true when this raised the day's level. */
  markSeen(raftDay: string, level: 'solo' | 'pair'): boolean;
  markWaved(raftDay: string): void;
}

/** My private log of opened reveals and sent waves. The partner never sees that it exists. */
export function useMyDipLog(): DipLogApi {
  const { id } = useMe();
  const today = useToday();
  const { data, loading } = useDoc<MyDipLog>(LOG, id);

  const write = useCallback((patch: DipLogPatch) => {
    db.merge(LOG, id, patch as unknown as Json, { private: true }).catch((error: unknown) => {
      console.warn('[daily-dip] could not save the dip log', error);
    });
  }, [id]);
  // Reads the cache at call time, so two marks in a row never work from the same stale render.
  const current = useCallback(() => db.get<MyDipLog>(LOG, id)?.data ?? undefined, [id]);

  return useMemo(() => ({
    loading,
    seenOf: (raftDay) => seenLevel(data, raftDay, today),
    wavedOn: (raftDay) => hasWaved(data, raftDay),
    markSeen: (raftDay, level) => {
      const patch = markSeenPatch(current(), raftDay, level, today);
      if (patch) write(patch);
      return patch !== undefined;
    },
    markWaved: (raftDay) => {
      const patch = markWavedPatch(current(), raftDay, today);
      if (patch) write(patch);
    },
  }), [data, loading, today, write, current]);
}
