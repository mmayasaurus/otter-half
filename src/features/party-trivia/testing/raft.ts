// Two phones and one server, in memory: a stand-in for '@/core/sdk' that keeps the rules the game leans on —
// compare-and-set, all-or-nothing batches, private documents, and seals that open only when both sides exist.
// The test looks through one phone at a time and may take that phone offline.
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import type { BatchOp, ConnectionState, Doc, Json, Member, Presence, Session, WriteOpts } from '@/core/sdk';

export class ConflictError extends Error { override name = 'ConflictError'; }
export class OfflineError extends Error { override name = 'OfflineError'; }
export class ApiError extends Error { override name = 'ApiError'; }

const otter = { fur: 'chestnut', belly: 'cream' } as unknown as Member['otter'];
const person = (id: string, name: string, color: string): Member => ({ id, name, color, otter, joinedAt: 1 }) as Member;
/** Ann's id sorts first: she holds seat 0. */
export const ANN = person('aaa', 'Ann', '#2a9d8f');
export const BEN = person('bbb', 'Ben', '#e76f51');

interface Row { coll: string; id: string; data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string; secret: boolean; seal?: string }
type Obj = Record<string, Json>;

const server = new Map<string, Row>();
const views = new Map<string, Doc[]>();
const subs = new Set<() => void>();
let holder = ANN;
let alone = false;
let online = true;
let skipped = 0;
let made = 0;
let session!: Session;
let link: ConnectionState = { online: true, syncing: false, pendingWrites: 0 };
let near: Presence = { online: false, at: null, lastSeen: null, state: {} };

const key = (coll: string, id: string): string => `${coll}\n${id}`;
const now = (): number => Date.now() + skipped;
const isObj = (v: Json | undefined): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const tell = (): void => { views.clear(); for (const fn of subs) fn(); };

function merged(into: Json | undefined, patch: Json): Json {
  if (!isObj(patch)) return patch;
  const out: Obj = isObj(into) ? { ...into } : {};
  for (const [name, value] of Object.entries(patch)) {
    if (value === null) delete out[name];
    else out[name] = merged(out[name], value);
  }
  return out;
}
function bumped(into: Json | undefined, path: string[], by: number): Json {
  const [head, ...rest] = path;
  if (head === undefined) return (typeof into === 'number' ? into : 0) + by;
  const out: Obj = isObj(into) ? { ...into } : {};
  out[head] = bumped(out[head], rest, by);
  return out;
}

const opened = (row: Row): boolean =>
  new Set([...server.values()].filter((r) => r.coll === row.coll && r.seal === row.seal).map((r) => r.createdBy)).size > 1;
function seen(row: Row | undefined): Doc | undefined {
  if (!row) return undefined;
  const own = row.createdBy === holder.id;
  if (row.secret && !own) return undefined;
  const shut = row.seal !== undefined && !opened(row);
  const { secret, seal: _seal, ...doc } = row;
  return { ...doc, data: shut && !own ? null : row.data, private: secret || shut, locked: shut && !own, pending: false } as Doc;
}
function list(coll: string): Doc[] {
  const known = views.get(coll);
  if (known) return known;
  const docs = [...server.values()].filter((r) => r.coll === coll).map(seen).filter((d): d is Doc => d !== undefined);
  views.set(coll, docs);
  return docs;
}
const get = (coll: string, id: string): Doc | undefined => list(coll).find((d) => d.id === id);

function apply(op: BatchOp): void {
  const at = key(op.coll, op.id);
  const row = server.get(at);
  if (op.op === 'del') { server.delete(at); return; }
  const opts = 'opts' in op ? op.opts : undefined;
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? merged(row?.data, op.patch) : bumped(row?.data, op.field.split('.'), op.by);
  server.set(at, {
    coll: op.coll, id: op.id, data: copy(data), rev: (row?.rev ?? 0) + 1, updatedAt: now(), updatedBy: holder.id,
    createdAt: row?.createdAt ?? now(), createdBy: row?.createdBy ?? holder.id, secret: row?.secret ?? opts?.private === true,
    ...((row?.seal ?? opts?.sealed) ? { seal: (row?.seal ?? opts?.sealed)! } : {}),
  });
}
async function batch(ops: BatchOp[]): Promise<void> {
  const guarded = ops.filter((op): op is BatchOp & { opts: WriteOpts } => 'opts' in op && op.opts?.ifRev !== undefined);
  if (guarded.length) {
    await Promise.resolve();
    if (!online) throw new OfflineError('offline');
    if (guarded.some((op) => (server.get(key(op.coll, op.id))?.rev ?? 0) !== op.opts.ifRev)) throw new ConflictError('conflict');
  }
  ops.forEach(apply);
  tell();
}
const newId = (): string => { made += 1; return `n${String(made).padStart(6, '0')}${holder.id}`; };

