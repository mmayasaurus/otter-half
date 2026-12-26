// Each partner's own notes about a session: what was watched, stamped, pinned and finished (spec 5.2).
import { useCallback, useMemo } from 'react';
import { db, useCollection, useDoc, useMe, usePartner } from '@/core/sdk';
import type { Json } from '@/core/sdk';
import { VIEWS } from '../config';
import type { ViewDoc } from '../logic/types';

export interface SessionNotes {
  loading: boolean;
  mine: ViewDoc;
  /** What my partner put on the story list. */
  theirLater: readonly number[];
  patch: (p: Partial<ViewDoc>) => Promise<void>;
}

const NOTHING: ViewDoc = {};
const NONE: readonly number[] = [];
const viewId = (sessionId: string, member: string): string => `${sessionId}.${member}`;

export function useSessionNotes(sessionId: string): SessionNotes {
  const me = useMe();
  const partner = usePartner();
  const id = viewId(sessionId, me.id);
  const { data, loading } = useDoc<ViewDoc>(VIEWS, id);
  const { data: theirs } = useDoc<ViewDoc>(VIEWS, viewId(sessionId, partner?.id ?? '-'));
  const patch = useCallback(async (p: Partial<ViewDoc>) => { await db.merge(VIEWS, id, p as Json); }, [id]);
  return useMemo(() => ({ loading: loading && !data, mine: data ?? NOTHING, theirLater: theirs?.later ?? NONE, patch }), [loading, data, theirs, patch]);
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
