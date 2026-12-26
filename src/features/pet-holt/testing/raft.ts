// One Raft in memory for the screen tests, standing in for '@/core/sdk'. Two people take turns at one phone.
// Claims (`ifRev`) behave like the real thing: shown at once, answered after `raft.lag`, rolled back when refused.
import { useCallback, useSyncExternalStore } from 'react';

type Data = Record<string, unknown>;
interface Row { data: Data; rev: number; by: string; private: boolean; pending: boolean }
interface Opts { ifRev?: number; private?: boolean }
interface Op { op: 'set' | 'merge' | 'inc' | 'del'; coll: string; id: string; data?: unknown; patch?: unknown; field?: string; by?: number; opts?: Opts }

export class ConflictError extends Error { override name = 'ConflictError'; }
export class OfflineError extends Error { override name = 'OfflineError'; }
export class ApiError extends Error { override name = 'ApiError'; }
export const LIMITS = {};

export const raft = {
  time: 0, online: true, who: 0 as 0 | 1, paired: true, lag: 5,
  /** runs just before the server looks at a claim: the partner's phone was faster */
  rival: null as (() => void) | null,
};
const PEOPLE = ['Robin', 'Sasha'].map((name, i) => ({ id: `m_${i ? 'b' : 'a'}`, name, color: '#336699', otter: {}, joinedAt: i }));
let colls = new Map<string, Map<string, Row>>();
let memo = new Map<string, unknown>();
let ears = new Set<() => void>();
let ids = 0;
let sessionNow: unknown;
let connectionNow = { online: true, syncing: false, pendingWrites: 0 };

const table = (coll: string) => { let t = colls.get(coll); if (!t) colls.set(coll, (t = new Map())); return t; };
const changed = () => { memo = new Map(); for (const tell of [...ears]) tell(); };
const listen = (cb: () => void) => { ears.add(cb); return () => { ears.delete(cb); }; };
const once = <T>(key: string, make: () => T): T => { if (!memo.has(key)) memo.set(key, make()); return memo.get(key) as T; };
export const idOf = (who: 0 | 1) => PEOPLE[who]!.id;

export function hold(who: 0 | 1): void {
  raft.who = who;
  sessionNow = {
    status: 'ready', me: PEOPLE[who], partner: raft.paired ? PEOPLE[1 - who] : null,
    space: { id: 'raft-test', createdAt: 0, members: raft.paired ? PEOPLE : PEOPLE.slice(0, 1) },
  };
  changed();
}
export function setOnline(online: boolean): void {
  raft.online = online;
  connectionNow = { ...connectionNow, online };
  changed();
}
export function reset(time: number, paired = true): void {
  Object.assign(raft, { time, paired, lag: 5, rival: null });
  colls = new Map();
  ears = new Set();
  setOnline(true);
  hold(0);
}

const isData = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
function patched(cur: unknown, patch: unknown): unknown {
  if (!isData(patch)) return patch;
  const out: Data = isData(cur) ? { ...cur } : {};
  for (const [k, v] of Object.entries(patch)) if (v === null) delete out[k]; else out[k] = patched(out[k], v);
  return out;
}
const plus = (cur: unknown, path: string[], by: number): unknown => (path.length === 0 ? Number(cur ?? 0) + by
  : { ...(isData(cur) ? cur : {}), [path[0]!]: plus(isData(cur) ? cur[path[0]!] : undefined, path.slice(1), by) });

function apply(ops: readonly Op[], pending: boolean): void {
  for (const o of ops) {
    const t = table(o.coll);
    const cur = t.get(o.id);
    if (o.op === 'del') { t.delete(o.id); continue; }
    const data = o.op === 'set' ? structuredClone(o.data) : o.op === 'merge' ? patched(cur?.data, structuredClone(o.patch)) : plus(cur?.data, o.field!.split('.'), o.by!);
    t.set(o.id, { data: data as Data, rev: (cur?.rev ?? 0) + 1, by: cur?.by ?? idOf(raft.who), private: cur?.private ?? o.opts?.private === true, pending });
  }
  changed();
}

