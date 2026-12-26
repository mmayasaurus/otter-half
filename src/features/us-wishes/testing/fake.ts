// An in-memory '@/core/sdk' for the screen tests: one shared store, two people who can each hold the phone, and
// private documents only their author sees. The kits and services on top of it are the real ones.
import { useCallback, useEffect, useRef, useSyncExternalStore } from 'react';
import type { BatchOp, Doc, Json, Presence } from '@/core/sdk';

type JsonObject = { [key: string]: Json };
type Handler = (msg: Json, from: string) => void;

const person = (id: string, name: string, color: string) => ({ id, name, color, otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt: 1 });
export const A = person('memberA', 'Robin', '#2a9d8f');
export const B = person('memberB', 'Sam', '#c2557a');

class ConflictError extends Error {}
class OfflineError extends Error {}
class ApiError extends Error {}

const START = Date.UTC(2026, 11, 25, 12); // a Friday
const AWAY: Presence = { online: false, at: null, lastSeen: null, state: {} };
const docs = new Map<string, Doc<Json>>();
const views = new Map<string, Doc<Json>[]>();
const listeners = new Set<() => void>();
const channels = new Map<string, Set<Handler>>();
/** Batches the server turned down: a screen test that ends with any has found a bug. */
const refused: unknown[] = [];
const sent: { name: string; msg: Json }[] = [];
/** Every write as it was asked for, and by whom: privacy is checked here and not only on the result. */
const log: { by: string; op: BatchOp }[] = [];
const blobsHeld = new Set<string>();
let uploads: 'work' | 'fail' = 'work';
let clock = START;
let ids = 0;
let me = A;
let paired = true;
let connection = { online: true, syncing: false, pendingWrites: 0 };
let presence = AWAY;

const build = () => ({ status: 'ready', me, partner: paired ? (me === A ? B : A) : null, space: { id: 'raft', name: '', createdAt: 1, members: paired ? [A, B] : [A] } });
let session = build();

