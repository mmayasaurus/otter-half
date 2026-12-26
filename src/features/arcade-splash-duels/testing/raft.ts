// A Raft in memory for the screen tests. It stands in for '@/core/sdk', so the real services, the real arcade kit and the
// real screens run on top of it. The phone is Avery's; the test writes Blake's documents itself.
import { useCallback, useSyncExternalStore } from 'react';

type Obj = Record<string, unknown>;
interface WriteOpts { private?: boolean; ifRev?: number }
interface Row { id: string; coll: string; data: Obj; rev: number; createdBy: string; createdAt: number; updatedAt: number; private: boolean }
type Op =
  | { op: 'set'; coll: string; id: string; data: unknown; opts?: WriteOpts }
  | { op: 'merge'; coll: string; id: string; patch: unknown; opts?: WriteOpts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string; opts?: WriteOpts };

export class ConflictError extends Error { override name = 'ConflictError'; }
export class OfflineError extends Error { override name = 'OfflineError'; }
export class ApiError extends Error {
  code: string;
  constructor(code: string) {
    super(code);
    this.code = code;
  }
}
export const LIMITS = {};

export const AVERY = { id: 'm_a', name: 'Avery', color: '#0f6e6a', otter: {}, joinedAt: 0 };
export const BLAKE = { id: 'm_b', name: 'Blake', color: '#c2563c', otter: {}, joinedAt: 0 };
let tables = new Map<string, Map<string, Row>>();
let lists = new Map<string, Row[]>();
const watchers = new Set<() => void>();
let count = 0;
let sessionNow: unknown;
let presenceNow = { online: false, at: null as string | null, lastSeen: null, state: {} };
const connectionNow = { online: true, syncing: false, pendingWrites: 0 };

const changed = (): void => {
  lists = new Map();
  for (const fn of [...watchers]) fn();
};
export function reset({ paired = true, online = false }: { paired?: boolean; online?: boolean } = {}): void {
  tables = new Map();
  presenceNow = { ...presenceNow, online };
  sessionNow = { status: 'ready', me: AVERY, partner: paired ? BLAKE : null, space: { id: 'raft-test', createdAt: 0, members: paired ? [AVERY, BLAKE] : [AVERY] } };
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
function grown(cur: unknown, path: readonly string[], by: number): unknown {
  const [head, ...rest] = path;
  if (head === undefined) return Number(cur ?? 0) + by;
  return { ...(isObj(cur) ? cur : {}), [head]: grown(isObj(cur) ? cur[head] : undefined, rest, by) };
}
const table = (coll: string): Map<string, Row> => {
  const t = tables.get(coll) ?? new Map<string, Row>();
  tables.set(coll, t);
  return t;
};

function write(ops: readonly Op[], by = AVERY.id): void {
  for (const o of ops) {
    const want = 'opts' in o ? o.opts?.ifRev : undefined;
    if (want !== undefined && want !== (table(o.coll).get(o.id)?.rev ?? 0)) throw new ConflictError();
  }
  for (const o of ops) {
    const cur = table(o.coll).get(o.id);
    if (o.op === 'del') {
      table(o.coll).delete(o.id);
      continue;
    }
    const data = o.op === 'set' ? structuredClone(o.data) : o.op === 'merge' ? patched(cur?.data, structuredClone(o.patch)) : grown(cur?.data, o.field.split('.'), o.by);
    table(o.coll).set(o.id, {
      id: o.id, coll: o.coll, data: data as Obj, rev: (cur?.rev ?? 0) + 1, createdBy: cur?.createdBy ?? by, createdAt: cur?.createdAt ?? now(), updatedAt: now(),
      private: cur?.private ?? ('opts' in o && o.opts?.private === true),
    });
  }
  changed();
}
/** Blake's phone writes a document. */
export const blakeWrites = (coll: string, id: string, data: unknown): void => write([{ op: 'set', coll, id, data }], BLAKE.id);

const readable = (r: Row | undefined): r is Row => !!r && (!r.private || r.createdBy === AVERY.id);
type AnyRow = Omit<Row, 'data'> & { data: any };
export const db = {
  get: (coll: string, id: string): AnyRow | undefined => {
    const row = table(coll).get(id);
    return readable(row) ? row : undefined;
  },
  list: (coll: string): AnyRow[] => {
    const rows = lists.get(coll) ?? [...table(coll).values()].filter(readable);
    lists.set(coll, rows);
    return rows;
  },
  isLoading: () => false,
  load: () => Promise.resolve(),
  refresh: () => Promise.resolve(true),
  fetch: (coll: string) => Promise.resolve(db.list(coll)),
  flush: () => Promise.resolve(),
  async set(coll: string, id: string, data: unknown, opts?: WriteOpts) {
    write([{ op: 'set', coll, id, data, opts }]);
    return db.get(coll, id);
  },
  async add(coll: string, data: unknown, opts?: WriteOpts) {
    return db.set(coll, newId(), data, opts);
  },
  async merge(coll: string, id: string, patch: unknown, opts?: WriteOpts) {
    write([{ op: 'merge', coll, id, patch, opts }]);
    return db.get(coll, id);
  },
  async inc(coll: string, id: string, field: string, by: number) {
    write([{ op: 'inc', coll, id, field, by }]);
    return db.get(coll, id);
  },
  async del(coll: string, id: string) {
    write([{ op: 'del', coll, id }]);
  },
  async update(coll: string, id: string, fn: (cur: unknown) => unknown, opts?: WriteOpts) {
    const next = fn(structuredClone(db.get(coll, id)?.data));
    if (next !== undefined) write([{ op: 'set', coll, id, data: next, opts }]);
    return db.get(coll, id);
  },
  async batch(ops: Op[]) {
    write(ops);
  },
  subscribe: (_coll: string, cb: () => void) => {
    watchers.add(cb);
    return () => {
      watchers.delete(cb);
    };
  },
};
export const newId = (): string => `t${String(++count).padStart(8, '0')}`;
export const now = (): number => Date.now();
export const idTime = (): number => 0;
export const session = { get: () => sessionNow, subscribe: (cb: () => void) => db.subscribe('', cb), updateMe: () => Promise.resolve() };
export const connection = { get: () => connectionNow, subscribe: session.subscribe };
export const presence = { get: () => presenceNow, subscribe: session.subscribe };
export const channel = () => ({ send: () => undefined, on: () => () => undefined });
export const setPresence = (): void => undefined;
export const setPresenceRoute = (): void => undefined;
export const setPresenceArea = (): void => undefined;
export const setForeground = (): void => undefined;
export const request = () => Promise.reject(new OfflineError());
export const onSyncError = () => () => undefined;
export const blobs = {};

export const useSession = (): any => useSyncExternalStore(session.subscribe, session.get);
export const useMe = () => useSession().me;
export const usePartner = () => useSession().partner;
export const useMembers = () => useSession().space.members;
export const useSpace = () => useSession().space;
export const useConnection = () => useSyncExternalStore(connection.subscribe, connection.get);
export const usePresence = () => useSyncExternalStore(presence.subscribe, presence.get);
export const useChannel = () => () => undefined;
export function useCollection(coll: string) {
  const docs = useSyncExternalStore(useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]), () => db.list(coll));
  return { docs, loading: false };
}
export function useDoc(coll: string, id: string | null | undefined) {
  const row = useSyncExternalStore(useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]), () => (id ? db.get(coll, id) : undefined));
  return { doc: row, data: row?.data, loading: false };
}

reset();
