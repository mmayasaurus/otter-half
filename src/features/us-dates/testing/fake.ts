// An in-memory '@/core/sdk' for the screen tests of Dates. One server, one phone that two people take turns holding.
// Everything above it (services, both kits, the screens) is real.
import { useSyncExternalStore } from 'react';
import { vi } from 'vitest';
import type { Json } from '@/core/sdk';

type Fields = Record<string, Json>;
interface WriteOptions { private?: boolean; sealed?: boolean; ifRev?: number }
interface Write { op: 'set' | 'merge' | 'inc' | 'del'; coll: string; id: string; data?: Json; patch?: Json; field?: string; by?: number; opts?: WriteOptions }
interface Stored {
  coll: string; id: string; data: Json; rev: number; private: boolean; sealed: boolean; pending: boolean; locked: boolean;
  createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
}

const otter = { fur: '#8a5a3c', belly: '#e8cfa8' };
export const ROBIN = { id: 'mRobin', name: 'Robin', color: '#2a9d8f', otter, joinedAt: 1 };
export const SAM = { id: 'mSam', name: 'Sam', color: '#e76f51', otter, joinedAt: 2 };
type Person = typeof ROBIN;
/** Friday 12 June 2026, noon UTC. */
export const START = Date.UTC(2026, 5, 12, 12);

class ConflictError extends Error { override name = 'ConflictError'; }
class OfflineError extends Error { override name = 'OfflineError'; }
class ApiError extends Error {
  override name = 'ApiError';
  constructor(readonly code: string) { super(code); }
}

let docs = new Map<string, Stored>();
let snapshot = new Map<string, Stored[]>();
const listeners = new Set<() => void>();
let time = START;
let counter = 0;
let holder: Person = ROBIN;
let couple = true;
let line = { online: true, syncing: false, pendingWrites: 0 };
const presence = { online: false, at: null as string | null, lastSeen: null as number | null, state: {} as Fields };

const who = () => {
  const partner = couple ? (holder === ROBIN ? SAM : ROBIN) : null;
  return { status: 'ready' as const, me: holder, partner, space: { id: 'raft', name: '', createdAt: 1, members: couple ? [ROBIN, SAM] : [holder] } };
};
let session = who();
const publish = (): void => {
  snapshot = new Map();
  for (const listen of [...listeners]) listen();
};
const subscribe = (fn: () => void) => {
  listeners.add(fn);
  return () => void listeners.delete(fn);
};
const live = <T,>(read: () => T): T => useSyncExternalStore(subscribe, read, read);

const fields = (v: Json | undefined): v is Fields => v !== null && typeof v === 'object' && !Array.isArray(v);
const mergePatch = (into: Json | undefined, patch: Json): Json => {
  if (!fields(patch)) return patch;
  const next = new Map(Object.entries(fields(into) ? into : {}));
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) next.delete(key);
    else if (value !== undefined) next.set(key, mergePatch(next.get(key), value));
  }
  return Object.fromEntries(next);
};

