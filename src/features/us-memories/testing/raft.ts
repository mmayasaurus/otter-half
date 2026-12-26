// A small Raft in memory for the screen tests: one shared set of documents, two people who take turns at one phone.
// It stands in for '@/core/sdk', so the real screens, kits and services run on top of it.
import { useCallback, useSyncExternalStore } from 'react';

type Obj = Record<string, unknown>;
interface Row { id: string; data: Obj; rev: number; by: string; private: boolean; at: number }
interface Opts { private?: boolean; ifRev?: number }
interface Op { op: 'set' | 'merge' | 'inc' | 'del'; coll: string; id: string; data?: unknown; patch?: unknown; field?: string; by?: number; opts?: Opts }

export class ConflictError extends Error { override name = 'ConflictError'; }
export class OfflineError extends Error { override name = 'OfflineError'; }
export class ApiError extends Error {
  override name = 'ApiError';
  constructor(readonly code: string, message = code) { super(message); }
}
export const LIMITS = {};

interface Person { id: string; name: string; color: string; otter: object; joinedAt: number }
let round = 0;
let people: Person[] = [];
export const raft = { time: 0, online: true, paired: true, who: 0, uploads: [] as number[], refuse: null as string | null, removed: [] as string[], writes: [] as Op[] };
let tables = new Map<string, Map<string, Row>>();
let snaps = new Map<string, unknown>();
const watchers = new Set<() => void>();
let count = 0;
let sessionNow: unknown;
let connectionNow = { online: true, syncing: false, pendingWrites: 0 };

function changed(): void {
  snaps = new Map();
  for (const fn of [...watchers]) fn();
}
export const idOf = (who: number): string => people[who]?.id ?? '';
/** Hands the phone to Robin (0) or Sasha (1). */
export function hold(who: number): void {
  raft.who = who;
  const partner = raft.paired ? people[1 - who] : null;
  sessionNow = { status: 'ready', me: people[who], partner, space: { id: `raft${round}`, createdAt: 0, members: raft.paired ? people : [people[0]] } };
  changed();
}
export function reset(at: number, paired = true): void {
  round += 1; // new ids: what the app remembers per person must not leak into the next test
  people = ['Robin', 'Sasha'].map((name, i) => ({ id: `m_${i}r${round}`, name, color: i ? '#c2517a' : '#336699', otter: {}, joinedAt: 0 }));
  Object.assign(raft, { time: at, online: true, paired, uploads: [], refuse: null, removed: [], writes: [] });
  tables = new Map();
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
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = patched(out[k], v);
  }
  return out;
}
const table = (coll: string): Map<string, Row> => {
  let t = tables.get(coll);
  if (!t) tables.set(coll, (t = new Map()));
  return t;
};
const mayRead = (r: Row): boolean => !r.private || r.by === idOf(raft.who);

function write(ops: readonly Op[]): void {
  for (const o of ops) {
    if (o.opts?.ifRev === undefined) continue;
    if (!raft.online) throw new OfflineError();
    if (o.opts.ifRev !== (table(o.coll).get(o.id)?.rev ?? 0)) throw new ConflictError();
  }
  for (const o of ops) {
    raft.writes.push(o);
    const cur = table(o.coll).get(o.id);
    if (o.op === 'del') {
      table(o.coll).delete(o.id);
      continue;
    }
    let data: unknown;
    if (o.op === 'set') data = structuredClone(o.data);
    else if (o.op === 'merge') data = patched(cur?.data, structuredClone(o.patch));
    else {
      const path = (o.field ?? '').split('.');
      const grow = (at: unknown, i: number): unknown => {
        const key = path[i];
        if (key === undefined) return Number(at ?? 0) + (o.by ?? 0);
        const here = isObj(at) ? at : {};
        return { ...here, [key]: grow(here[key], i + 1) };
      };
      data = grow(cur?.data, 0);
    }
    table(o.coll).set(o.id, { id: o.id, data: data as Obj, rev: (cur?.rev ?? 0) + 1, by: cur?.by ?? idOf(raft.who), private: cur?.private ?? o.opts?.private === true, at: raft.time });
  }
  changed();
}
const doc = (coll: string, r: Row) => ({ coll, id: r.id, data: r.data, rev: r.rev, createdBy: r.by, createdAt: r.at, updatedAt: r.at, private: r.private, pending: false });
type Row_ = ReturnType<typeof doc>;
function cached<T>(key: string, make: () => T): T {
  if (!snaps.has(key)) snaps.set(key, make());
  return snaps.get(key) as T;
}

export const db = {
  get: (coll: string, id: string): Row_ | undefined => cached(`${coll}/${id}`, () => { const r = table(coll).get(id); return r && mayRead(r) ? doc(coll, r) : undefined; }),
  list: (coll: string): Row_[] => cached(coll, () => [...table(coll).values()].filter(mayRead).map((r) => doc(coll, r))),
  isLoading: () => false,
  load: () => Promise.resolve(),
  refresh: () => Promise.resolve(raft.online),
  fetch: (coll: string) => Promise.resolve(db.list(coll)),
  async set(coll: string, id: string, data: unknown, opts?: Opts) { write([{ op: 'set', coll, id, data, opts }]); return db.get(coll, id); },
  async add(coll: string, data: unknown, opts?: Opts) { return db.set(coll, newId(), data, opts); },
  async merge(coll: string, id: string, patch: unknown, opts?: Opts) { write([{ op: 'merge', coll, id, patch, opts }]); return db.get(coll, id); },
  async inc(coll: string, id: string, field: string, by: number) { write([{ op: 'inc', coll, id, field, by }]); return db.get(coll, id); },
  async del(coll: string, id: string) { write([{ op: 'del', coll, id }]); },
  async update(coll: string, id: string, fn: (cur: unknown) => unknown, opts?: Opts) {
    if (!raft.online) throw new OfflineError();
    const next = fn(structuredClone(db.get(coll, id)?.data));
    if (next !== undefined) write([{ op: 'set', coll, id, data: next, opts }]);
    return db.get(coll, id);
  },
  async batch(ops: readonly Op[]) { write(ops); },
  subscribe: (_coll: string, cb: () => void) => { watchers.add(cb); return () => { watchers.delete(cb); }; },
  flush: () => Promise.resolve(),
};
export const newId = (): string => `t${String(++count).padStart(8, '0')}`;
export const now = (): number => raft.time + count;
export const session = { get: () => sessionNow, subscribe: (cb: () => void) => db.subscribe('', cb), updateMe: () => Promise.resolve() };
export const connection = { get: () => connectionNow, subscribe: session.subscribe };
export const channel = () => ({ send: () => undefined, on: () => () => undefined });
export const setPresence = (): void => undefined;
export const setPresenceRoute = (): void => undefined;
export const setPresenceArea = (): void => undefined;
export const onSyncError = () => () => undefined;
export const blobs = {
  url: (id: string) => `/blob/${id}`,
  async upload(_file: Blob, o?: { maxEdge?: number }) {
    if (!raft.online) throw new OfflineError();
    if (raft.refuse) throw new ApiError(raft.refuse);
    raft.uploads.push(o?.maxEdge ?? 0);
    const id = `blob${raft.uploads.length}`;
    return { id, url: `/blob/${id}`, width: 0, height: 0 };
  },
  async remove(id: string) {
    if (!raft.online) throw new OfflineError();
    raft.removed.push(id);
  },
};

interface Session { me: Person; partner: Person | null; space: { id: string } }
export const useSession = (): Session => useSyncExternalStore(session.subscribe, session.get) as Session;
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
