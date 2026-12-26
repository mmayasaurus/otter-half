// A tiny Raft in memory for the screen tests: one shared set of documents and two people who take turns at one phone.
// It stands in for '@/core/sdk', so the real services, kits and screens run on top of it.
import { useCallback, useSyncExternalStore } from 'react';

type Obj = Record<string, unknown>;
interface Row { id: string; data: Obj; rev: number; by: string; private: boolean }
interface WriteOpts { private?: boolean; ifRev?: number }
type Op =
  | { op: 'set'; coll: string; id: string; data: unknown; opts?: WriteOpts }
  | { op: 'merge'; coll: string; id: string; patch: unknown; opts?: WriteOpts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string; opts?: WriteOpts };

export class ConflictError extends Error { override name = 'ConflictError'; }
export class OfflineError extends Error { override name = 'OfflineError'; }
export class ApiError extends Error {
  code: string;
  constructor(code: string) { super(code); this.name = 'ApiError'; this.code = code; }
}
export const LIMITS = {};

/** New people for every Raft: what the app remembers per member must not leak from one test into the next. */
let rafts = 0;
const pair = () => ['Robin', 'Sasha'].map((name, i) => ({ id: `m_${i ? 'b' : 'a'}${rafts}`, name, color: '#336699', otter: {}, joinedAt: 0 }));
let people = pair();
export const raft = { time: 0, online: true, paired: true, who: 0, failBatch: false, writes: [] as Op[] };
let tables = new Map<string, Map<string, Row>>();
let snaps = new Map<string, unknown>();
let watchers = new Set<() => void>();
let count = 0;
let sessionNow: unknown;
let connectionNow = { online: true, syncing: false, pendingWrites: 0 };

function changed(): void {
  snaps = new Map();
  for (const fn of [...watchers]) fn();
}
/** Hands the phone to Robin (0) or Sasha (1). */
export function hold(who: 0 | 1): void {
  raft.who = who;
  const members = raft.paired ? people : people.slice(0, 1);
  sessionNow = { status: 'ready', me: people[who], partner: raft.paired ? people[1 - who] : null, space: { id: 'raft-test', createdAt: 0, members } };
  changed();
}
export function reset(at: number, paired = true): void {
  rafts += 1;
  people = pair();
  Object.assign(raft, { time: at, online: true, paired, failBatch: false, writes: [] });
  tables = new Map();
  watchers = new Set();
  connectionNow = { ...connectionNow, online: true };
  hold(0);
}
export function setOnline(online: boolean): void {
  raft.online = online;
  connectionNow = { ...connectionNow, online };
  changed();
}

const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function patched(cur: unknown, patch: unknown): unknown {
  if (!isObj(patch)) return patch;
  const out: Obj = isObj(cur) ? { ...cur } : {};
  for (const [k, v] of Object.entries(patch)) if (v === null) delete out[k]; else out[k] = patched(out[k], v);
  return out;
}
const table = (coll: string): Map<string, Row> => {
  let t = tables.get(coll);
  if (!t) tables.set(coll, (t = new Map()));
  return t;
};
const meId = (): string => idOf(raft.who as 0 | 1);
export const idOf = (who: 0 | 1): string => (people[who] as (typeof people)[number]).id;
const mayRead = (r: Row): boolean => !r.private || r.by === meId();

function write(ops: Op[]): void {
  for (const o of ops) {
    const want = 'opts' in o ? o.opts?.ifRev : undefined;
    if (want === undefined) continue;
    if (!raft.online) throw new OfflineError();
    if (want !== (table(o.coll).get(o.id)?.rev ?? 0)) throw new ConflictError();
  }
  for (const o of ops) {
    raft.writes.push(o);
    const cur = table(o.coll).get(o.id);
    if (o.op === 'del') { table(o.coll).delete(o.id); continue; }
    const next: Row = { id: o.id, data: {}, rev: (cur?.rev ?? 0) + 1, by: cur?.by ?? meId(), private: cur?.private ?? ('opts' in o && o.opts?.private === true) };
    if (o.op === 'set') next.data = structuredClone(o.data) as Obj;
    else if (o.op === 'merge') next.data = patched(cur?.data, structuredClone(o.patch)) as Obj;
    else {
      const path = o.field.split('.');
      const grow = (at: unknown, i: number): unknown => (i === path.length ? Number(at ?? 0) + o.by : { ...(isObj(at) ? at : {}), [path[i] as string]: grow(isObj(at) ? at[path[i] as string] : undefined, i + 1) });
      next.data = grow(cur?.data, 0) as Obj;
    }
    table(o.coll).set(o.id, next);
  }
  changed();
}
const doc = (coll: string, r: Row): unknown => ({ coll, id: r.id, data: r.data, rev: r.rev, createdBy: r.by, createdAt: 0, updatedAt: 0, private: r.private });
function cached<T>(key: string, make: () => T): T {
  if (!snaps.has(key)) snaps.set(key, make());
  return snaps.get(key) as T;
}

