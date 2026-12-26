// Test double for '@/core/sdk': one in-memory server and any number of phones, with privacy, compare-and-set,
// optimistic offline queues and a settable clock. Used through vi.mock in this kit's tests only.
import { useCallback, useMemo, useSyncExternalStore } from 'react';
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';

type Data = Record<string, unknown>;
interface Row { data: Json; rev: number; by: string; at: number; private: boolean }
type Server = Map<string, Map<string, Row>>;

export class ConflictError extends Error { override name = 'ConflictError'; }
export class OfflineError extends Error { override name = 'OfflineError'; }
export class ApiError extends Error {
  code: string;
  constructor(code: string, message?: string) { super(message ?? code); this.name = 'ApiError'; this.code = code; }
}
export const LIMITS = {};

interface Phone { member: Member; online: boolean; view: Server | null; queue: BatchOp[][] }
export const world = {
  server: new Map() as Server, time: 0, version: 0, ids: 0,
  phones: {} as Record<string, Phone>, active: '', solo: false,
  /** What this phone publishes about itself. */
  presence: {} as Record<string, unknown>,
};
const subs = new Map<string, Set<() => void>>();
const lists = new Map<string, { version: number; docs: Doc[] }>();
const wires = new Map<string, Set<(msg: unknown, from: string) => void>>();
let sessionValue: unknown = { status: 'none', space: null, me: null, partner: null };

const member = (id: string, name: string): Member =>
  ({ id, name, color: '#336699', otter: { fur: '#7a6a45', belly: '#d9c9a0' }, joinedAt: 0 }) as unknown as Member;

/** Fresh Raft with phones 'a' and 'b' (or only 'a'). `at` is the shared clock. */
export function reset(at: number, opts: { solo?: boolean } = {}): void {
  world.server = new Map();
  world.time = at;
  world.version++;
  world.solo = opts.solo === true;
  world.presence = {};
  world.phones = {
    a: { member: member('m_a', 'Robin'), online: true, view: null, queue: [] },
    b: { member: member('m_b', 'Sasha'), online: true, view: null, queue: [] },
  };
  lists.clear();
  use('a');
}
export function use(phone: 'a' | 'b'): void {
  world.active = phone;
  const other = world.solo ? null : world.phones[phone === 'a' ? 'b' : 'a'].member;
  sessionValue = { status: 'ready', space: { id: 'raft-1', createdAt: 0, members: other ? [world.phones.a.member, world.phones.b.member] : [world.phones[phone].member] }, me: world.phones[phone].member, partner: other };
}
const phone = (): Phone => world.phones[world.active];
const clone = (s: Server): Server => new Map([...s].map(([c, docs]) => [c, new Map(docs)]));

function touch(coll?: string): void {
  world.version++;
  for (const [name, set] of subs) if (!coll || name === coll) for (const fn of [...set]) fn();
}
export function setOnline(online: boolean): void {
  const p = phone();
  if (p.online === online) return;
  p.online = online;
  if (!online) p.view = clone(world.server);
  else {
    p.view = null;
    const queued = p.queue;
    p.queue = [];
    for (const ops of queued) apply(world.server, ops, p.member.id);
  }
  touch();
}

const source = (): Server => phone().view ?? world.server;
function row(server: Server, coll: string, id: string): Row | undefined { return server.get(coll)?.get(id); }
const visible = (r: Row | undefined): r is Row => r !== undefined && (!r.private || r.by === phone().member.id);
const toDoc = (coll: string, id: string, r: Row): Doc =>
  ({ coll, id, data: r.data, rev: r.rev, createdBy: r.by, createdAt: r.at, updatedAt: r.at, private: r.private }) as unknown as Doc;

const isObj = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
function mergePatch(cur: unknown, patch: unknown): unknown {
  if (!isObj(patch)) return patch;
  const out: Data = isObj(cur) ? { ...cur } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}

/** All or nothing, like the server. */
function apply(server: Server, ops: BatchOp[], by: string): void {
  const next = clone(server);
  for (const op of ops) {
    if (!next.has(op.coll)) next.set(op.coll, new Map());
    const docs = next.get(op.coll) as Map<string, Row>;
    const cur = docs.get(op.id);
    if (cur?.private && cur.by !== by) throw new ApiError('forbidden');
    const opts = 'opts' in op ? op.opts : undefined;
    if (opts?.ifRev !== undefined && opts.ifRev !== (cur?.rev ?? 0)) throw new ConflictError();
    const base = { rev: (cur?.rev ?? 0) + 1, by: cur?.by ?? by, at: cur?.at ?? world.time, private: cur ? cur.private : opts?.private === true };
    if (op.op === 'set') docs.set(op.id, { ...base, data: JSON.parse(JSON.stringify(op.data)) as Json });
    else if (op.op === 'merge') docs.set(op.id, { ...base, data: mergePatch(cur?.data, JSON.parse(JSON.stringify(op.patch))) as Json });
    else if (op.op === 'inc') {
      // Fields may be dotted paths ('f.pet-cove-kit'), like on the server.
      const data = structuredClone(isObj(cur?.data) ? cur.data : {}) as Data;
      const path = op.field.split('.');
      const leaf = path.pop() as string;
      let at = data;
      for (const part of path) at = (isObj(at[part]) ? at[part] : (at[part] = {})) as Data;
      at[leaf] = Number(at[leaf] ?? 0) + op.by;
      docs.set(op.id, { ...base, data: data as Json });
    } else docs.delete(op.id);
  }
  server.clear();
  for (const [c, docs] of next) server.set(c, docs);
}
function submit(ops: BatchOp[]): void {
  const p = phone();
  const cas = ops.some((o) => 'opts' in o && o.opts?.ifRev !== undefined);
  if (!p.online && cas) throw new OfflineError();
  apply(source(), ops, p.member.id);
  if (!p.online) p.queue.push(ops);
  for (const c of new Set(ops.map((o) => o.coll))) touch(c);
}

