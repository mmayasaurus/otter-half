// Two phones over one store in memory, standing in for '@/core/sdk' in this folder's screen test. One phone is looked through at a time;
// each keeps its own device storage. Compare-and-set, being offline and the partner's presence behave like the real ones.
import { useSyncExternalStore } from 'react';
import type { BatchOp, Doc, Json, Member, Session, WriteOpts } from '@/core/sdk';

export class ConflictError extends Error {}
export class OfflineError extends Error {}
export class ApiError extends Error {}

type Row = Doc<Json>;
type Rec = Record<string, Json>;
const person = (id: string, name: string, joinedAt: number): Member => ({ id, name, color: '', otter: {}, joinedAt }) as unknown as Member;
export const A = person('mAAAA', 'Robin', 1);
export const B = person('mBBBB', 'Sam', 2);

let rows = new Map<string, Row>();
let lists = new Map<string, Row[]>();
let time = 0;
let ids = 0;
let online = true;
let session: Session;
let there: { online: boolean; at: null; lastSeen: null; state: Rec } = { online: false, at: null, lastSeen: null, state: {} };
const phones = new Map<string, Record<string, string>>();
const watchers = new Set<() => void>();

const watch = (cb: () => void) => { watchers.add(cb); return () => { watchers.delete(cb); }; };
const tell = (): void => { lists = new Map(); for (const cb of [...watchers]) cb(); };
const rec = (x: Json | undefined): Rec => (typeof x === 'object' && x !== null && !Array.isArray(x) ? x : {});
const plain = (x: Json): boolean => typeof x === 'object' && x !== null && !Array.isArray(x);
function merge(into: Json | undefined, patch: Json): Json {
  if (!plain(patch)) return patch;
  const out = { ...rec(into) };
  for (const [k, v] of Object.entries(rec(patch))) if (v === null) delete out[k]; else out[k] = merge(out[k], v);
  return out;
}
function add(into: Json | undefined, path: string[], by: number): Json {
  const [k = '', ...rest] = path;
  const out = { ...rec(into) };
  out[k] = rest.length ? add(out[k], rest, by) : (typeof out[k] === 'number' ? out[k] : 0) + by;
  return out;
}
const me = (): string => session.me?.id ?? '';
const keyOf = (coll: string, id: string): string => `${coll}\n${id}`;
const get = (coll: string, id: string): Row | undefined => rows.get(keyOf(coll, id));
const newId = (): string => `t${String((ids += 1)).padStart(9, '0')}`;

async function batch(ops: BatchOp[]): Promise<void> {
  const checked = ops.filter((o) => 'opts' in o && o.opts?.ifRev !== undefined);
  if (checked.length) {
    await Promise.resolve();
    if (!online) throw new OfflineError('offline');
    for (const o of checked) if ('opts' in o && (get(o.coll, o.id)?.rev ?? 0) !== o.opts?.ifRev) throw new ConflictError('conflict');
  }
  for (const o of ops) {
    const was = get(o.coll, o.id);
    if (o.op === 'del') { rows.delete(keyOf(o.coll, o.id)); continue; }
    const data = o.op === 'set' ? o.data : o.op === 'merge' ? merge(was?.data, o.patch) : add(was?.data, o.field.split('.'), o.by);
    rows.set(keyOf(o.coll, o.id), {
      private: false, locked: false, createdAt: time, createdBy: me(), ...was, coll: o.coll, id: o.id, data: JSON.parse(JSON.stringify(data)) as Json,
      rev: (was?.rev ?? 0) + 1, updatedAt: time, updatedBy: me(), pending: false,
    } as Row);
  }
  tell();
}
const list = (coll: string): Row[] => {
  const known = lists.get(coll) ?? [...rows.values()].filter((r) => r.coll === coll).sort((x, y) => (x.id < y.id ? -1 : 1));
  lists.set(coll, known);
  return known;
};
const write = async (op: BatchOp): Promise<Row | undefined> => { await batch([op]); return get(op.coll, op.id); };
const db = {
  get, list, batch, load: async () => undefined, isLoading: () => false, fetch: async (coll: string) => list(coll), flush: async () => undefined, subscribe: (_: string, cb: () => void) => watch(cb),
  set: (coll: string, id: string, data: Json, opts?: WriteOpts) => write({ op: 'set', coll, id, data, opts }),
  add: (coll: string, data: Json, opts?: WriteOpts) => write({ op: 'set', coll, id: newId(), data, opts }),
  merge: (coll: string, id: string, patch: Json, opts?: WriteOpts) => write({ op: 'merge', coll, id, patch, opts }),
  inc: (coll: string, id: string, field: string, by: number) => write({ op: 'inc', coll, id, field, by }),
  del: (coll: string, id: string, opts?: WriteOpts) => write({ op: 'del', coll, id, opts }),
  async update(coll: string, id: string, fn: (cur: Json | undefined) => Json | undefined) {
    const next = fn(get(coll, id)?.data);
    return next === undefined ? get(coll, id) : write({ op: 'set', coll, id, data: next });
  },
};
const none: Row[] = [];
const off = (): void => undefined;
const line = { send: off, on: () => off, onAny: () => off, close: off, status: 'open' };
const link = (): { online: boolean; status: string; syncing: boolean; pendingWrites: number; pending: number } => ({ online, status: online ? 'online' : 'offline', syncing: false, pendingWrites: 0, pending: 0 });
const useSession = (): Session => useSyncExternalStore(watch, () => session);
const useCollection = (coll: string | null | undefined) => ({ docs: useSyncExternalStore(watch, () => (coll ? list(coll) : none)), loading: false });

