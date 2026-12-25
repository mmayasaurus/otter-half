// React bindings for the data layer. Every hook is a thin useSyncExternalStore over the stores in
// ./runtime, so results keep their identity until the underlying data really changes.
import { useCallback, useEffect, useMemo, useRef, useSyncExternalStore } from 'react';
import { channel, connection, db, presence, session } from './runtime';
import type { ConnectionState, Doc, Json, Member, Presence, Session, Space } from './types';

const EMPTY_DOCS: Doc[] = [];
const noopSubscribe = (): (() => void) => () => {};

/** Live documents of a collection, ordered by id. `docs` keeps its identity until the collection changes. */
export function useCollection<T = any>(coll: string): { docs: Doc<T>[]; loading: boolean } {
  const subscribe = useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]);
  const docs = useSyncExternalStore(subscribe, () => db.list<T>(coll), () => EMPTY_DOCS as Doc<T>[]);
  const loading = useSyncExternalStore(subscribe, () => db.isLoading(coll), () => true);
  useEffect(() => {
    void db.load(coll).catch(() => {});
  }, [coll]);
  return useMemo(() => ({ docs, loading }), [docs, loading]);
}

/** One live document. Pass null/undefined as the id to subscribe to nothing. */
export function useDoc<T = any>(
  coll: string,
  id: string | null | undefined,
): { doc: Doc<T> | undefined; data: T | undefined; loading: boolean } {
  const subscribe = useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]);
  const doc = useSyncExternalStore(subscribe, () => (id ? db.get<T>(coll, id) : undefined), () => undefined);
  const loading = useSyncExternalStore(subscribe, () => db.isLoading(coll), () => true);
  useEffect(() => {
    void db.load(coll).catch(() => {});
  }, [coll]);
  return useMemo(
    () => ({ doc, data: doc && !doc.locked ? doc.data : undefined, loading: id ? loading : false }),
    [doc, loading, id],
  );
}

export function useSession(): Session {
  return useSyncExternalStore(session.subscribe, session.get, session.get);
}

/** The signed-in member. Safe inside any feature (features render only when the session is ready). */
export function useMe(): Member {
  const { me } = useSession();
  if (!me) throw new Error('useMe() needs a ready session — it can only be used inside the signed-in app');
  return me;
}

/** The other partner, or null until they have joined. */
export function usePartner(): Member | null {
  return useSession().partner;
}

/** Both members, me first. */
export function useMembers(): Member[] {
  const { me, partner } = useSession();
  return useMemo(() => (me ? (partner ? [me, partner] : [me]) : []), [me, partner]);
}

export function useSpace(): Space {
  const { space } = useSession();
  if (!space) throw new Error('useSpace() needs a ready session — it can only be used inside the signed-in app');
  return space;
}

export function useConnection(): ConnectionState {
  return useSyncExternalStore(connection.subscribe, connection.get, connection.get);
}

/** The partner's presence: online, where in the app, and their small ephemeral state. */
export function usePresence(): Presence {
  return useSyncExternalStore(presence.subscribe, presence.get, presence.get);
}

/**
 * Subscribes to an ephemeral channel for the lifetime of the component and returns a stable send().
 * The handler may change between renders without re-subscribing.
 */
export function useChannel<T = Json>(name: string, handler: (msg: T, fromMemberId: string) => void): (msg: T) => void {
  const latest = useRef(handler);
  useEffect(() => {
    latest.current = handler;
  });
  useEffect(() => channel<T>(name).on((msg, from) => latest.current(msg, from)), [name]);
  return useCallback((msg: T) => channel<T>(name).send(msg), [name]);
}

export { noopSubscribe as _noopSubscribe };
