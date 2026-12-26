// An in-memory '@/core/sdk' for the screen tests: one shared store and one phone that can be handed to either
// person. The kits and services on top of it are the real ones.
import { useSyncExternalStore } from 'react';
import type { Json } from '@/core/sdk';

type Obj = { [key: string]: Json };
interface Opts { private?: boolean; ifRev?: number }
interface Row {
  coll: string; id: string; data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
  private: boolean; pending: boolean; locked: boolean;
}
interface Op { op: 'set' | 'merge' | 'inc' | 'del'; coll: string; id: string; data?: Json; patch?: Json; field?: string; by?: number; opts?: Opts }

const person = (id: string, name: string, color: string, joinedAt: number) => ({ id, name, color, otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt });
export const A = person('memberA', 'Robin', '#2a9d8f', 1);
export const B = person('memberB', 'Sam', '#d9775f', 2);
/** Sunday 27 December 2026, 20:00 UTC: the last evening of ISO week 52. */
export const SUNDAY = Date.UTC(2026, 11, 27, 20);

export class ConflictError extends Error {}
export class OfflineError extends Error {}
class ApiError extends Error {}

const rows = new Map<string, Row>();
const lists = new Map<string, Row[]>();
const watchers = new Set<() => void>();
const fresh = () => ({ clock: SUNDAY, ids: 0, me: A, solo: false, link: { online: true, syncing: false, pendingWrites: 0 } });
let world = fresh();
const who = () => {
  const both = [A, B];
  return { status: 'ready', me: world.me, partner: world.solo ? null : both.find((m) => m !== world.me) ?? null, space: { id: 'raft', name: '', createdAt: 1, members: world.solo ? [A] : both } };
};
let session = who();
const away = { online: false, at: null, lastSeen: null, state: {} };

function tell(): void {
  lists.clear();
  for (const fn of [...watchers]) fn();
}
const watch = (fn: () => void): (() => void) => {
  watchers.add(fn);
  return () => void watchers.delete(fn);
};
const isObj = (v: Json | undefined): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function patched(old: Json | undefined, patch: Json): Json {
  if (!isObj(patch)) return patch;
  const out: Obj = isObj(old) ? { ...old } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete out[key];
    else if (value !== undefined) out[key] = patched(out[key], value);
  }
  return out;
}
const mine = (r: Row): boolean => !r.private || r.createdBy === world.me.id;
const get = (coll: string, id: string): Row | undefined => {
  const row = rows.get(`${coll}/${id}`);
  return row && mine(row) ? row : undefined;
};
const list = (coll: string): Row[] => {
  const known = lists.get(coll) ?? [...rows.values()].filter((r) => r.coll === coll && mine(r));
  lists.set(coll, known);
  return known;
};

async function batch(ops: Op[]): Promise<void> {
  for (const { op, coll, id, opts } of ops) {
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(id)) throw new Error(`bad document id ${coll}/${id}`);
    if (opts?.ifRev !== undefined && op !== 'del' && opts.ifRev !== (rows.get(`${coll}/${id}`)?.rev ?? 0)) throw new ConflictError('changed');
  }
  for (const { op, coll, id, data, patch, field = '', by = 0, opts } of ops) {
    const key = `${coll}/${id}`;
    const old = rows.get(key);
    if (op === 'del') {
      rows.delete(key);
      continue;
    }
    const before = isObj(old?.data) ? Number(old.data[field]) || 0 : 0;
    const next = op === 'set' ? data ?? null : patched(old?.data, op === 'merge' ? patch ?? null : { [field]: before + by });
    rows.set(key, {
      coll, id, data: JSON.parse(JSON.stringify(next)) as Json, rev: (old?.rev ?? 0) + 1, createdAt: old?.createdAt ?? world.clock, createdBy: old?.createdBy ?? world.me.id,
      updatedAt: world.clock, updatedBy: world.me.id, private: old?.private ?? opts?.private ?? false, pending: false, locked: false,
    });
  }
  tell();
}
async function one(op: Op): Promise<Row | undefined> {
  await batch([op]);
  return get(op.coll, op.id);
}
const use = <T,>(read: () => T): T => useSyncExternalStore(watch, read, read);
const channel = () => ({ send: () => undefined, on: () => () => undefined });

export const sdk = {
  db: {
    get, list, batch, load: async (): Promise<void> => undefined, flush: async (): Promise<void> => undefined, refresh: async (): Promise<boolean> => world.link.online, isLoading: () => false,
    set: (coll: string, id: string, data: Json, opts?: Opts) => one({ op: 'set', coll, id, data, opts }),
    add: (coll: string, data: Json, opts?: Opts) => one({ op: 'set', coll, id: sdk.newId(), data, opts }),
    merge: (coll: string, id: string, patch: Json, opts?: Opts) => one({ op: 'merge', coll, id, patch, opts }),
    inc: (coll: string, id: string, field: string, by: number) => one({ op: 'inc', coll, id, field, by }),
    del: (coll: string, id: string) => batch([{ op: 'del', coll, id }]),
    async update(coll: string, id: string, change: (current: Json | undefined) => Json | undefined) {
      if (!world.link.online) throw new OfflineError('offline');
      const next = change(get(coll, id)?.data);
      return next === undefined ? get(coll, id) : one({ op: 'set', coll, id, data: next });
    },
    subscribe: (_coll: string, fn: () => void) => watch(fn),
  },
  connection: { get: () => world.link, subscribe: watch },
  channel, setPresence: () => undefined, ConflictError, OfflineError, ApiError,
  LIMITS: { batchOps: 100 },
  now: () => world.clock,
  newId: () => `id${String(++world.ids).padStart(5, '0')}`,
  session: { get: () => session, subscribe: watch },
  onSyncError: () => () => undefined,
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
  useConnection: () => use(() => world.link),
  usePresence: () => away,
  useChannel: () => () => undefined,
};

export const fake = {
  reset(solo = false): void {
    rows.clear();
    world = { ...fresh(), solo };
    session = who();
    tell();
  },
  /** Hands the phone to the other person. */
  hold(person: typeof A): void {
    world.me = person;
    session = who();
    tell();
  },
  pass(ms: number): void {
    world.clock += ms;
    tell();
  },
  online(online: boolean): void {
    world.link = { ...world.link, online };
    tell();
  },
  /** Everything stored under a prefix, whoever may read it. */
  all: (prefix: string): Row[] => [...rows.values()].filter((r) => r.coll.startsWith(prefix)),
};