const at = (coll: string, id: string): string => `${coll}|${id}`;
const seesIt = (d: Stored): boolean => !d.private || d.createdBy === holder.id;
const get = (coll: string, id: string): Stored | undefined => {
  const d = docs.get(at(coll, id));
  return d && seesIt(d) ? d : undefined;
};
const list = (coll: string): Stored[] => {
  let found = snapshot.get(coll);
  if (!found) snapshot.set(coll, found = [...docs.values()].filter((d) => d.coll === coll && seesIt(d)));
  return found;
};
async function batch(writes: Write[]): Promise<void> {
  for (const w of writes) {
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(w.id)) throw new ApiError('bad_id');
    if (w.opts?.ifRev !== undefined && w.opts.ifRev !== (docs.get(at(w.coll, w.id))?.rev ?? 0)) throw new ConflictError('conflict');
  }
  for (const w of writes) {
    const key = at(w.coll, w.id);
    const old = docs.get(key);
    if (w.op === 'del') {
      docs.delete(key);
      continue;
    }
    const count = old && fields(old.data) && w.field ? Number(old.data[w.field] ?? 0) : 0;
    const data = w.op === 'set' ? w.data ?? null : mergePatch(old?.data, w.op === 'merge' ? w.patch ?? {} : { [w.field ?? '']: count + (w.by ?? 1) });
    docs.set(key, {
      coll: w.coll, id: w.id, data: structuredClone(data), rev: (old?.rev ?? 0) + 1, pending: false, locked: false,
      private: old?.private ?? w.opts?.private === true, sealed: old?.sealed ?? w.opts?.sealed === true,
      createdAt: old?.createdAt ?? time, createdBy: old?.createdBy ?? holder.id, updatedAt: time, updatedBy: holder.id,
    });
  }
  publish();
}
const write = async (w: Write): Promise<Stored | undefined> => {
  await batch([w]);
  return get(w.coll, w.id);
};
const upload = vi.fn(async () => ({ id: `photo${++counter}`, url: '/photo', width: 800, height: 600 }));
const removed = vi.fn(async () => undefined);

export const sdk = {
  ConflictError, OfflineError, ApiError, LIMITS: { batchOps: 100 },
  db: {
    get, list, batch, subscribe: (_coll: string, fn: () => void) => subscribe(fn),
    load: async () => undefined, refresh: async () => undefined, flush: async () => undefined, isLoading: () => false,
    fetch: async (coll: string, id: string) => get(coll, id),
    set: (coll: string, id: string, data: Json, opts?: WriteOptions) => write({ op: 'set', coll, id, data, opts }),
    merge: (coll: string, id: string, patch: Json, opts?: WriteOptions) => write({ op: 'merge', coll, id, patch, opts }),
    inc: (coll: string, id: string, field: string, by: number) => write({ op: 'inc', coll, id, field, by }),
    del: (coll: string, id: string) => batch([{ op: 'del', coll, id }]),
  },
  blobs: { upload, remove: removed, url: (id: string) => `/api/blobs/${id}` },
  connection: { get: () => line, subscribe },
  session: { get: () => session, subscribe },
  channel: () => ({ send: () => undefined, on: () => () => undefined }),
  setPresence: () => undefined,
  onSyncError: () => () => undefined,
  now: () => time,
  newId: () => `n${String(++counter).padStart(6, '0')}`,
  useCollection: (coll: string) => ({ docs: live(() => list(coll)), loading: false }),
  useDoc: (coll: string, id: string | null) => {
    const doc = live(() => (id === null ? undefined : get(coll, id)));
    return { doc, data: doc?.data, loading: false };
  },
  useSession: () => live(() => session),
  useMe: () => live(() => session.me),
  usePartner: () => live(() => session.partner),
  useSpace: () => live(() => session.space),
  useMembers: () => live(() => session.space.members),
  useConnection: () => live(() => line),
  usePresence: () => live(() => presence),
  useChannel: () => () => undefined,
};

export const fake = {
  upload, removed,
  reset({ solo = false } = {}): void {
    docs = new Map();
    time = START;
    counter = 0;
    holder = ROBIN;
    couple = !solo;
    line = { online: true, syncing: false, pendingWrites: 0 };
    session = who();
    upload.mockClear();
    removed.mockClear();
    publish();
  },
  hold(person: Person): void {
    holder = person;
    session = who();
    publish();
  },
  pass(ms: number): void {
    time += ms;
    publish();
  },
  online(on: boolean): void {
    line = { ...line, online: on };
    publish();
  },
  /** Everything in a collection, whoever may read it. */
  all: (coll: string): Stored[] => [...docs.values()].filter((d) => d.coll === coll),
  data: (coll: string, id: string): Fields | undefined => docs.get(at(coll, id))?.data as Fields | undefined,
};