const db = {
  get, list, batch,
  load: async () => undefined,
  isLoading: () => false,
  fetch: async (coll: string) => list(coll),
  set: async (coll: string, id: string, data: Json, opts?: WriteOpts) => { await batch([{ op: 'set', coll, id, data, ...(opts ? { opts } : {}) }]); return get(coll, id); },
  add: (coll: string, data: Json, opts?: WriteOpts) => db.set(coll, newId(), data, opts),
  merge: async (coll: string, id: string, patch: Json, opts?: WriteOpts) => { await batch([{ op: 'merge', coll, id, patch, ...(opts ? { opts } : {}) }]); return get(coll, id); },
  inc: async (coll: string, id: string, field: string, by: number) => { await batch([{ op: 'inc', coll, id, field, by }]); return get(coll, id); },
  del: (coll: string, id: string) => batch([{ op: 'del', coll, id }]),
  update: async (coll: string, id: string, fn: (data: Json | undefined) => Json) => {
    if (!online) throw new OfflineError('offline');
    const row = server.get(key(coll, id));
    await batch([{ op: 'set', coll, id, data: fn(row?.data), opts: { ifRev: row?.rev ?? 0 } }]);
    return get(coll, id);
  },
  subscribe: (_coll: string, fn: () => void) => watch(fn),
  flush: async () => undefined,
};
const watch = (fn: () => void): (() => void) => { subs.add(fn); return () => { subs.delete(fn); }; };
const useSession = (): Session => useSyncExternalStore(watch, () => session);
const NONE: Doc[] = [];
function useCollection(coll: string | null | undefined): { docs: Doc[]; loading: boolean } {
  const docs = useSyncExternalStore(watch, () => (coll ? list(coll) : NONE));
  return useMemo(() => ({ docs, loading: false }), [docs]);
}

// Messages between phones are never needed for a right result, so here they go nowhere.
const nothing = (): void => undefined;
const quiet = { send: nothing, on: () => nothing, onAny: () => nothing, close: nothing, status: 'open' };

export const sdk = {
  db, newId, now, ConflictError, OfflineError, ApiError, useSession, useCollection,
  channel: () => quiet, setPresence: nothing, setPresenceRoute: nothing, setPresenceArea: nothing,
  connection: { get: () => link, subscribe: watch },
  session: { get: () => session, subscribe: watch },
  onSyncError: () => nothing,
  blobs: { upload: async () => ({ id: newId() }), url: (id: string) => id, remove: async () => undefined },
  LIMITS: { doc: 65_536 },
  useDoc(coll: string, id: string | null | undefined) {
    const { docs } = useCollection(coll);
    return useMemo(() => {
      const doc = id ? docs.find((d) => d.id === id) : undefined;
      return { doc, data: doc && !doc.locked ? (doc.data as Json) : undefined, loading: false };
    }, [docs, id]);
  },
  useMe: () => useSession().me!, usePartner: () => useSession().partner, useSpace: () => useSession().space!,
  useMembers: () => useSession().space?.members ?? [],
  useConnection: () => useSyncExternalStore(watch, () => link),
  usePresence: () => useSyncExternalStore(watch, () => near),
  useChannel: (_name: string, _on: unknown) => { useEffect(() => undefined, []); return useCallback(nothing, []); },
};

export const raft = {
  /** This phone is in the test's hand from now on. */
  hold(who: Member): void {
    holder = who;
    const partner = alone ? null : who === ANN ? BEN : ANN;
    session = {
      status: 'ready', me: who, partner,
      space: { id: 'raft-one', name: 'Raft', createdAt: Date.parse('2026-12-01T12:00:00Z'), members: partner ? [ANN, BEN] : [who] },
    } as unknown as Session;
    tell();
  },
  reset(opts: { alone?: boolean } = {}): void {
    server.clear();
    skipped = 0;
    made = 0;
    alone = opts.alone === true;
    raft.net(true);
    raft.near(null);
    raft.hold(ANN);
  },
  net(on: boolean): void { online = on; link = { online: on, syncing: false, pendingWrites: 0 }; tell(); },
  /** Where the other phone is; null = put away. */
  near(at: string | null): void { near = { online: at !== null, at, lastSeen: null, state: {} }; tell(); },
  skip(ms: number): void { skipped += ms; tell(); },
  rows: (coll: string): { id: string; data: Json; by: string }[] =>
    [...server.values()].filter((r) => r.coll === coll).map((r) => ({ id: r.id, data: r.data, by: r.createdBy })),
};
raft.reset();
