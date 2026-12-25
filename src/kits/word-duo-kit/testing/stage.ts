// Puts the kit's hooks on top of one fake phone. A test mocks the SDK with it:
//   vi.mock('@/core/sdk', async (original) => ({ ...(await original<object>()), ...(await import('../testing/stage')).fakeSdk }));
//   stage.phone = pair().robin;
import { useMemo, useSyncExternalStore } from 'react';
import type { Doc } from '@/core/sdk';
import type { FakePhone } from './fake-io';

export const stage: { phone: FakePhone } = { phone: null as unknown as FakePhone };

let version = 0;

/** Re-render on every change of the phone on stage. */
function useChanges(): number {
  return useSyncExternalStore(
    (cb) => stage.phone.db.subscribe('*', () => {
      version += 1;
      cb();
    }),
    () => version,
  );
}

/** Nobody is signed in until a phone is on stage (modules that look while they load must see that). */
function sessionNow() {
  const phone = stage.phone as FakePhone | null;
  if (!phone) return { status: 'anonymous' as const, me: null, partner: null, space: null };
  return { status: 'ready' as const, me: phone.me, partner: phone.partner, space: { id: phone.spaceId } };
}

export const fakeSdk = {
  now: () => stage.phone.now(),
  newId: () => stage.phone.newId(),
  session: { get: sessionNow, subscribe: () => () => undefined },
  db: new Proxy({}, { get: (_, name) => Reflect.get(stage.phone.db, name) as unknown }),
  useSession: () => {
    const v = useChanges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    return useMemo(sessionNow, [v]);
  },
  useConnection: () => {
    useChanges();
    return { online: stage.phone.isOnline, syncing: false, pendingWrites: 0 };
  },
  useCollection: (coll: string) => {
    const v = useChanges();
    // eslint-disable-next-line react-hooks/exhaustive-deps
    const docs = useMemo(() => stage.phone.db.list<unknown>(coll), [coll, v]);
    return { docs, loading: false };
  },
  useDoc: (coll: string, id: string | null) => {
    useChanges();
    const doc = id === null ? undefined : (stage.phone.db.get<unknown>(coll, id) as Doc | undefined);
    return { doc, data: doc?.data as unknown, loading: false };
  },
};
