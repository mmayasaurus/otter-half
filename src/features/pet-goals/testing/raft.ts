// Test double for '@/core/sdk', used only by this module's tests through vi.mock: two phones that are always in signal
// share one in-memory server with private documents, compare-and-set and a clock the test can move.
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';

type Data = Record<string, unknown>;
interface Row { data: Json; rev: number; by: string; at: number; private: boolean }
type Phone = 'a' | 'b';

export class ConflictError extends Error { override name = 'ConflictError'; }
export class OfflineError extends Error { override name = 'OfflineError'; }
export class ApiError extends Error {
  code: string;
  constructor(code: string) { super(code); this.name = 'ApiError'; this.code = code; }
}
export const LIMITS = {};

const person = (id: string, name: string): Member =>
  ({ id, name, color: '#336699', otter: { fur: '#7a6a45', belly: '#d9c9a0' }, joinedAt: 0 }) as unknown as Member;
const members: Record<Phone, Member> = { a: person('m_a', 'Robin'), b: person('m_b', 'Sasha') };

export const world = {
  time: 0,
  /** while set, nothing finishes loading (what is already here can still be read, like a slow start) */
  loading: null as Promise<void> | null,
};
let server = new Map<string, Map<string, Row>>();
let me: Phone = 'a';
let ids = 0;
let sessionValue: unknown;
const views = new Map<string, Doc[]>();
const listeners = new Map<string, Set<() => void>>();

/** Hold the phone of one of the two. */
export function use(phone: Phone): void {
  me = phone;
  sessionValue = { status: 'ready', space: { id: 'raft-1', createdAt: 0, members: [members.a, members.b] }, me: members[phone], partner: members[phone === 'a' ? 'b' : 'a'] };
}
/** An empty Raft at this moment, with A's phone in hand. */
export function reset(at: number): void {
  server = new Map();
  views.clear();
  world.time = at;
  use('a');
}
reset(0);

const isObj = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
const plain = <T>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
function merged(cur: unknown, patch: unknown): unknown {
  if (!isObj(patch)) return patch;
  const out: Data = isObj(cur) ? { ...cur } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = merged(out[k], v);
  }
  return out;
}
function added(cur: unknown, field: string, by: number): Data {
  const data = isObj(cur) ? structuredClone(cur) : {};
  const path = field.split('.');
  const leaf = path.pop() as string;
  let at = data;
  for (const part of path) at = (isObj(at[part]) ? at[part] : (at[part] = {})) as Data;
  at[leaf] = Number(at[leaf] ?? 0) + by;
  return data;
}

/** All or nothing, like the real server. */
function write(ops: BatchOp[]): void {
  const next = new Map([...server].map(([coll, docs]) => [coll, new Map(docs)]));
  for (const op of ops) {
    const docs = next.get(op.coll) ?? new Map<string, Row>();
    next.set(op.coll, docs);
    const cur = docs.get(op.id);
    const opts = 'opts' in op ? op.opts : undefined;
    if (cur?.private && cur.by !== members[me].id) throw new ApiError('forbidden');
    if (opts?.ifRev !== undefined && opts.ifRev !== (cur?.rev ?? 0)) throw new ConflictError();
    if (op.op === 'del') { docs.delete(op.id); continue; }
    const data = op.op === 'set' ? plain(op.data) : op.op === 'merge' ? merged(cur?.data, plain(op.patch)) : added(cur?.data, op.field, op.by);
    docs.set(op.id, {
      data: data as Json, rev: (cur?.rev ?? 0) + 1, by: cur?.by ?? members[me].id, at: cur?.at ?? world.time,
      private: cur ? cur.private : opts?.private === true,
    });
  }
  server = next;
  for (const coll of new Set(ops.map((o) => o.coll))) tell(coll);
}
function tell(coll: string): void { for (const fn of [...(listeners.get(coll) ?? [])]) fn(); }

