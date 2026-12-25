// A small in-memory '@/core/sdk' for this module's screen tests: one shared "server", two people who can each
// hold the phone, private documents only their author can see. The services on top of it are the real ones.
//   vi.mock('@/core/sdk', async () => (await import('./testing/fake')).sdk);
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import { vi } from 'vitest';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
type JsonObject = { [key: string]: Json };
interface Opts {
  private?: boolean;
  ifRev?: number;
}
interface FakeDoc {
  coll: string;
  id: string;
  data: Json;
  rev: number;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
  private: boolean;
  pending: boolean;
  locked: boolean;
}
type Op =
  | { op: 'set'; coll: string; id: string; data: Json; opts?: Opts }
  | { op: 'merge'; coll: string; id: string; patch: Json; opts?: Opts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string };

const person = (id: string, name: string, joinedAt: number) => ({ id, name, color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt });
export const A = person('memberA', 'Robin', 1);
export const B = person('memberB', 'Sam', 2);

class ConflictError extends Error {}
class OfflineError extends Error {}
class ApiError extends Error {}

const docs = new Map<string, FakeDoc>();
const lists = new Map<string, FakeDoc[]>();
const listeners = new Set<() => void>();
const handlers = new Map<string, Set<(msg: Json, from: string) => void>>();
let clock = Date.UTC(2026, 11, 25, 12);
let ids = 0;
let me = A;
let paired = true;
let connection = { online: true, syncing: false, pendingWrites: 0 };
let presence: { online: boolean; at: string | null; lastSeen: number | null; state: JsonObject } = { online: false, at: null, lastSeen: null, state: {} };

const buildSession = () => {
  const partner = paired ? (me === A ? B : A) : null;
  return { status: 'ready', me, partner, space: { id: 'raft', name: '', createdAt: 1, members: paired ? [A, B] : [A] } };
};
let session = buildSession();

const changed = (): void => {
  lists.clear();
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const isObject = (v: Json | undefined): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v);
const patched = (target: Json | undefined, patch: Json): Json => {
  if (!isObject(patch)) return patch;
  const out: JsonObject = isObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete out[key];
    else out[key] = patched(out[key], value);
  }
  return out;
};
const at = (coll: string, id: string): string => `${coll}/${id}`;
const mine = (d: FakeDoc | undefined): d is FakeDoc => d !== undefined && (!d.private || d.createdBy === me.id);

function apply(op: Op): void {
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(op.id)) throw new Error(`bad document id ${op.id}`);
  const key = at(op.coll, op.id);
  if (op.op === 'del') return void docs.delete(key);
  const old = docs.get(key);
  const count = op.op === 'inc' && isObject(old?.data) ? Number(old.data[op.field] ?? 0) : 0;
  const data = op.op === 'set' ? op.data : patched(old?.data, op.op === 'merge' ? op.patch : { [op.field]: count + op.by });
  docs.set(key, {
    coll: op.coll, id: op.id, data: JSON.parse(JSON.stringify(data)) as Json, rev: (old?.rev ?? 0) + 1, createdAt: old?.createdAt ?? clock,
    createdBy: old?.createdBy ?? me.id, updatedAt: clock, updatedBy: me.id, private: old?.private ?? ('opts' in op && op.opts?.private === true), pending: false, locked: false,
  });
}

async function batch(ops: Op[]): Promise<void> {
  for (const op of ops) {
    if ('opts' in op && op.opts?.ifRev !== undefined && (docs.get(at(op.coll, op.id))?.rev ?? 0) !== op.opts.ifRev) throw new ConflictError('changed');
  }
  ops.forEach(apply);
  changed();
}

