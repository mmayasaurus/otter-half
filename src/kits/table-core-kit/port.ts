// The kit's only door to the platform (spec 11.3). Stores talk to a TablePort; the real one is built here from the
// SDK and the services, and fixtures/fakePort.ts implements the same interface for two phones inside a test.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  ConflictError, OfflineError, channel, db, newId, now, session, setPresence, useConnection, usePresence,
} from '@/core/sdk';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';
import { activity, day, notify, rewards, stats } from '@/core/services';
import { link } from '@/core/nav';
import type { Payout, StatLine } from './results.logic';
import type { MemberId, ModuleId, ServerTime } from './types';

export type { BatchOp, Doc, Member };

export interface PortNotice {
  feature: ModuleId;
  kind: 'turn' | 'info';
  key: string;
  link: string;
  title: string;
  body?: string;
}

export interface TablePort {
  me(): Member | null;
  partner(): Member | null;
  members(): readonly Member[];
  online(): boolean;
  partnerPresence(): { online: boolean; state: Record<string, unknown> };
  /** Calls back when a member, the connection or the partner's presence changes. */
  subscribeEnv(cb: () => void): () => void;
  now(): ServerTime;
  newId(): string;
  get<T>(coll: string, id: string): Doc<T> | undefined;
  list<T>(coll: string): Doc<T>[];
  isLoading(coll: string): boolean;
  load(coll: string): Promise<unknown>;
  subscribe(coll: string, cb: () => void): () => void;
  /** All or nothing. Rejects when an `ifRev` does not match or the server cannot be reached for one. */
  batch(ops: BatchOp[]): Promise<unknown>;
  set(coll: string, id: string, data: unknown, opts?: { private?: boolean }): Promise<unknown>;
  merge(coll: string, id: string, patch: unknown, opts?: { private?: boolean }): Promise<unknown>;
  notifyPartner(n: PortNotice): Promise<unknown>;
  clearNotice(key: string): Promise<unknown>;
  grant(p: Payout): Promise<unknown>;
  recordStats(s: StatLine): Promise<unknown>;
  post(p: { feature: ModuleId; key: string; text: string; link: string }): Promise<unknown>;
  setPresence(state: Record<string, unknown>): void;
  channel(name: string): { send(msg: unknown): void; on(cb: (msg: unknown, from: MemberId) => void): () => void };
  link(game: ModuleId, sub: string): string;
  today(): string;
  dayKey(at: ServerTime): string;
  isConflict(err: unknown): boolean;
  isOffline(err: unknown): boolean;
}

export const setOp = (coll: string, id: string, data: unknown, opts?: { ifRev?: number }): BatchOp => ({
  op: 'set', coll, id, data: data as Json, ...(opts ? { opts } : {}),
});
export const delOp = (coll: string, id: string): BatchOp => ({ op: 'del', coll, id });

// ---- the real port -----------------------------------------------------------------------------------------

// The SDK publishes connection and presence through hooks only; usePortEnv() below copies them here.
interface Live {
  online: boolean | null;
  partner: { online: boolean; state: Record<string, unknown> };
}
const live: Live = { online: null, partner: { online: false, state: {} } };
const envListeners = new Set<() => void>();

const NOBODY: readonly Member[] = [];

function createRealPort(): TablePort {
  return {
    me: () => session.get().me,
    partner: () => session.get().partner,
    members: () => session.get().space?.members ?? NOBODY,
    online: () => live.online !== false,
    partnerPresence: () => live.partner,
    subscribeEnv(cb) {
      envListeners.add(cb);
      const off = session.subscribe(cb);
      return () => {
        envListeners.delete(cb);
        off();
      };
    },
    now, newId,
    get: <T,>(coll: string, id: string) => db.get<T>(coll, id),
    list: <T,>(coll: string) => db.list<T>(coll),
    isLoading: (coll) => db.isLoading(coll),
    load: (coll) => db.load(coll),
    subscribe: (coll, cb) => db.subscribe(coll, cb),
    batch: (ops) => db.batch(ops),
    set: (coll, id, data, opts) => db.set(coll, id, data as Json, opts),
    merge: (coll, id, patch, opts) => db.merge(coll, id, patch as Json, opts),
    notifyPartner: (n) => notify.partner(n),
    clearNotice: (key) => notify.clear(key),
    grant: (p) => rewards.grant(p),
    recordStats: ({ feature, ...rec }) => stats.record(feature, rec),
    post: (p) => activity.post({ ...p, together: true }),
    setPresence: (state) => setPresence(state as Record<string, Json>),
    channel: (name) => channel<Json>(name) as ReturnType<TablePort['channel']>,
    link,
    today: () => day.today(),
    dayKey: (at) => day.key(at),
    isConflict: (err) => err instanceof ConflictError,
    isOffline: (err) => err instanceof OfflineError,
  };
}

let current: TablePort | null = null;

export function getPort(): TablePort {
  current ??= createRealPort();
  return current;
}

/** Tests only: run the hooks against another port. Pass null to go back to the real one. */
export function setPortForTests(port: TablePort | null): void {
  current = port;
}

/** Keeps the port's connection and presence up to date. Every hook of the kit that needs them calls this. */
export function usePortEnv(): void {
  const { online } = useConnection();
  const partner = usePresence();
  useEffect(() => {
    if (live.online === online && live.partner.online === partner.online && live.partner.state === partner.state) return;
    live.online = online;
    live.partner = { online: partner.online, state: partner.state };
    for (const cb of [...envListeners]) cb();
  }, [online, partner.online, partner.state]);
}

/** A live collection through the port. */
export function usePortCollection<T>(coll: string): { docs: Doc<T>[]; loading: boolean } {
  const port = getPort();
  const subscribe = useCallback((cb: () => void) => port.subscribe(coll, cb), [port, coll]);
  const docs = useSyncExternalStore(subscribe, () => port.list<T>(coll));
  const loading = useSyncExternalStore(subscribe, () => port.isLoading(coll));
  useEffect(() => {
    port.load(coll).catch((err: unknown) => console.error('[table] could not load', coll, err));
  }, [port, coll]);
  return { docs, loading };
}

/** The signed-in member's id, or null. */
export function useMyId(): MemberId | null {
  const port = getPort();
  const subscribe = useCallback((cb: () => void) => port.subscribeEnv(cb), [port]);
  return useSyncExternalStore(subscribe, () => port.me()?.id ?? null);
}
