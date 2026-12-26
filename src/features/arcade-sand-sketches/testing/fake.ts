// An in-memory '@/core/sdk' for this module's screen tests: one store on "the server", and one phone that can be
// handed to either of us or cut off from it. The services and the kits on top of it are the real ones.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { vi } from 'vitest';
import type { Json } from '@/core/sdk';

type Obj = { [key: string]: Json };
type Opts = { private?: boolean; ifRev?: number };
interface Row {
  coll: string; id: string; data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
  private: boolean; pending: boolean; locked: boolean;
}

const otter = { fur: 'river', eyes: 'round' };
export const A = { id: 'memberA', name: 'Robin', color: '#2a9d8f', otter, joinedAt: 1 };
export const B = { id: 'memberB', name: 'Sam', color: '#e4572e', otter, joinedAt: 2 };

class OfflineError extends Error {}
class ConflictError extends Error {}
class ApiError extends Error {}

const fresh = () => ({ clock: Date.UTC(2026, 4, 1, 12), ids: 0, me: A, paired: true, online: true, partner: { online: false, at: null as string | null, lastSeen: null as number | null, state: {} as Obj } });
let world = fresh();
const rows = new Map<string, Row>();
const lists = new Map<string, Row[]>();
const watchers = new Set<() => void>();
const rooms = new Map<string, Set<(msg: Json, from: string) => void>>();

const sessionNow = () => ({
  status: 'ready', me: world.me, partner: world.paired ? (world.me === A ? B : A) : null,
  space: { id: 'raft', name: '', createdAt: 1, members: world.paired ? [A, B] : [A] },
});
let session = sessionNow();
let connection = { online: true, syncing: false, pendingWrites: 0 };

const tell = (): void => { lists.clear(); [...watchers].forEach((fn) => fn()); };
const watch = (fn: () => void): (() => void) => { watchers.add(fn); return () => { watchers.delete(fn); }; };
const isObj = (v: Json | undefined): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function merged(old: Json | undefined, patch: Json): Json {
  if (!isObj(patch)) return patch;
  const out: Obj = isObj(old) ? { ...old } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k]; else out[k] = merged(out[k], v);
  }
  return out;
}
const mine = (r: Row): boolean => !r.private || r.createdBy === world.me.id;
const get = (coll: string, id: string): Row | undefined => { const r = rows.get(`${coll}/${id}`); return r && mine(r) ? r : undefined; };
const list = (coll: string): Row[] => {
  let found = lists.get(coll);
  if (!found) lists.set(coll, found = [...rows.values()].filter((r) => r.coll === coll && mine(r)));
  return found;
};
function put(coll: string, id: string, data: Json, opts?: Opts): Row {
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(id)) throw new Error(`bad document id ${id}`);
  const old = rows.get(`${coll}/${id}`);
  const row: Row = {
    coll, id, data: structuredClone(data), rev: (old?.rev ?? 0) + 1, createdAt: old?.createdAt ?? world.clock, createdBy: old?.createdBy ?? world.me.id,
    updatedAt: world.clock, updatedBy: world.me.id, private: old?.private ?? opts?.private === true, pending: false, locked: false,
  };
  rows.set(`${coll}/${id}`, row);
  return row;
}
function guard(coll: string, id: string, opts?: Opts): void {
  if (opts?.ifRev === undefined) return;
  if (!world.online) throw new OfflineError('offline');
  if ((rows.get(`${coll}/${id}`)?.rev ?? 0) !== opts.ifRev) throw new ConflictError('changed');
}
const db = {
  get, list, load: async (): Promise<void> => undefined, isLoading: () => false, subscribe: (_coll: string, fn: () => void) => watch(fn),
  async set(coll: string, id: string, data: Json, opts?: Opts) { guard(coll, id, opts); const r = put(coll, id, data, opts); tell(); return r; },
  async merge(coll: string, id: string, patch: Json, opts?: Opts) { guard(coll, id, opts); const r = put(coll, id, merged(rows.get(`${coll}/${id}`)?.data, patch), opts); tell(); return r; },
  async inc(coll: string, id: string, field: string, by: number) {
    const old = rows.get(`${coll}/${id}`)?.data;
    const r = put(coll, id, merged(old, { [field]: Number((isObj(old) && old[field]) || 0) + by }));
    tell();
    return r;
  },
  async del(coll: string, id: string, opts?: Opts) { guard(coll, id, opts); rows.delete(`${coll}/${id}`); tell(); },
  /** Like the real one: it needs the server, and returning undefined deletes. */
  async update(coll: string, id: string, fn: (cur: Json | undefined) => Json | undefined) {
    await Promise.resolve();
    if (!world.online) throw new OfflineError('offline');
    const old = rows.get(`${coll}/${id}`)?.data;
    const next = fn(old && structuredClone(old));
    if (next === undefined) rows.delete(`${coll}/${id}`); else put(coll, id, next);
    tell();
    return get(coll, id);
  },
  async batch(ops: Array<{ op: 'set' | 'merge' | 'inc' | 'del'; coll: string; id: string; data?: Json; patch?: Json; field?: string; by?: number; opts?: Opts }>) {
    for (const o of ops) guard(o.coll, o.id, o.opts);
    for (const o of ops) {
      if (o.op === 'set') await db.set(o.coll, o.id, o.data!, { private: o.opts?.private });
      else if (o.op === 'merge') await db.merge(o.coll, o.id, o.patch!, { private: o.opts?.private });
      else if (o.op === 'inc') await db.inc(o.coll, o.id, o.field!, o.by!);
      else await db.del(o.coll, o.id);
    }
  },
};
const sent = vi.fn<(room: string, msg: Json) => void>();
const setPresence = vi.fn<(state: Obj) => void>();
const channel = (name: string) => ({
  send: (msg: Json) => sent(name, msg),
  on(fn: (msg: Json, from: string) => void) {
    const room = rooms.get(name) ?? new Set();
    rooms.set(name, room.add(fn));
    return () => { room.delete(fn); };
  },
});
const use = <T,>(read: () => T): T => useSyncExternalStore(watch, read, read);

