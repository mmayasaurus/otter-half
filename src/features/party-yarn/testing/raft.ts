// Two phones over one store in memory, in place of '@/core/sdk', for App.test.tsx. One phone is held at a time. Private
// documents, compare-and-set, being offline and a clock that can be moved by days work the way the real ones do.
import { useSyncExternalStore } from 'react';
import type { BatchOp, Doc, Json, Member, Session, WriteOpts } from '@/core/sdk';

class ConflictError extends Error {}
class OfflineError extends Error {}
class ApiError extends Error {}

const otter = { fur: 'chestnut' } as unknown as Member['otter'];
export const A = { id: 'mAAAA', name: 'Robin', color: '#2a9d8f', otter, joinedAt: 1 } as Member;
export const B = { id: 'mBBBB', name: 'Sam', color: '#e76f51', otter, joinedAt: 2 } as Member;

type Row = Doc<Json>;
const START = Date.parse('2026-05-04T10:00:00Z');
const rows = new Map<string, Row>();
const cache = new Map<string, Row[]>();
const watchers = new Set<() => void>();
let clock = START;
let ids = 0;
let online = true;
let session: Session;
/** Runs before the next compare-and-set write lands: the other phone being a moment faster. */
let intruder: (() => Promise<unknown>) | null = null;

const tell = (): void => { cache.clear(); for (const w of watchers) w(); };
const key = (coll: string, id: string): string => `${coll}/${id}`;
const mayRead = (row: Row | undefined): row is Row => row !== undefined && (!row.private || row.createdBy === session.me?.id);
const plain = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);
function merged(into: Json | undefined, patch: Json): Json {
  if (!plain(patch)) return patch;
  const out: Record<string, Json> = plain(into) ? { ...into } : {};
  for (const [k, v] of Object.entries(patch)) if (v === null) delete out[k]; else out[k] = merged(out[k], v);
  return out;
}
function added(into: Json | undefined, path: string[], by: number): Json {
  const [head = '', ...rest] = path;
  const out: Record<string, Json> = plain(into) ? { ...into } : {};
  out[head] = rest.length ? added(out[head], rest, by) : Number(out[head] ?? 0) + by;
  return out;
}

function write(op: BatchOp): void {
  const at = key(op.coll, op.id);
  const old = rows.get(at);
  if (op.op === 'del') { rows.delete(at); return; }
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? merged(old?.data, op.patch) : added(old?.data, op.field.split('.'), op.by);
  const me = session.me!.id;
  rows.set(at, {
    coll: op.coll, id: op.id, data: structuredClone(data), rev: (old?.rev ?? 0) + 1, private: old?.private ?? ('opts' in op && op.opts?.private === true),
    createdAt: old?.createdAt ?? clock, createdBy: old?.createdBy ?? me, updatedAt: clock, updatedBy: me, locked: false, pending: false,
  } as Row);
}
async function batch(ops: BatchOp[]): Promise<void> {
  const guarded = ops.filter((op) => 'opts' in op && op.opts?.ifRev !== undefined);
  if (guarded.length) {
    await Promise.resolve();
    if (!online) throw new OfflineError('offline');
    const first = intruder;
    intruder = null;
    await first?.();
    for (const op of guarded) if ('opts' in op && (rows.get(key(op.coll, op.id))?.rev ?? 0) !== op.opts?.ifRev) throw new ConflictError('conflict');
  }
  ops.forEach(write);
  tell();
}
const get = (coll: string, id: string): Row | undefined => { const r = rows.get(key(coll, id)); return mayRead(r) ? r : undefined; };
function list(coll: string): Row[] {
  let found = cache.get(coll);
  if (!found) cache.set(coll, found = [...rows.values()].filter((r) => r.coll === coll && mayRead(r)).sort((a, b) => (a.id < b.id ? -1 : 1)));
  return found;
}
const newId = (): string => `id${String((ids += 1)).padStart(8, '0')}`;
const subscribe = (cb: () => void) => { watchers.add(cb); return () => { watchers.delete(cb); }; };
const nothing = (): void => undefined;
const db = {
  get, list, batch, newId,
  load: async () => undefined, isLoading: () => false, fetch: async (coll: string) => list(coll),
  set: async (coll: string, id: string, data: Json, opts?: WriteOpts) => { await batch([{ op: 'set', coll, id, data, opts }]); return get(coll, id); },
  add: async (coll: string, data: Json, opts?: WriteOpts) => db.set(coll, newId(), data, opts),
  merge: async (coll: string, id: string, patch: Json, opts?: WriteOpts) => { await batch([{ op: 'merge', coll, id, patch, opts }]); return get(coll, id); },
  inc: async (coll: string, id: string, field: string, by: number) => { await batch([{ op: 'inc', coll, id, field, by }]); return get(coll, id); },
  del: async (coll: string, id: string, opts?: WriteOpts) => batch([{ op: 'del', coll, id, opts }]),
  async update(coll: string, id: string, fn: (cur: Json | undefined) => Json) {
    if (!online) throw new OfflineError('offline');
    return db.set(coll, id, fn(get(coll, id)?.data));
  },
  subscribe: (_coll: string, cb: () => void) => subscribe(cb),
  flush: () => (online ? Promise.resolve() : new Promise<void>(nothing)),
};
const useSession = () => useSyncExternalStore(subscribe, () => session);
const useCollection = (coll: string) => ({ docs: useSyncExternalStore(subscribe, () => list(coll)), loading: false });
const talk = { send: nothing, on: () => nothing, onAny: () => nothing, close: nothing, status: 'open' };

export const sdk = {
  db, newId, now: () => clock, ConflictError, OfflineError, ApiError, LIMITS: { doc: 65536 },
  channel: () => talk, useChannel: () => nothing, setPresence: nothing, setPresenceRoute: nothing, setPresenceArea: nothing, onSyncError: () => nothing,
  connection: { get: () => ({ online, syncing: false, status: online ? 'online' : 'offline', pending: 0 }), subscribe },
  session: { get: () => session, subscribe },
  blobs: { upload: async () => ({ id: newId() }), url: (id: string) => id, remove: async () => undefined },
  useSession, useCollection,
  useDoc(coll: string, id: string | null | undefined) {
    const doc = useCollection(coll).docs.find((d) => d.id === id);
    return { doc, data: doc?.data, loading: false };
  },
  useMe: () => useSession().me!, usePartner: () => useSession().partner,
  useSpace: () => useSession().space, useMembers: () => useSession().space?.members ?? [],
  useConnection: () => { const on = useSyncExternalStore(subscribe, () => online); return { online: on, syncing: false, status: on ? 'online' : 'offline', pending: 0 }; },
  usePresence: () => ({ online: false, at: null, lastSeen: null, state: {} }),
};

export const raft = {
  hold(who: Member, alone = false): void {
    const members = alone ? [who] : [A, B];
    session = { status: 'ready', me: who, partner: members.find((m) => m !== who) ?? null, space: { id: 'raft', name: 'Our Raft', createdAt: 1, members } } as unknown as Session;
    tell();
  },
  reset(): void { rows.clear(); clock = START; ids = 0; online = true; intruder = null; raft.hold(A); },
  online(on: boolean): void { online = on; tell(); },
  pass(ms: number): void { clock += ms; tell(); },
  beforeNextGuardedWrite(fn: () => Promise<unknown>): void { intruder = fn; },
  all: <T>(coll: string): { id: string; data: T }[] => [...rows.values()].filter((r) => r.coll === coll) as never,
};
raft.reset();
