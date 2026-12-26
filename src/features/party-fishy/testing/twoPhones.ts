// Two phones around one shared table in memory, in place of '@/core/sdk' for this folder's screen test. Knows private
// documents, seals (a pair opens once both members have written one), compare-and-set and being offline.
import { useMemo, useSyncExternalStore } from 'react';
import type { BatchOp, Json, Member, Session, WriteOpts } from '@/core/sdk';

class ConflictError extends Error {}
class OfflineError extends Error {}
class ApiError extends Error {}

const member = (id: string, name: string, color: string): Member => ({ id, name, color, joinedAt: 1, otter: { fur: 'chestnut', belly: 'cream' } }) as unknown as Member;
export const A = member('mAAAA', 'Robin', '#2a9d8f');
export const B = member('mBBBB', 'Sam', '#e76f51');

interface Row { coll: string; id: string; data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string; private: boolean; sealed?: string }
type Seen = Omit<Row, 'sealed' | 'data'> & { data: Json | null; locked: boolean; pending: boolean };

const world = { rows: new Map<string, Row>(), clock: 0, ids: 0, online: true, me: A, partner: B as Member | null };
const listeners = new Set<() => void>();
const cache = new Map<string, Seen[]>();
let session: Session;

const plain = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);
const merge = (into: Json | undefined, patch: Json): Json => {
  if (!plain(patch)) return patch;
  const out: Record<string, Json> = plain(into) ? { ...into } : {};
  Object.entries(patch).forEach(([k, v]) => { if (v === null) delete out[k]; else if (v !== undefined) out[k] = merge(out[k], v); });
  return out;
};
const inc = (into: Json | undefined, path: string[], by: number): Json => {
  if (path.length === 0) return (typeof into === 'number' ? into : 0) + by;
  const out: Record<string, Json> = plain(into) ? { ...into } : {};
  out[path[0]!] = inc(out[path[0]!], path.slice(1), by);
  return out;
};
const key = (coll: string, id: string): string => `${coll}\n${id}`;

function changed(): void {
  cache.clear();
  session = {
    status: 'ready', me: world.me, partner: world.partner,
    space: { id: 'raft', name: 'Our Raft', createdAt: 1, members: world.partner ? [A, B] : [A] },
  } as unknown as Session;
  listeners.forEach((fn) => fn());
}
const watch = (cb: () => void): (() => void) => { listeners.add(cb); return () => { listeners.delete(cb); }; };

/** How the member holding the phone sees a row. */
function look(row: Row, who: Member): Seen | undefined {
  const mine = row.createdBy === who.id;
  if (row.private && !mine) return undefined;
  const { sealed, ...rest } = row;
  const opened = !sealed || mine || [...world.rows.values()].some((r) => r.coll === row.coll && r.sealed === sealed && r.createdBy === who.id);
  return { ...rest, data: opened ? row.data : null, locked: !opened, pending: false };
}

function write(op: BatchOp): void {
  const at = key(op.coll, op.id);
  if (op.op === 'del') { world.rows.delete(at); return; }
  const old = world.rows.get(at);
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? merge(old?.data, op.patch) : inc(old?.data, op.field.split('.'), op.by);
  const opts = 'opts' in op ? op.opts : undefined;
  world.rows.set(at, {
    coll: op.coll, id: op.id, data: JSON.parse(JSON.stringify(data)) as Json, rev: (old?.rev ?? 0) + 1,
    createdAt: old?.createdAt ?? world.clock, createdBy: old?.createdBy ?? world.me.id, updatedAt: world.clock, updatedBy: world.me.id,
    private: old?.private ?? opts?.private === true, sealed: old?.sealed ?? opts?.sealed,
  });
}

async function batch(ops: BatchOp[]): Promise<void> {
  const guarded = ops.flatMap((op) => ('opts' in op && op.opts?.ifRev !== undefined ? [{ at: key(op.coll, op.id), rev: op.opts.ifRev }] : []));
  if (guarded.length > 0) {
    await Promise.resolve();
    if (!world.online) throw new OfflineError('offline');
    if (guarded.some((g) => (world.rows.get(g.at)?.rev ?? 0) !== g.rev)) throw new ConflictError('conflict');
  }
  ops.forEach(write);
  changed();
}