function list(coll: string): Doc[] {
  const docs = [...(server.get(coll) ?? [])].filter(([, r]) => !r.private || r.by === members[me].id).sort(([x], [y]) => (x < y ? -1 : 1))
    .map(([id, r]) => ({ coll, id, data: r.data, rev: r.rev, createdBy: r.by, createdAt: r.at, updatedAt: r.at, private: r.private }) as unknown as Doc);
  // The same array for the same content, so that React can compare snapshots.
  const key = `${me}|${coll}`;
  const last = views.get(key);
  if (last?.length === docs.length && last.every((d, i) => d.id === docs[i].id && d.data === docs[i].data && d.private === docs[i].private)) return last;
  views.set(key, docs);
  return docs;
}
const get = (coll: string, id: string): Doc | undefined => list(coll).find((d) => d.id === id);

type Opts = { private?: boolean; ifRev?: number };
export const db = {
  get,
  list,
  isLoading: (_coll: string): boolean => false,
  load: async (_coll: string): Promise<void> => { await world.loading; },
  fetch: async (coll: string): Promise<Doc[]> => list(coll),
  flush: async (): Promise<void> => undefined,
  async set(coll: string, id: string, data: Json, opts?: Opts): Promise<Doc | undefined> { write([{ op: 'set', coll, id, data, opts }]); return get(coll, id); },
  add: (coll: string, data: Json, opts?: Opts): Promise<Doc | undefined> => db.set(coll, newId(), data, opts),
  async merge(coll: string, id: string, patch: Json, opts?: Opts): Promise<Doc | undefined> { write([{ op: 'merge', coll, id, patch, opts }]); return get(coll, id); },
  async inc(coll: string, id: string, field: string, by: number): Promise<Doc | undefined> { write([{ op: 'inc', coll, id, field, by }]); return get(coll, id); },
  async del(coll: string, id: string): Promise<void> { write([{ op: 'del', coll, id }]); },
  async batch(ops: BatchOp[]): Promise<void> { if (ops.length > 0) write(ops); },
  async update(coll: string, id: string, fn: (cur: unknown) => unknown, opts?: Opts): Promise<Doc | undefined> {
    await Promise.resolve();
    const cur = get(coll, id);
    const next = fn(cur ? structuredClone(cur.data) : undefined);
    if (next === undefined) return cur;
    write([next === null ? { op: 'del', coll, id } : { op: 'set', coll, id, data: next as Json, opts }]);
    return get(coll, id);
  },
  async reveal(coll: string, id: string): Promise<Doc | undefined> {
    const docs = server.get(coll);
    const cur = docs?.get(id);
    if (!docs || !cur || !get(coll, id)) throw new ApiError('not_found');
    docs.set(id, { ...cur, private: false });
    tell(coll);
    return get(coll, id);
  },
  subscribe(coll: string, cb: () => void): () => void {
    const set = listeners.get(coll) ?? new Set();
    listeners.set(coll, set.add(cb));
    return () => { set.delete(cb); };
  },
};
export const newId = (): string => `id${String(++ids).padStart(12, '0')}`;
export const now = (): number => world.time;
export const session = {
  get: () => sessionValue,
  subscribe: (_cb: () => void) => () => undefined,
  updateMe: (_patch: unknown): Promise<void> => Promise.resolve(),
};
export const channel = (_name: string) => ({ send: (_msg: unknown): void => undefined, on: (_cb: unknown) => (): void => undefined });
export const setPresence = (_s: unknown): void => undefined;
export const setPresenceRoute = (_r: unknown): void => undefined;
export const onSyncError = (_cb: unknown) => () => undefined;
export const blobs = {};

export const useSession = () => useSyncExternalStore(session.subscribe, session.get, session.get) as { me: Member | null; partner: Member | null; space: unknown };
export const useMe = (): Member => useSession().me as Member;
export const usePartner = (): Member | null => useSession().partner;
export const useMembers = (): Member[] => [members.a, members.b];
export const useSpace = () => useSession().space;
const connection = { online: true, syncing: false, pendingWrites: 0 };
export const useConnection = () => connection;
const nobody = { online: false, at: null, lastSeen: null, state: {} };
export const usePresence = () => nobody;
export const useChannel = (_name: string) => useCallback((_msg: unknown): void => undefined, []);
export function useCollection(coll: string) {
  const subscribe = useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]);
  const docs = useSyncExternalStore(subscribe, () => list(coll));
  return useMemo(() => ({ docs, loading: false }), [docs]);
}
export function useDoc(coll: string, id: string | null | undefined) {
  const doc = useCollection(coll).docs.find((d) => d.id === id);
  return { doc, data: doc?.data, loading: false };
}
