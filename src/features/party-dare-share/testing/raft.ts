// One Raft in memory with two phones that share it, standing in for '@/core/sdk' in this folder's screen test:
//   vi.mock('@/core/sdk', async () => (await import('./testing/raft')).sdk);
// The test looks through one phone at a time. Private documents stay invisible on the other one, compare-and-set and
// offline behave like the real thing, and plain writes made offline are kept.
import { useMemo, useSyncExternalStore } from 'react';
import type { BatchOp, Doc, Json, Member, Session, WriteOpts } from '@/core/sdk';

export class ConflictError extends Error {}
export class OfflineError extends Error {}
export class ApiError extends Error {}

const look = { fur: 'chestnut', belly: 'cream' } as unknown as Member['otter'];
export const A: Member = { id: 'mAAAA', name: 'Robin', color: '#2a9d8f', otter: look, joinedAt: 1 } as Member;
export const B: Member = { id: 'mBBBB', name: 'Sam', color: '#e76f51', otter: look, joinedAt: 2 } as Member;

type Stored = Doc<Json>;
const store = new Map<string, Map<string, Stored>>();
const lists = new Map<string, Stored[]>();
const listeners = new Set<() => void>();
let clock = 0;
let count = 0;
let online = true;
let session: Session;

const isObject = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);
function patched(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: Record<string, Json> = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) { if (v === null) delete out[k]; else out[k] = patched(out[k], v); }
  return out;
}
function increased(target: Json | undefined, field: string, by: number): Json {
  const [head = '', ...rest] = field.split('.');
  const out: Record<string, Json> = isObject(target) ? { ...target } : {};
  out[head] = rest.length ? increased(out[head], rest.join('.'), by) : (typeof out[head] === 'number' ? out[head] : 0) + by;
  return out;
}
const mine = (): string => session.me?.id ?? '';
const table = (coll: string) => store.get(coll) ?? store.set(coll, new Map()).get(coll)!;
const seen = (d: Stored | undefined) => (d && (!d.private || d.createdBy === mine()) ? d : undefined);
function changed(): void { lists.clear(); listeners.forEach((fn) => fn()); }

function apply(op: BatchOp): void {
  const t = table(op.coll);
  const cur = t.get(op.id);
  if (op.op === 'del') { t.delete(op.id); return; }
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? patched(cur?.data, op.patch) : increased(cur?.data, op.field, op.by);
  t.set(op.id, {
    ...cur, coll: op.coll, id: op.id, data: JSON.parse(JSON.stringify(data)) as Json, rev: (cur?.rev ?? 0) + 1,
    createdAt: cur?.createdAt ?? clock, createdBy: cur?.createdBy ?? mine(), updatedAt: clock, updatedBy: mine(),
    private: cur?.private ?? ('opts' in op && op.opts?.private === true), locked: false, pending: false,
  } as Stored);
}
async function batch(ops: BatchOp[]): Promise<void> {
  const cas = ops.filter((op) => 'opts' in op && op.opts?.ifRev !== undefined);
  if (cas.length) {
    await Promise.resolve();
    if (!online) throw new OfflineError('offline');
    for (const op of cas) if ('opts' in op && (table(op.coll).get(op.id)?.rev ?? 0) !== op.opts?.ifRev) throw new ConflictError('conflict');
  }
  ops.forEach(apply);
  changed();
}
const db = {
  get: (coll: string, id: string) => seen(store.get(coll)?.get(id)),
  list(coll: string): Stored[] {
    const known = lists.get(coll);
    if (known) return known;
    const docs = [...(store.get(coll)?.values() ?? [])].filter(seen).sort((x, y) => (x.id < y.id ? -1 : 1));
    lists.set(coll, docs);
    return docs;
  },
  load: async () => undefined,
  isLoading: () => false,
  fetch: async (coll: string) => db.list(coll),
  set: async (coll: string, id: string, data: Json, opts?: WriteOpts) => { await batch([{ op: 'set', coll, id, data, opts }]); return db.get(coll, id); },
  add: async (coll: string, data: Json, opts?: WriteOpts) => db.set(coll, newId(), data, opts),
  merge: async (coll: string, id: string, patch: Json, opts?: WriteOpts) => { await batch([{ op: 'merge', coll, id, patch, opts }]); return db.get(coll, id); },
  inc: async (coll: string, id: string, field: string, by: number) => { await batch([{ op: 'inc', coll, id, field, by }]); return db.get(coll, id); },
  del: async (coll: string, id: string, opts?: WriteOpts) => { await batch([{ op: 'del', coll, id, opts }]); },
  batch,
  subscribe(_coll: string, cb: () => void) { listeners.add(cb); return () => { listeners.delete(cb); }; },
  flush: async () => undefined,
};
const newId = (): string => `id${String(clock).padStart(14, '0')}${String((count += 1)).padStart(5, '0')}`;
const watch = (cb: () => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };
const useSession = () => useSyncExternalStore(watch, () => session);
const useCollection = (coll: string | null | undefined) => {
  const none = useMemo<Stored[]>(() => [], []);
  return { docs: useSyncExternalStore(watch, () => (coll ? db.list(coll) : none)), loading: false };
};
const off = () => undefined;
const presence = { online: false, at: null, lastSeen: null, state: {} };
const channel = { send: off, on: () => off, onAny: () => off, close: off, status: 'open' };

export const sdk = {
  db, newId, now: () => clock, ConflictError, OfflineError, ApiError,
  channel: () => channel, useChannel: () => off, setPresence: off, setPresenceRoute: off, setPresenceArea: off,
  connection: { get: () => ({ online, status: online ? 'online' : 'offline', pending: 0 }), subscribe: watch },
  session: { get: () => session, subscribe: watch },
  onSyncError: () => off,
  blobs: { upload: async () => ({ id: newId() }), url: (id: string) => `/api/blobs/${id}`, remove: async () => undefined },
  LIMITS: { doc: 65536 },
  useSession, useCollection,
  useDoc(coll: string, id: string | null | undefined) {
    const { docs } = useCollection(coll);
    const doc = id ? docs.find((d) => d.id === id) : undefined;
    return { doc, data: doc?.data, loading: false };
  },
  useMe: () => useSession().me!, usePartner: () => useSession().partner, useSpace: () => useSession().space, useMembers: () => useSession().space?.members ?? [],
  useConnection() { const on = useSyncExternalStore(watch, () => online); return { online: on, status: on ? 'online' : 'offline', pending: 0 }; },
  usePresence: () => presence,
};

export const raft = {
  /** Look through this phone from now on. */
  hold(who: Member | 'solo'): void {
    const me = who === 'solo' ? A : who;
    const partner = who === 'solo' ? null : who === A ? B : A;
    session = { status: 'ready', me, partner, space: { id: 'raft', name: 'Our Raft', createdAt: 1, members: partner ? [A, B] : [A] } } as unknown as Session;
    changed();
  },
  reset(at = Date.parse('2026-12-20T19:00:00Z')): void { store.clear(); clock = at; count = 0; online = true; raft.hold(A); },
  online(on: boolean): void { online = on; changed(); },
  pass(ms: number): void { clock += ms; },
  /** Everything stored, whoever may read it. */
  all: (coll: string): Stored[] => [...(store.get(coll)?.values() ?? [])],
  /** What a member can read, of everything there is. */
  readableBy: (who: Member): Stored[] => [...store.values()].flatMap((t) => [...t.values()]).filter((d) => !d.private || d.createdBy === who.id),
};
raft.reset();