const get = (coll: string, id: string): Doc | undefined => {
  const r = row(source(), coll, id);
  return visible(r) ? toDoc(coll, id, r) : undefined;
};
export const db = {
  get,
  list(coll: string): Doc[] {
    const key = `${world.active}|${coll}`;
    const docs = [...(source().get(coll) ?? new Map<string, Row>())].filter(([, r]) => visible(r)).sort(([x], [y]) => (x < y ? -1 : 1)).map(([id, r]) => toDoc(coll, id, r));
    const last = lists.get(key);
    if (last && last.docs.length === docs.length && last.docs.every((d, i) => d.id === docs[i].id && d.rev === docs[i].rev && d.data === docs[i].data)) return last.docs;
    lists.set(key, { version: world.version, docs });
    return docs;
  },
  isLoading: (_coll: string): boolean => false,
  load: async (_coll: string): Promise<void> => undefined,
  /** Online, this phone always holds what the server has. */
  refresh: async (_coll: string): Promise<boolean> => phone().online,
  async fetch(coll: string): Promise<Doc[]> { return db.list(coll); },
  async set(coll: string, id: string, data: Json, opts?: { private?: boolean; ifRev?: number }): Promise<Doc | undefined> { submit([{ op: 'set', coll, id, data, opts }]); return get(coll, id); },
  async add(coll: string, data: Json, opts?: { private?: boolean }): Promise<Doc | undefined> { return db.set(coll, newId(), data, opts); },
  async merge(coll: string, id: string, patch: Json, opts?: { private?: boolean; ifRev?: number }): Promise<Doc | undefined> { submit([{ op: 'merge', coll, id, patch, opts }]); return get(coll, id); },
  async inc(coll: string, id: string, field: string, by: number): Promise<Doc | undefined> { submit([{ op: 'inc', coll, id, field, by }]); return get(coll, id); },
  async del(coll: string, id: string): Promise<void> { submit([{ op: 'del', coll, id }]); },
  async reveal(coll: string, id: string): Promise<Doc | undefined> {
    if (!phone().online) throw new OfflineError();
    const r = row(world.server, coll, id);
    if (!visible(r)) throw new ApiError('not_found');
    world.server.get(coll)?.set(id, { ...r, private: false });
    touch(coll);
    return get(coll, id);
  },
  async update(coll: string, id: string, fn: (cur: unknown) => unknown, opts?: { private?: boolean }): Promise<Doc | undefined> {
    await Promise.resolve();
    if (!phone().online) throw new OfflineError();
    const cur = get(coll, id);
    const next = fn(cur ? structuredClone(cur.data) : undefined);
    if (next === undefined) return cur;
    if (next === null) { if (cur) submit([{ op: 'del', coll, id }]); return undefined; }
    submit([{ op: 'set', coll, id, data: next as Json, opts }]);
    return get(coll, id);
  },
  async batch(ops: BatchOp[]): Promise<void> { if (ops.length) submit(ops); },
  subscribe(coll: string, cb: () => void): () => void {
    if (!subs.has(coll)) subs.set(coll, new Set());
    subs.get(coll)?.add(cb);
    return () => { subs.get(coll)?.delete(cb); };
  },
  flush: async (): Promise<void> => undefined,
};
export const newId = (): string => `id${String(++world.ids).padStart(12, '0')}`;
export const now = (): number => world.time;
export const session = {
  get: () => sessionValue,
  subscribe: (_cb: () => void) => () => undefined,
  updateMe: (_patch: unknown): Promise<void> => Promise.resolve(),
};
export function channel(name: string) {
  return {
    send(msg: unknown): void { for (const fn of [...(wires.get(name) ?? [])]) fn(msg, phone().member.id); },
    on(cb: (msg: unknown, from: string) => void): () => void {
      if (!wires.has(name)) wires.set(name, new Set());
      wires.get(name)?.add(cb);
      return () => { wires.get(name)?.delete(cb); };
    },
  };
}
export const setPresence = (s: Record<string, unknown>): void => { Object.assign(world.presence, s); };
export const setPresenceRoute = (_r: unknown): void => undefined;
export const onSyncError = (_cb: unknown) => () => undefined;
export const blobs = {};

export const useSession = () => useSyncExternalStore(session.subscribe, session.get, session.get) as { status: string; me: Member | null; partner: Member | null; space: unknown };
export const useMe = (): Member => useSession().me as Member;
export const usePartner = (): Member | null => useSession().partner;
export const useMembers = (): Member[] => { const s = useSession(); return [s.me, s.partner].filter((m): m is Member => m !== null); };
export const useSpace = () => useSession().space;
const CONNECTED = { online: true, syncing: false, pendingWrites: 0 };
const AWAY = { ...CONNECTED, online: false };
const connection = () => (phone().online ? CONNECTED : AWAY);
export const useConnection = () => useSyncExternalStore((cb) => db.subscribe('', cb), connection, connection);
const nobody = { online: false, at: null, lastSeen: null, state: {} };
export const usePresence = () => nobody;
export const useChannel = (name: string) => useCallback((msg: unknown) => channel(name).send(msg), [name]);
export function useCollection(coll: string) {
  const subscribe = useCallback((cb: () => void) => db.subscribe(coll, cb), [coll]);
  const docs = useSyncExternalStore(subscribe, () => db.list(coll));
  return useMemo(() => ({ docs, loading: false }), [docs]);
}
export function useDoc(coll: string, id: string | null | undefined) {
  const { docs } = useCollection(coll);
  const doc = docs.find((d) => d.id === id);
  return { doc, data: doc?.data, loading: false };
}
