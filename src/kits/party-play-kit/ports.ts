// The only file that touches the platform. Everything else talks to this interface, so a changed platform call is
// fixed in one place and the tests can run two whole phones in memory (testing/fakeRaft.ts).
import { useCallback, useEffect, useMemo, useState } from 'react';
import { go, link, matchPath, useNav } from '@/core/nav';
import { useFeatures } from '@/core/registry';
import {
  channel, db, newId, now, session, useChannel, useCollection, useConnection, useDoc, usePresence, useSession,
} from '@/core/sdk';
import type { BatchOp, Doc, Json, WriteOpts } from '@/core/sdk';
import { activity, day, notify, rewards, stats } from '@/core/services';
import type { ActivityPost, NotifyOptions, PlayRecord } from '@/core/services';
import type { MemberId } from './types';

export { ConflictError, OfflineError } from '@/core/sdk';
export type { ActivityPost, BatchOp, Doc, Json, NotifyOptions, PlayRecord, WriteOpts };

export interface Identity { me: MemberId | null; partner: MemberId | null }
export interface Whereabouts { online: boolean; at: string | null }
export interface GrantOrder { feature: string; reason: string; shells?: number; pearls?: number; xp?: number; key: string }
export interface GrantAnswer { shells: number; pearls: number; xp: number; duplicate: boolean; capped: boolean }
export interface InstalledFeature { id: string; icon: string; status: string }

export interface DocsPort {
  get<T>(coll: string, id: string): Doc<T> | undefined;
  list<T>(coll: string): Doc<T>[];
  isLoading(coll: string): boolean;
  load(coll: string): Promise<void>;
  subscribe(coll: string, cb: () => void): () => void;
  set<T>(coll: string, id: string, data: T, opts?: WriteOpts): Promise<Doc<T>>;
  merge<T>(coll: string, id: string, patch: unknown, opts?: WriteOpts): Promise<Doc<T>>;
  del(coll: string, id: string, opts?: WriteOpts): Promise<void>;
  update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined): Promise<Doc<T> | undefined>;
  batch(ops: BatchOp[]): Promise<void>;
}

export interface Ports {
  docs: DocsPort;
  now(): number;
  newId(): string;
  today(): string;
  identity(): Identity;
  grant(order: GrantOrder): Promise<GrantAnswer>;
  notifyPartner(opts: NotifyOptions): Promise<string | null>;
  clearNotice(key: string): Promise<void>;
  post(item: ActivityPost): Promise<string | null>;
  recordPlay(feature: string, rec: PlayRecord): Promise<boolean>;
  link(moduleId: string, sub?: string): string;
  go(path: string, opts?: { replace?: boolean }): void;
  hooks: {
    useIdentity(): Identity;
    useOnline(): boolean;
    /** The partner's whereabouts. */
    useWhereabouts(): Whereabouts;
    useCollection<T>(coll: string): { docs: Doc<T>[]; loading: boolean };
    useDoc<T>(coll: string, id: string | null | undefined): { doc: Doc<T> | undefined; loading: boolean };
    /** False until the server (or, offline, the cache) has been asked once: tells "not here yet" from "not there". */
    useSettled(coll: string): boolean;
    useChannel<T>(name: string, handler: (msg: T, from: MemberId) => void): (msg: T) => void;
    /** The path inside the current feature. */
    usePath(): string;
    useInstalled(): { features: readonly InstalledFeature[]; loading: boolean };
  };
}

export { matchPath };

/** Hooks shared by the real binding and the fake one. */
export function useSettledWith(docs: DocsPort, coll: string): boolean {
  const [settled, setSettled] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    const done = (): void => { if (alive) setSettled(coll); };
    docs.load(coll).then(done, done);
    return () => { alive = false; };
  }, [docs, coll]);
  return settled === coll;
}

const realPorts: Ports = {
  docs: db,
  now,
  newId,
  today: () => day.today(),
  identity: () => {
    const s = session.get();
    return { me: s.me?.id ?? null, partner: s.partner?.id ?? null };
  },
  grant: (order) => rewards.grant(order),
  notifyPartner: (opts) => notify.partner(opts),
  clearNotice: (key) => notify.clear(key),
  post: (item) => activity.post(item),
  recordPlay: (feature, rec) => stats.record(feature, rec),
  link,
  go,
  hooks: {
    useIdentity() {
      const s = useSession();
      const me = s.me?.id ?? null;
      const partner = s.partner?.id ?? null;
      return useMemo(() => ({ me, partner }), [me, partner]);
    },
    useOnline: () => useConnection().online,
    useWhereabouts() {
      const { online, at } = usePresence();
      return useMemo(() => ({ online, at }), [online, at]);
    },
    useCollection,
    useDoc,
    useSettled(coll) {
      const settled = useSettledWith(db, coll);
      const { syncing } = useConnection();
      return settled && !syncing;
    },
    useChannel<T>(name: string, handler: (msg: T, from: MemberId) => void) {
      useChannel<Json>(name, (msg, from) => handler(msg as T, from));
      return useCallback((msg: T) => channel<T>(name).send(msg), [name]);
    },
    usePath: () => useNav().path,
    useInstalled: useFeatures,
  },
};

let current: Ports = realPorts;
export function getPorts(): Ports {
  return current;
}
/** Tests only: swap the platform for a fake one. Call without arguments to restore. */
export function setPorts(next: Ports = realPorts): void {
  current = next;
}
