// An in-memory '@/core/sdk' for this feature's screen tests: one server, one phone that can be handed to either
// person. The seal kit, the common kit and the services on top of it are the real ones.
import { useSyncExternalStore } from 'react';
import type { BatchOp, Json } from '@/core/sdk';

type Obj = { [key: string]: Json };
interface Row {
  coll: string; id: string; data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string; private: boolean; pending: boolean; locked: boolean;
}
const person = (id: string, name: string, joinedAt: number) => ({ id, name, color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt });
export const A = person('memberA', 'Robin', 1);
export const B = person('memberB', 'Sam', 2);

class ConflictError extends Error { override name = 'ConflictError'; }
class OfflineError extends Error { override name = 'OfflineError'; }
class ApiError extends Error { override name = 'ApiError'; }

const rows = new Map<string, Row>();
const lists = new Map<string, Row[]>();
const watchers = new Set<() => void>();
let me = A;
let paired = true;
let ids = 0;
let link = { online: true, syncing: false, pendingWrites: 0 };
const who = () => {
  const partner = paired ? (me === A ? B : A) : null;
  return { status: 'ready', me, partner, space: { id: 'raft', name: '', createdAt: 1, members: paired ? [A, B] : [A] } };
};
let session = who();
const presence = { online: false, at: null, lastSeen: null, state: {} };

const tell = (): void => {
  lists.clear();
  for (const fn of [...watchers]) fn();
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
const key = (coll: string, id: string): string => `${coll}/${id}`;
const mayRead = (r: Row | undefined): r is Row => r !== undefined && (!r.private || r.createdBy === me.id);
const get = (coll: string, id: string): Row | undefined => {
  const r = rows.get(key(coll, id));
  return mayRead(r) ? r : undefined;
};
const list = (coll: string): Row[] => {
  const hit = lists.get(coll) ?? [...rows.values()].filter((r) => r.coll === coll && mayRead(r));
  lists.set(coll, hit);
  return hit;
};

async function batch(ops: BatchOp[]): Promise<void> {
  const guarded = ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined);
  if (guarded && !link.online) throw new OfflineError();
  for (const op of ops) {
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(op.id)) throw new Error(`bad document id ${op.id}`);
    const ifRev = 'opts' in op ? op.opts?.ifRev : undefined;
    if (ifRev !== undefined && ifRev !== (rows.get(key(op.coll, op.id))?.rev ?? 0)) throw new ConflictError();
  }
  const at = Date.now();
  for (const op of ops) {
    const old = rows.get(key(op.coll, op.id));
    if (op.op === 'del') {
      rows.delete(key(op.coll, op.id));
      continue;
    }
    const data = op.op === 'set' ? op.data : op.op === 'merge' ? patched(old?.data, op.patch)
      : patched(old?.data, { [op.field]: Number((isObj(old?.data) && old.data[op.field]) || 0) + op.by });
    rows.set(key(op.coll, op.id), {
      coll: op.coll, id: op.id, data: structuredClone(data), rev: (old?.rev ?? 0) + 1, pending: false, locked: false,
      createdAt: old?.createdAt ?? at, createdBy: old?.createdBy ?? me.id, updatedAt: at, updatedBy: me.id,
      private: old?.private ?? ('opts' in op && (op.opts as { private?: boolean } | undefined)?.private === true),
    });
  }
  tell();
}
const one = async (op: BatchOp): Promise<Row | undefined> => {
  await batch([op]);
  return get(op.coll, op.id);
};
const use = <T,>(read: () => T): T => useSyncExternalStore(watch, read, read);

export const sdk = {
  db: {
    get, list, batch, load: async () => undefined, isLoading: () => false, refresh: async () => link.online, fetch: async (coll: string, id: string) => get(coll, id), flush: async () => undefined,
    set: (coll: string, id: string, data: Json, opts?: object) => one({ op: 'set', coll, id, data, opts }),
    merge: (coll: string, id: string, patch: Json, opts?: object) => one({ op: 'merge', coll, id, patch, opts } as BatchOp),
    inc: (coll: string, id: string, field: string, by: number) => one({ op: 'inc', coll, id, field, by }),
    add: (coll: string, data: Json, opts?: object) => one({ op: 'set', coll, id: sdk.newId(), data, opts }),
    del: (coll: string, id: string) => batch([{ op: 'del', coll, id }]),
    async update(coll: string, id: string, fn: (cur: Json | undefined) => Json | null | undefined) {
      if (!link.online) throw new OfflineError();
      const next = fn(structuredClone(get(coll, id)?.data));
      if (next === undefined) return get(coll, id);
      return next === null ? void (await batch([{ op: 'del', coll, id }])) : one({ op: 'set', coll, id, data: next });
    },
    subscribe: (_coll: string, fn: () => void) => watch(fn),
  },
  ConflictError, OfflineError, ApiError,
  LIMITS: { batchOps: 100 },
  now: () => Date.now(),
  newId: () => `id${String(++ids).padStart(6, '0')}`,
  session: { get: () => session, subscribe: watch },
  connection: { get: () => link, subscribe: watch },
  setPresence: () => undefined,
  onSyncError: () => () => undefined,
  channel: () => ({ send: () => undefined, on: () => () => undefined }),
  useChannel: () => () => undefined,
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
  useConnection: () => use(() => link),
  usePresence: () => presence,
};

export const fake = {
  reset({ solo = false } = {}): void {
    rows.clear();
    me = A;
    paired = !solo;
    link = { online: true, syncing: false, pendingWrites: 0 };
    session = who();
    tell();
  },
  /** Hand the phone to the other person. Take the screen down first: a phone never changes hands with the app open. */
  hold(next: typeof A): void {
    me = next;
    session = who();
    tell();
  },
  online(on: boolean): void {
    link = { ...link, online: on };
    tell();
  },
  all: (coll: string): Row[] => [...rows.values()].filter((r) => r.coll === coll),
  /** What the person holding the phone could find in its cache. */
  cached: (coll: string): Row[] => list(coll),
};