async function write(ops: readonly Op[]): Promise<void> {
  if (!ops.some((o) => o.opts?.ifRev !== undefined)) { apply(ops, false); return; }
  if (!raft.online) throw new OfflineError();
  const before = ops.map((o) => table(o.coll).get(o.id));
  const rewind = () => ops.forEach((o, i) => { const was = before[i]; if (was) table(o.coll).set(o.id, was); else table(o.coll).delete(o.id); });
  apply(ops, true);
  await new Promise((done) => setTimeout(done, raft.lag));
  rewind();
  const { rival } = raft;
  raft.rival = null;
  rival?.();
  const refused = ops.some((o) => o.opts?.ifRev !== undefined && o.opts.ifRev !== (table(o.coll).get(o.id)?.rev ?? 0));
  if (refused) { changed(); throw new ConflictError('conflict'); }
  apply(ops, false);
}

const docOf = (coll: string, id: string, r: Row) => ({ coll, id, data: r.data, rev: r.rev, createdBy: r.by, createdAt: 0, updatedAt: 0, private: r.private, pending: r.pending });
const mine = (r: Row) => !r.private || r.by === idOf(raft.who);
/* eslint-disable @typescript-eslint/no-explicit-any -- the callers bring their own document types */
export const db = {
  get: (coll: string, id: string): any => once(`${coll}/${id}`, () => { const r = table(coll).get(id); return r && mine(r) ? docOf(coll, id, r) : undefined; }),
  list: (coll: string): any[] => once(coll, () => [...table(coll)].filter(([, r]) => mine(r)).map(([id, r]) => docOf(coll, id, r))),
  isLoading: () => false,
  load: async () => undefined,
  refresh: async () => raft.online,
  fetch: async (coll: string) => db.list(coll),
  set: async (coll: string, id: string, data: unknown, opts?: Opts) => { await write([{ op: 'set', coll, id, data, ...(opts ? { opts } : {}) }]); return db.get(coll, id); },
  add: async (coll: string, data: unknown, opts?: Opts) => db.set(coll, newId(), data, opts),
  merge: async (coll: string, id: string, patch: unknown, opts?: Opts) => { await write([{ op: 'merge', coll, id, patch, ...(opts ? { opts } : {}) }]); return db.get(coll, id); },
  inc: async (coll: string, id: string, field: string, by: number) => { await write([{ op: 'inc', coll, id, field, by }]); return db.get(coll, id); },
  del: async (coll: string, id: string) => write([{ op: 'del', coll, id }]),
  update: async (coll: string, id: string, change: (cur: any) => unknown, opts?: Opts) => {
    if (!raft.online) throw new OfflineError();
    const next = change(structuredClone(db.get(coll, id)?.data));
    if (next !== undefined) await write([{ op: 'set', coll, id, data: next, ...(opts ? { opts } : {}) }]);
    return db.get(coll, id);
  },
  batch: async (ops: readonly Op[]) => write(ops),
  subscribe: (_coll: string, cb: () => void) => listen(cb),
  flush: async () => undefined,
};
export const newId = () => `t${String(++ids).padStart(8, '0')}`;
export const now = () => raft.time;
export const session = { get: () => sessionNow, subscribe: listen, updateMe: async () => undefined };
export const connection = { get: () => connectionNow, subscribe: listen };
export const presence = { get: () => AWAY, subscribe: listen };
export const channel = () => ({ send: () => undefined, on: () => () => undefined });
export const setPresence = () => undefined;
export const setPresenceRoute = () => undefined;
export const setPresenceArea = () => undefined;
export const setForeground = () => undefined;
export const onSyncError = () => () => undefined;
export const blobs = {};

const AWAY = { online: false, at: null, lastSeen: null, state: {} };
const silent = () => undefined;
export const useSession = (): any => useSyncExternalStore(listen, session.get);
export const useMe = () => useSession().me;
export const usePartner = () => useSession().partner;
export const useSpace = () => useSession().space;
export const useMembers = () => useSession().space.members;
export const useConnection = () => useSyncExternalStore(listen, connection.get);
export const usePresence = () => AWAY;
export const useChannel = () => silent;
export const useCollection = (coll: string) => ({ docs: useSyncExternalStore(listen, useCallback(() => db.list(coll), [coll])), loading: false });
export function useDoc(coll: string, id: string | null | undefined) {
  const doc = useSyncExternalStore(listen, () => (id ? db.get(coll, id) : undefined));
  return { doc, data: doc?.data, loading: false };
}

reset(0);
