// My own notes: what I finished and stamped in a round, which tales I have seen in a set (spec 5.2). Only I write them.
import { useCallback, useMemo } from 'react';
import { db, useCollection, useDoc, useMe } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { TAILVIEWS, VIEWS } from '../config';
import type { TailView, ViewDoc } from '../logic/types';

export interface MyView { loading: boolean; doc: ViewDoc; patch: (p: Partial<ViewDoc>) => Promise<void> }
export interface MyTailView { loading: boolean; doc: TailView; patch: (p: Partial<TailView>) => Promise<void> }

const NOTHING: ViewDoc = {};
const UNSEEN: TailView = { seen: [] };

function useOwn<T extends object>(coll: string, thing: string, empty: T): { loading: boolean; doc: T; patch: (p: Partial<T>) => Promise<void> } {
  const me = useMe();
  const id = `${thing}.${me.id}`;
  const { data, loading } = useDoc<T>(coll, id);
  const patch = useCallback(async (p: Partial<T>) => { await db.merge(coll, id, p as Json); }, [coll, id]);
  return useMemo(() => ({ loading: loading && !data, doc: data ? { ...empty, ...data } : empty, patch }), [loading, data, empty, patch]);
}

function useOwnAll<T>(coll: string): { loading: boolean; byThing: ReadonlyMap<string, T> } {
  const me = useMe();
  const { docs, loading } = useCollection<T>(coll);
  return useMemo(() => {
    const mine = docs.filter((d) => d.id.endsWith(`.${me.id}`));
    return { loading, byThing: new Map(mine.map((d) => [d.id.slice(0, -(me.id.length + 1)), d.data])) };
  }, [docs, loading, me.id]);
}

export const useMyView = (sessionId: string): MyView => useOwn<ViewDoc>(VIEWS, sessionId, NOTHING);
export const useMyViews = (): { loading: boolean; byThing: ReadonlyMap<string, ViewDoc> } => useOwnAll<ViewDoc>(VIEWS);
export const useMyTailView = (matchId: string): MyTailView => useOwn<TailView>(TAILVIEWS, matchId, UNSEEN);
export const useMyTailViews = (): { loading: boolean; byThing: ReadonlyMap<string, TailView> } => useOwnAll<TailView>(TAILVIEWS);