const get = (coll: string, id: string): FakeDoc | undefined => {
  const d = docs.get(at(coll, id));
  return mine(d) ? d : undefined;
};
const list = (coll: string): FakeDoc[] => {
  let found = lists.get(coll);
  if (!found) lists.set(coll, (found = [...docs.values()].filter((d) => d.coll === coll && mine(d))));
  return found;
};
const one = async (op: Op): Promise<FakeDoc | undefined> => {
  await batch([op]);
  return get(op.coll, op.id);
};
const db = {
  get, list, batch,
  load: async (): Promise<void> => undefined,
  isLoading: (): boolean => false,
  set: (coll: string, id: string, data: Json, opts?: Opts) => one({ op: 'set', coll, id, data, opts }),
  merge: (coll: string, id: string, patch: Json, opts?: Opts) => one({ op: 'merge', coll, id, patch, opts }),
  inc: (coll: string, id: string, field: string, by: number) => one({ op: 'inc', coll, id, field, by }),
  del: async (coll: string, id: string): Promise<void> => batch([{ op: 'del', coll, id }]),
  subscribe: (_coll: string, fn: () => void) => subscribe(fn),
};

/** Every message sent on a channel, for the tests to read. */
const sent = vi.fn<(name: string, msg: Json) => void>();
const channel = (name: string) => ({
  send: (msg: Json) => sent(name, msg),
  on(fn: (msg: Json, from: string) => void) {
    const set = handlers.get(name) ?? new Set();
    handlers.set(name, set.add(fn));
    return () => void set.delete(fn);
  },
});

const use = <T,>(read: () => T): T => useSyncExternalStore(subscribe, read, read);
const setPresence = vi.fn<(state: JsonObject) => void>();

export const sdk = {
  db, channel, setPresence, ConflictError, OfflineError, ApiError,
  LIMITS: { batchOps: 100 },
  now: () => clock,
  newId: () => `id${++ids}`,
  session: { get: () => session, subscribe },
  onSyncError: () => () => undefined,
  blobs: { url: (id: string) => `/blob/${id}` },
  useCollection: (coll: string) => ({ docs: use(() => list(coll)), loading: false }),
  useDoc(coll: string, id: string | null) {
    const doc = use(() => (id ? get(coll, id) : undefined));
    return { doc, data: doc?.data, loading: false };
  },
  useSession: () => use(() => session),
  useMe: () => use(() => session.me),
  usePartner: () => use(() => session.partner),
  useSpace: () => use(() => session.space),
  useMembers: () => use(() => session.space.members),
  useConnection: () => use(() => connection),
  usePresence: () => use(() => presence),
  useChannel(name: string, handler: (msg: Json, from: string) => void) {
    const latest = useRef(handler);
    latest.current = handler;
    useEffect(() => channel(name).on((msg, from) => latest.current(msg, from)), [name]);
    return useCallback((msg: Json) => channel(name).send(msg), [name]);
  },
};

export const fake = {
  sent, setPresence,
  reset({ solo = false } = {}): void {
    docs.clear();
    clock = Date.UTC(2026, 11, 25, 12);
    me = A;
    paired = !solo;
    connection = { online: true, syncing: false, pendingWrites: 0 };
    presence = { online: false, at: null, lastSeen: null, state: {} };
    session = buildSession();
    sent.mockClear();
    setPresence.mockClear();
    changed();
  },
  /** Hand the phone to the other person. */
  hold(who: typeof A): void {
    me = who;
    session = buildSession();
    changed();
  },
  pass(ms: number): void {
    clock += ms;
    changed();
  },
  partnerIs(state: JsonObject | null): void {
    presence = { ...presence, online: state !== null, state: state ?? {} };
    changed();
  },
  receive(name: string, msg: Json): void {
    handlers.get(name)?.forEach((fn) => fn(msg, session.partner?.id ?? ''));
  },
  write: (coll: string, id: string, data: Json, opts?: Opts): Promise<unknown> => db.set(coll, id, data, opts),
  /** Everything on the server, whoever may read it. */
  all: (coll: string): FakeDoc[] => [...docs.values()].filter((d) => d.coll.startsWith(coll)),
};