export const sdk = {
  db, newId, now: () => time, ConflictError, OfflineError, ApiError, channel: () => line, useChannel: () => off, setPresence: off, setPresenceRoute: off, setPresenceArea: off, setForeground: off,
  presence: { get: () => there, subscribe: watch }, connection: { get: link, subscribe: watch }, session: { get: () => session, subscribe: watch }, onSyncError: () => off,
  blobs: { upload: async () => ({ id: newId() }), url: (id: string) => id, remove: async () => undefined }, LIMITS: { doc: 65536 }, useSession, useCollection,
  useDoc(coll: string, id: string | null | undefined) {
    const doc = useCollection(coll).docs.find((r) => r.id === id);
    return { doc, data: doc?.data, loading: false };
  },
  useMe: () => useSession().me!, usePartner: () => useSession().partner, useSpace: () => useSession().space, useMembers: () => useSession().space?.members ?? [],
  useConnection: () => { const on = useSyncExternalStore(watch, () => online); return { ...link(), online: on }; },
  usePresence: () => useSyncExternalStore(watch, () => there),
};

export const raft = {
  /** Look through this phone from now on. Its own storage comes with it. */
  hold(who: Member): void {
    if (session?.me) phones.set(session.me.id, Object.fromEntries(Object.entries(localStorage)));
    localStorage.clear();
    for (const [k, v] of Object.entries(phones.get(who.id) ?? {})) localStorage.setItem(k, v);
    const partner = who === A ? B : A;
    session = { status: 'ready', me: who, partner, space: { id: 'raft', name: 'Our Raft', createdAt: 1, members: [A, B] } } as unknown as Session;
    tell();
  },
  /** Where the other one is: on this run's screen, or away from the Adventure. */
  partner(runId: string | null): void {
    there = runId ? { online: true, at: null, lastSeen: null, state: { rpg: 1, rpgRun: runId } } : { online: false, at: null, lastSeen: null, state: {} };
    tell();
  },
  online(on: boolean): void { online = on; tell(); },
  pass(ms: number): void { time += ms; tell(); },
  reset(): void { rows = new Map(); time = Date.UTC(2026, 11, 20, 19); online = true; phones.clear(); localStorage.clear(); raft.partner(null); raft.hold(A); },
  all: list,
  /** Changes a stored document behind everybody's back. */
  edit(coll: string, id: string, change: (data: Json) => void): void {
    const row = get(coll, id)!;
    const data = JSON.parse(JSON.stringify(row.data)) as Json;
    change(data);
    rows.set(keyOf(coll, id), { ...row, data, rev: row.rev + 1 });
    tell();
  },
};
