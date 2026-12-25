// My own notes about a session: did I finish it, what did I stamp, what is on the list (spec 5.2).
import { useCallback, useMemo } from 'react';
import { db, useCollection, useDoc, useMe } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { VIEWS } from '../config';
import type { ViewDoc } from '../logic/types';

export interface MyView { loading: boolean; doc: ViewDoc; patch: (p: Partial<ViewDoc>) => Promise<void> }

const NOTHING: ViewDoc = {};

export function useMyView(sessionId: string): MyView {
  const me = useMe();
  const id = `${sessionId}.${me.id}`;
  const { data, loading } = useDoc<ViewDoc>(VIEWS, id);
  const patch = useCallback(async (p: Partial<ViewDoc>) => { await db.merge(VIEWS, id, p as Json); }, [id]);
  return useMemo(() => ({ loading: loading && !data, doc: data ?? NOTHING, patch }), [loading, data, patch]);
}

/** Every view document of mine, by session id. */
export function useMyViews(): { loading: boolean; bySession: ReadonlyMap<string, ViewDoc> } {
  const me = useMe();
  const { docs, loading } = useCollection<ViewDoc>(VIEWS);
  return useMemo(() => {
    const mine = docs.filter((d) => d.id.endsWith(`.${me.id}`));
    return { loading, bySession: new Map(mine.map((d) => [d.id.slice(0, -(me.id.length + 1)), d.data])) };
  }, [docs, loading, me.id]);
}