export const db = {
  get: (coll: string, id: string): any => cached(`${coll}/${id}`, () => { const r = table(coll).get(id); return r && mayRead(r) ? doc(coll, r) : undefined; }),
  list: (coll: string): any[] => cached(coll, () => [...table(coll).values()].filter(mayRead).map((r) => doc(coll, r))),
  isLoading: () => false,
  load: () => Promise.resolve(),
  refresh: () => Promise.resolve(raft.online),
  fetch: (coll: string) => Promise.resolve(db.list(coll)),
  async set(coll: string, id: string, data: unknown, opts?: WriteOpts) { write([{ op: 'set', coll, id, data, ...(opts ? { opts } : {}) }]); return db.get(coll, id); },
  async add(coll: string, data: unknown, opts?: WriteOpts) { return db.set(coll, newId(), data, opts); },
  async merge(coll: string, id: string, patch: unknown, opts?: WriteOpts) { write([{ op: 'merge', coll, id, patch, ...(opts ? { opts } : {}) }]); return db.get(coll, id); },
  async inc(coll: string, id: string, field: string, by: number) { write([{ op: 'inc', coll, id, field, by }]); return db.get(coll, id); },
  async del(coll: string, id: string) { write([{ op: 'del', coll, id }]); },
  async update(coll: string, id: string, fn: (cur: unknown) => unknown, opts?: WriteOpts) {
    if (!raft.online) throw new OfflineError();
    const next = fn(structuredClone(db.get(coll, id)?.data));
    if (next !== undefined) write([{ op: 'set', coll, id, data: next, ...(opts ? { opts } : {}) }]);
    return db.get(coll, id);
  },
  async batch(ops: Op[]) {
    if (raft.failBatch && ops.some((o) => o.coll === 'pet-goods-kit.gifts')) throw new Error('the app was closed');
    write(ops);
  },
  subscribe: (_coll: string, cb: () => void) => { watchers.add(cb); return () => { watchers.delete(cb); }; },
  flush: () => Promise.resolve(),
};
export const newId = (): string => `t${String(++count).padStart(8, '0')}`;
export const now = (): number => raft.time;
export const session = { get: () => sessionNow, subscribe: (cb: () => void) => db.subscribe('', cb), updateMe: () => Promise.resolve() };
export const connection = { get: () => connectionNow, subscribe: session.subscribe };
export const channel = () => ({ send: () => undefined, on: () => () => undefined });
export const setPresence = (): void => undefined;
export const setPresenceRoute = (): void => undefined;
export const setPresenceArea = (): void => undefined;
export const onSyncError = () => () => undefined;
export const blobs = {};

export const useSession = (): any => useSyncExternalStore(session.subscribe, session.get);
export const useMe = () => useSession().me;
export const usePartner = () => useSession().partner;
export const useMembers = () => { const s = useSession(); return s.partner ? [s.me, s.partner] : [s.me]; };
export const useSpace = () => useSession().space;
export const useConnection = () => useSyncExternalStore(connection.subscribe, connection.get);
const away = { online: false, at: null, lastSeen: null, state: {} };
export const usePresence = () => away;
export const useChannel = () => () => undefined;
export function useCollection(coll: string) {
  const docs = useSyncExternalStore(useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]), () => db.list(coll));
  return { docs, loading: false };
}
export function useDoc(coll: string, id: string | null | undefined) {
  const row = useSyncExternalStore(useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]), () => (id ? db.get(coll, id) : undefined));
  return { doc: row, data: row?.data, loading: false };
}

reset(0);