const changed = (): void => {
  views.clear();
  listeners.forEach((fn) => fn());
};
const subscribe = (fn: () => void): (() => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const isObject = (v: Json | undefined): v is JsonObject => typeof v === 'object' && v !== null && !Array.isArray(v);
function patched(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: JsonObject = isObject(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete out[key];
    else out[key] = patched(out[key], value);
  }
  return out;
}
const at = (coll: string, id: string): string => `${coll}/${id}`;
const visible = (d: Doc<Json> | undefined): d is Doc<Json> => d !== undefined && (!d.private || d.createdBy === me.id);

function apply(op: BatchOp): void {
  if (!/^[A-Za-z0-9._-]{1,80}$/.test(op.id)) throw new Error(`bad document id ${op.id}`);
  const key = at(op.coll, op.id);
  const hidden = docs.get(key);
  if (hidden?.private && hidden.createdBy !== me.id) throw new ApiError('This document belongs to your partner');
  if (op.op === 'del') return void docs.delete(key);
  const old = docs.get(key);
  const was = op.op === 'inc' && isObject(old?.data) ? Number(old.data[op.field] ?? 0) : 0;
  const data = op.op === 'set' ? op.data : patched(old?.data, op.op === 'merge' ? op.patch : { [op.field]: was + op.by });
  docs.set(key, {
    coll: op.coll, id: op.id, data: JSON.parse(JSON.stringify(data)) as Json, rev: (old?.rev ?? 0) + 1, createdAt: old?.createdAt ?? clock,
    createdBy: old?.createdBy ?? me.id, updatedAt: clock, updatedBy: me.id,
    private: old?.private ?? ('opts' in op && op.opts?.private === true), pending: false, locked: false,
  });
}
async function batch(ops: BatchOp[]): Promise<void> {
  if (ops.length > 100) throw new Error('too many operations in one batch');
  for (const op of ops) {
    const ifRev = 'opts' in op ? op.opts?.ifRev : undefined;
    if (ifRev !== undefined && (docs.get(at(op.coll, op.id))?.rev ?? 0) !== ifRev) throw new ConflictError('changed');
  }
  ops.forEach((op) => log.push({ by: me.id, op }));
  const before = new Map(docs);
  try {
    ops.forEach(apply);
  } catch (error) {
    docs.clear();
    before.forEach((d, key) => docs.set(key, d));
    refused.push(error);
    throw error;
  }
  changed();
}
const get = (coll: string, id: string): Doc<Json> | undefined => {
  const d = docs.get(at(coll, id));
  return visible(d) ? d : undefined;
};
const list = (coll: string): Doc<Json>[] => {
  let found = views.get(coll);
  if (!found) views.set(coll, (found = [...docs.values()].filter((d) => d.coll === coll && visible(d))));
  return found;
};
type Opts = { private?: boolean; ifRev?: number };
const one = async (op: BatchOp): Promise<Doc<Json> | undefined> => {
  await batch([op]);
  return get(op.coll, op.id);
};
const db = {
  get, list, batch, subscribe: (_coll: string, fn: () => void) => subscribe(fn),
  load: async (): Promise<void> => undefined,
  fetch: async (coll: string) => list(coll),
  refresh: async (): Promise<boolean> => connection.online,
  /** Offline it waits for the connection, however long that takes. */
  flush: (): Promise<void> => new Promise((resolve) => {
    if (connection.online) return resolve();
    const off = subscribe(() => {
      if (!connection.online) return;
      off();
      resolve();
    });
  }),
  isLoading: (): boolean => false,
  set: (coll: string, id: string, data: Json, opts?: Opts) => one({ op: 'set', coll, id, data, opts }),
  merge: (coll: string, id: string, patch: Json, opts?: Opts) => one({ op: 'merge', coll, id, patch, opts } as BatchOp),
  inc: (coll: string, id: string, field: string, by: number) => one({ op: 'inc', coll, id, field, by }),
  async update(coll: string, id: string, fn: (cur: Json | undefined) => Json | null | undefined) {
    if (!connection.online) throw new OfflineError('offline');
    const next = fn(get(coll, id)?.data);
    return next === undefined ? get(coll, id) : next === null ? void apply({ op: 'del', coll, id }) : one({ op: 'set', coll, id, data: next });
  },
  del: (coll: string, id: string): Promise<void> => batch([{ op: 'del', coll, id }]),
  async reveal(coll: string, id: string): Promise<void> {
    if (!connection.online) throw new OfflineError('offline');
    const d = docs.get(at(coll, id));
    if (d) docs.set(at(coll, id), { ...d, private: false });
    changed();
  },
};
const channel = (name: string) => ({
  send: (msg: Json) => void sent.push({ name, msg }),
  on(fn: Handler) {
    const set = channels.get(name) ?? new Set<Handler>();
    channels.set(name, set.add(fn));
    return () => void set.delete(fn);
  },
});
const use = <T>(read: () => T): T => useSyncExternalStore(subscribe, read, read);

export const sdk = {
  db, channel, connection: { get: () => connection, subscribe }, ConflictError, OfflineError, ApiError,
  LIMITS: { batchOps: 100 },
  now: () => clock,
  newId: () => `id${++ids}`,
  session: { get: () => session, subscribe },
  setPresence: () => undefined,
  onSyncError: () => () => undefined,
  blobs: {
    url: (id: string) => `/blob/${id}`,
    async upload() {
      if (!connection.online) throw new OfflineError('offline');
      if (uploads === 'fail') throw new ApiError('the upload broke off');
      const id = `blob${++ids}`;
      blobsHeld.add(id);
      return { id, type: 'image/webp', size: 1, width: 4, height: 3 };
    },
    remove: async (id: string): Promise<void> => void blobsHeld.delete(id),
  },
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
  useChannel(name: string, handler: Handler) {
    const latest = useRef(handler);
    useEffect(() => {
      latest.current = handler;
    });
    useEffect(() => channel(name).on((msg, from) => latest.current(msg, from)), [name]);
    return useCallback((msg: Json) => channel(name).send(msg), [name]);
  },
};

export const fake = {
  db, sent, refused, log, blobs: blobsHeld,
  uploads(how: typeof uploads): void {
    uploads = how;
  },
  reset({ solo = false } = {}): void {
    docs.clear();
    clock = START;
    me = A;
    paired = !solo;
    B.joinedAt = 1;
    connection = { online: true, syncing: false, pendingWrites: 0 };
    presence = AWAY;
    session = build();
    sent.length = 0;
    refused.length = 0;
    log.length = 0;
    blobsHeld.clear();
    uploads = 'work';
    changed();
  },
  /** The second person turns up. */
  join(): void {
    paired = true;
    B.joinedAt = clock;
    session = build();
    changed();
  },
  /** Hand the phone to the other person. */
  hold(who: typeof A): void {
    me = who;
    session = build();
    changed();
  },
  pass(ms: number): void {
    clock += ms;
    changed();
  },
  online(on: boolean): void {
    connection = { ...connection, online: on };
    changed();
  },
  partnerAt(path: string | null): void {
    presence = { ...AWAY, online: path !== null, at: path };
    changed();
  },
  receive(name: string, msg: Json): void {
    channels.get(name)?.forEach((fn) => fn(msg, session.partner?.id ?? ''));
  },
  /** Everything stored, whoever may read it. */
  all: (coll: string): Doc<Json>[] => [...docs.values()].filter((d) => d.coll.startsWith(coll)),
};