function list(coll: string): Seen[] {
  let out = cache.get(coll);
  if (!out) {
    out = [...world.rows.values()].filter((r) => r.coll === coll).flatMap((r) => look(r, world.me) ?? []).sort((x, y) => (x.id < y.id ? -1 : 1));
    cache.set(coll, out);
  }
  return out;
}
const get = (coll: string, id: string): Seen | undefined => list(coll).find((d) => d.id === id);
const newId = (): string => { world.ids += 1; return `${String(world.clock).padStart(15, '0')}x${String(world.ids).padStart(4, '0')}`; };
const nothing = (): undefined => undefined;

const db = {
  get, list, batch, load: async () => undefined, refresh: async () => world.online, isLoading: () => false, fetch: async (coll: string) => list(coll),
  set: async (coll: string, id: string, data: Json, opts?: WriteOpts) => { await batch([{ op: 'set', coll, id, data, opts }]); return get(coll, id); },
  add: async (coll: string, data: Json, opts?: WriteOpts) => db.set(coll, newId(), data, opts),
  merge: async (coll: string, id: string, patch: Json, opts?: WriteOpts) => { await batch([{ op: 'merge', coll, id, patch, opts }]); return get(coll, id); },
  inc: async (coll: string, id: string, field: string, by: number) => { await batch([{ op: 'inc', coll, id, field, by }]); return get(coll, id); },
  del: async (coll: string, id: string, opts?: WriteOpts) => { await batch([{ op: 'del', coll, id, opts }]); },
  update: async (coll: string, id: string, fn: (cur: Json | undefined) => Json) => {
    const cur = get(coll, id);
    return db.set(coll, id, fn(cur?.data ?? undefined), { ifRev: cur?.rev ?? 0 });
  },
  subscribe: (_coll: string, cb: () => void) => watch(cb), flush: async () => undefined,
};
const useSession = (): Session => useSyncExternalStore(watch, () => session);
const useCollection = (coll: string | null | undefined): { docs: Seen[]; loading: boolean } => {
  const none = useMemo<Seen[]>(() => [], []);
  return { docs: useSyncExternalStore(watch, () => (coll ? list(coll) : none)), loading: false };
};
const away = { online: false, at: null, lastSeen: null, state: {} };

export const sdk = {
  db, newId, now: () => world.clock, ConflictError, OfflineError, ApiError, onSyncError: () => nothing,
  channel: () => ({ send: nothing, on: () => nothing, onAny: () => nothing, close: nothing, status: 'open' }), useChannel: () => nothing,
  setPresence: nothing, setPresenceRoute: nothing, setPresenceArea: nothing,
  connection: { get: () => ({ online: world.online, status: 'online', pendingWrites: 0 }), subscribe: watch },
  session: { get: () => session, subscribe: watch },
  blobs: { url: (id: string) => id }, LIMITS: { doc: 65536 },
  useSession, useCollection, usePresence: () => away,
  useDoc(coll: string, id: string | null | undefined) {
    const { docs } = useCollection(coll);
    const doc = id ? docs.find((d) => d.id === id) : undefined;
    return { doc, data: doc?.data ?? undefined, loading: false };
  },
  useMe: () => useSession().me!, usePartner: () => useSession().partner, useSpace: () => useSession().space, useMembers: () => useSession().space?.members ?? [],
  useConnection: () => { const online = useSyncExternalStore(watch, () => world.online); return { online, status: online ? 'online' : 'offline', syncing: false, pendingWrites: 0 }; },
};

export const phones = {
  reset(): void { world.rows.clear(); world.clock = Date.parse('2026-12-20T19:00:00Z'); world.ids = 0; world.online = true; phones.hold(A); },
  /** Look through this phone from now on. */
  hold(who: Member | 'alone'): void { world.me = who === 'alone' ? A : who; world.partner = who === 'alone' ? null : who.id === A.id ? B : A; changed(); },
  online(on: boolean): void { world.online = on; changed(); },
  pass(ms: number): void { world.clock += ms; },
  /** What the one holding the phone can read. */
  read: <T>(coll: string): { id: string; data: T; locked: boolean }[] => list(coll) as unknown as { id: string; data: T; locked: boolean }[],
};
phones.reset();
