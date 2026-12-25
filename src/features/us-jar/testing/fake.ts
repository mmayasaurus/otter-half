// An in-memory '@/core/sdk' for this module's screen tests: one shared store, one phone that can be handed to
// either person. The services and the kit on top of it are the real ones.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { vi } from 'vitest';
import type { Json } from '@/core/sdk';

type Obj = { [key: string]: Json };
type Opts = { private?: boolean; ifRev?: number };
type Op =
  | { op: 'set'; coll: string; id: string; data: Json; opts?: Opts }
  | { op: 'merge'; coll: string; id: string; patch: Json; opts?: Opts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string };

const person = (id: string, name: string, joinedAt: number) => ({ id, name, color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt });
export const A = person('memberA', 'Robin', 1);
export const B = person('memberB', 'Sam', 2);
/** A Friday, noon UTC. */
export const NOON = Date.UTC(2026, 11, 25, 12);

const record = (op: Exclude<Op, { op: 'del' }>, data: Json, rev: number, at: number, by: string) => ({
  coll: op.coll, id: op.id, data, rev, createdAt: at, createdBy: by, updatedAt: at, updatedBy: by, private: 'opts' in op && op.opts?.private === true, pending: false, locked: false,
});
type Row = ReturnType<typeof record>;

const rows = new Map<string, Row>();
const cache = new Map<string, Row[]>();
const watchers = new Set<() => void>();
const rooms = new Map<string, Set<(msg: Json, from: string) => void>>();
const start = () => ({ clock: NOON, ids: 0, me: A, paired: true, link: { online: true, syncing: false, pendingWrites: 0 }, presence: { online: false, at: null as string | null, lastSeen: null as number | null, state: {} as Obj } });
let world = start();
const people = () => {
  const partner = world.paired ? (world.me === A ? B : A) : null;
  return { status: 'ready', me: world.me, partner, space: { id: 'raft', name: '', createdAt: 1, members: world.paired ? [A, B] : [A] } };
};
let session = people();

const tell = (): void => {
  cache.clear();
  watchers.forEach((fn) => fn());
};
const watch = (fn: () => void): (() => void) => {
  watchers.add(fn);
  return () => void watchers.delete(fn);
};
const isObj = (v: Json | undefined): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function patched(old: Json | undefined, patch: Json): Json {
  if (!isObj(patch)) return patch;
  const out: Obj = isObj(old) ? { ...old } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = patched(out[k], v);
  }
  return out;
}

async function batch(ops: Op[]): Promise<void> {
  for (const op of ops) {
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(op.id)) throw new Error(`bad document id ${op.id}`);
    const rev = rows.get(`${op.coll}/${op.id}`)?.rev ?? 0;
    if ('opts' in op && op.opts?.ifRev !== undefined && op.opts.ifRev !== rev) throw new ConflictError('changed');
  }
  for (const op of ops) {
    const key = `${op.coll}/${op.id}`;
    const old = rows.get(key);
    if (op.op === 'del') {
      rows.delete(key);
      continue;
    }
    const sum = op.op === 'inc' ? { [op.field]: Number((isObj(old?.data) && old.data[op.field]) || 0) + op.by } : {};
    const data = op.op === 'set' ? op.data : patched(old?.data, op.op === 'merge' ? op.patch : sum);
    const next = record(op, structuredClone(data), (old?.rev ?? 0) + 1, world.clock, world.me.id);
    rows.set(key, old ? { ...next, createdAt: old.createdAt, createdBy: old.createdBy, private: old.private } : next);
  }
  tell();
}
const mayRead = (r: Row): boolean => !r.private || r.createdBy === world.me.id;
const get = (coll: string, id: string): Row | undefined => {
  const r = rows.get(`${coll}/${id}`);
  return r && mayRead(r) ? r : undefined;
};
const list = (coll: string): Row[] => {
  const hit = cache.get(coll) ?? [...rows.values()].filter((r) => r.coll === coll && mayRead(r));
  cache.set(coll, hit);
  return hit;
};
const one = async (op: Op): Promise<Row | undefined> => {
  await batch([op]);
  return get(op.coll, op.id);
};

class ConflictError extends Error {}
class OfflineError extends Error {}
class ApiError extends Error {}

const sent = vi.fn<(room: string, msg: Json) => void>();
const setPresence = vi.fn<(state: Obj) => void>();
const channel = (name: string) => ({
  send: (msg: Json) => sent(name, msg),
  on(fn: (msg: Json, from: string) => void) {
    const room = rooms.get(name) ?? new Set();
    rooms.set(name, room.add(fn));
    return () => void room.delete(fn);
  },
});
const use = <T,>(read: () => T): T => useSyncExternalStore(watch, read, read);

export const sdk = {
  db: {
    get, list, batch, load: async (): Promise<void> => undefined, isLoading: () => false,
    set: (coll: string, id: string, data: Json, opts?: Opts) => one({ op: 'set', coll, id, data, opts }),
    merge: (coll: string, id: string, patch: Json, opts?: Opts) => one({ op: 'merge', coll, id, patch, opts }),
    inc: (coll: string, id: string, field: string, by: number) => one({ op: 'inc', coll, id, field, by }),
    del: (coll: string, id: string) => batch([{ op: 'del', coll, id }]),
    subscribe: (_coll: string, fn: () => void) => watch(fn),
  },
  channel, setPresence, ConflictError, OfflineError, ApiError,
  LIMITS: { batchOps: 100 },
  now: () => world.clock,
  newId: () => `id${String(++world.ids).padStart(5, '0')}`,
  session: { get: () => session, subscribe: watch },
  onSyncError: () => () => undefined,
  useCollection: (coll: string) => ({ docs: use(() => list(coll)), loading: false }),
  useDoc(coll: string, id: string | null) {
    const doc = use(() => (id ? get(coll, id) : undefined));
    return { doc, data: doc?.data, loading: false };
  },
  useSession: () => use(() => session),
  useMe: () => use(() => session.me),
  usePartner: () => use(() => session.partner),
  useSpace: () => use(() => session.space),
  useMembers: () => use(() => session.space.members),
  useConnection: () => use(() => world.link),
  usePresence: () => use(() => world.presence),
  useChannel(name: string, handler: (msg: Json, from: string) => void) {
    const latest = useRef(handler);
    useEffect(() => {
      latest.current = handler;
    });
    useEffect(() => channel(name).on((msg, from) => latest.current(msg, from)), [name]);
    return useCallback((msg: Json) => channel(name).send(msg), [name]);
  },
};

export const fake = {
  sent, setPresence,
  reset({ solo = false } = {}): void {
    rows.clear();
    world = { ...start(), paired: !solo };
    session = people();
    sent.mockClear();
    setPresence.mockClear();
    tell();
  },
  /** Hand the phone to the other person. */
  hold(who: typeof A): void {
    world.me = who;
    session = people();
    tell();
  },
  pass(ms: number): void {
    world.clock += ms;
    tell();
  },
  link(next: Partial<typeof world.link>): void {
    world.link = { ...world.link, ...next };
    tell();
  },
  partnerIs(state: Obj | null): void {
    world.presence = { ...world.presence, online: state !== null, state: state ?? {} };
    tell();
  },
  hear(room: string, msg: Json): void {
    rooms.get(room)?.forEach((fn) => fn(msg, session.partner?.id ?? ''));
  },
  /** Everything on the server under a prefix, whoever may read it. */
  all: (prefix: string): Row[] => [...rows.values()].filter((r) => r.coll.startsWith(prefix)),
};