export const sdk = {
  db, channel, setPresence, OfflineError, ConflictError, ApiError, LIMITS: { batchOps: 100 },
  now: () => world.clock, newId: () => `id${String(++world.ids).padStart(5, '0')}`,
  session: { get: () => session, subscribe: watch }, onSyncError: () => () => undefined,
  useCollection: (coll: string) => ({ docs: use(() => list(coll)), loading: false }),
  useDoc(coll: string, id: string | null) { const doc = use(() => (id ? get(coll, id) : undefined)); return { doc, data: doc?.data, loading: false }; },
  useSession: () => use(() => session), useMe: () => use(() => session.me), usePartner: () => use(() => session.partner),
  useSpace: () => use(() => session.space), useMembers: () => use(() => session.space.members),
  useConnection: () => use(() => connection), usePresence: () => use(() => world.partner),
  useChannel(name: string, handler: (msg: Json, from: string) => void) {
    const latest = useRef(handler);
    useEffect(() => { latest.current = handler; });
    useEffect(() => channel(name).on((msg, from) => latest.current(msg, from)), [name]);
    return useCallback((msg: Json) => channel(name).send(msg), [name]);
  },
};

export const fake = {
  sent, setPresence,
  reset({ solo = false } = {}): void {
    rows.clear();
    world = { ...fresh(), paired: !solo };
    session = sessionNow();
    connection = { ...connection, online: true };
    sent.mockClear();
    setPresence.mockClear();
    tell();
  },
  hold(who: typeof A): void { world.me = who; session = sessionNow(); tell(); },
  online(online: boolean): void { world.online = online; connection = { ...connection, online }; tell(); },
  partnerIs(state: Obj | null): void { world.partner = { ...world.partner, online: state !== null, state: state ?? {} }; tell(); },
  hear(room: string, msg: Json): void { rooms.get(room)?.forEach((fn) => fn(msg, session.partner?.id ?? '')); },
  row: (coll: string, id: string): Obj | undefined => rows.get(`${coll}/${id}`)?.data as Obj | undefined,
  all: (prefix: string): Row[] => [...rows.values()].filter((r) => r.coll.startsWith(prefix)),
};
