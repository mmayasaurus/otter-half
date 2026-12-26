// The kit's only door to the platform (spec 11.3). Stores talk to a TablePort; the real one is built here from the
// SDK and the services, and fixtures/fakePort.ts implements the same interface for two phones inside a test.
import { useCallback, useEffect, useSyncExternalStore } from 'react';
import {
  ConflictError, OfflineError, channel, connection, db, newId, now, session, setPresence, usePresence,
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
  /** For showing: false once the connection is known to be gone. The first seconds of connecting still count as online. */
  online(): boolean;
  /** The server can be heard right now: what the cache says is current. For decisions that must not rest on old data. */
  connected(): boolean;
  /** False only when a write cannot get through at all; while the connection is still opening, writes simply wait for it. */
  reachable(): boolean;
  partnerPresence(): { online: boolean; state: Record<string, unknown> };
  /** Calls back when a member, the connection or the partner's presence changes. */
  subscribeEnv(cb: () => void): () => void;
  now(): ServerTime;
  newId(): string;
  get<T>(coll: string, id: string): Doc<T> | undefined;
  list<T>(coll: string): Doc<T>[];
  isLoading(coll: string): boolean;
  load(coll: string): Promise<unknown>;
  /** Asks the server now. False when it did not answer. */
  refresh(coll: string): Promise<boolean>;
  subscribe(coll: string, cb: () => void): () => void;
  /** All or nothing. Rejects when an `ifRev` does not match or the server cannot be reached for one. */
  batch(ops: BatchOp[]): Promise<unknown>;
  set(coll: string, id: string, data: unknown, opts?: { private?: boolean }): Promise<unknown>;
  merge(coll: string, id: string, patch: unknown, opts?: { private?: boolean }): Promise<unknown>;
  notifyPartner(n: PortNotice): Promise<unknown>;
  /** Withdraws an item from both inboxes, or from mine only. */
  clearNotice(key: string, who?: 'me'): Promise<unknown>;
  grant(p: Payout): Promise<unknown>;
  /** Resolves false when a play with this key had been counted before. */
  recordStats(s: StatLine): Promise<boolean>;
  post(p: { feature: ModuleId; key: string; text: string; link: string }): Promise<unknown>;
  setPresence(state: Record<string, unknown>): void;
  channel(name: string): { send(msg: unknown): void; on(cb: (msg: unknown, from: MemberId) => void): () => void };
  link(game: ModuleId, sub: string): string;
  today(): string;
  isConflict(err: unknown): boolean;
  isOffline(err: unknown): boolean;
}

export const setOp = (coll: string, id: string, data: unknown, opts?: { ifRev?: number }): BatchOp => ({
  op: 'set', coll, id, data: data as Json, ...(opts ? { opts } : {}),
});
export const delOp = (coll: string, id: string): BatchOp => ({ op: 'del', coll, id });

// ---- the real port -----------------------------------------------------------------------------------------

/** A connection that has been opening for longer than this is shown as offline. */
const CONNECT_GRACE_MS = 4000;

// The SDK publishes the partner's presence through a hook only; usePortEnv() below copies it here.
const live: { partner: { online: boolean; state: Record<string, unknown> } } = { partner: { online: false, state: {} } };
const envListeners = new Set<() => void>();
const ring = (): void => {
  for (const cb of [...envListeners]) cb();
};

const phoneOffline = (): boolean => typeof navigator !== 'undefined' && navigator.onLine === false;

/** Follows the SDK's connection and tells "still opening" from "gone". */
function watchConnection(): { open(): boolean; shown(): boolean } {
  let open = connection.get().online;
  let gone = false;
  let timer: ReturnType<typeof setTimeout> | null = null;
  const arm = (): void => {
    if (timer) clearTimeout(timer);
    timer = open
      ? null
      : setTimeout(() => {
          gone = true;
          ring();
        }, CONNECT_GRACE_MS);
  };
  arm();
  connection.subscribe(() => {
    const now = connection.get().online;
    if (now === open) return;
    open = now;
    gone = false;
    arm();
    ring();
  });
  return { open: () => open, shown: () => open || (!gone && !phoneOffline()) };
}

const NOBODY: readonly Member[] = [];

function createRealPort(): TablePort {
  const line = watchConnection();
  return {
    me: () => session.get().me,
    partner: () => session.get().partner,
    members: () => session.get().space?.members ?? NOBODY,
    online: line.shown,
    connected: line.open,
    reachable: () => line.open() || !phoneOffline(),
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
    refresh: (coll) => db.refresh(coll),
    subscribe: (coll, cb) => db.subscribe(coll, cb),
    batch: (ops) => db.batch(ops),
    set: (coll, id, data, opts) => db.set(coll, id, data as Json, opts),
    merge: (coll, id, patch, opts) => db.merge(coll, id, patch as Json, opts),
    notifyPartner: (n) => notify.partner(n),
    clearNotice: (key, who) => notify.clear(key, who ? { who } : {}),
    grant: (p) => rewards.grant(p),
    recordStats: ({ feature, ...rec }) => stats.record(feature, rec),
    post: (p) => activity.post({ ...p, together: true }),
    setPresence: (state) => setPresence(state as Record<string, Json>),
    channel: (name) => channel<Json>(name) as ReturnType<TablePort['channel']>,
    link,
    today: () => day.today(),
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

/** Keeps the partner's presence in the port up to date. Every session hook calls this. */
export function usePortEnv(): void {
  const partner = usePresence();
  useEffect(() => {
    if (live.partner.online === partner.online && live.partner.state === partner.state) return;
    live.partner = { online: partner.online, state: partner.state };
    ring();
  }, [partner.online, partner.state]);
}

/** Can the server be heard right now? */
export function useConnected(): boolean {
  const port = getPort();
  const subscribe = useCallback((cb: () => void) => port.subscribeEnv(cb), [port]);
  return useSyncExternalStore(subscribe, () => port.connected());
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
