// A small in-memory stand-in for '@/core/sdk', used only by logs.test.tsx through vi.mock: one server, two phones,
// optimistic caches, offline queues, revisions and compare-and-set.
import { useSyncExternalStore } from 'react';

type Data = Record<string, unknown>;
interface Doc { id: string; data: Data; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string }
interface Opts { ifRev?: number }
type Op =
  | { op: 'set'; coll: string; id: string; data: Data; opts?: Opts }
  | { op: 'merge'; coll: string; id: string; patch: Data; opts?: Opts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number };
interface Phone { me: string; online: boolean; cache: Map<string, Doc>; queue: Op[] }

export class ConflictError extends Error {}
export class OfflineError extends Error {}

let server = new Map<string, Doc>();
let phones: Record<string, Phone> = {};
let current = 'a';
let clock = 1_800_000_000_000;
let version = 0;
let beforeCompare: (() => Promise<void>) | undefined;
const listeners = new Set<() => void>();
const memo = new Map<string, { version: number; docs: Doc[] }>();

const key = (coll: string, id: string): string => `${coll}/${id}`;
const phone = (): Phone => phones[current]!;
const bump = (): void => { version++; for (const fn of listeners) fn(); };

export const world = {
  reset(): void {
    server = new Map();
    phones = Object.fromEntries(['a', 'b'].map((me) => [me, { me, online: true, cache: new Map(), queue: [] }]));
    current = 'a';
    beforeCompare = undefined;
    bump();
  },
  /** Everything from here on happens on this phone. */
  use(who: 'a' | 'b'): void { current = who; bump(); },
  offline(who: 'a' | 'b'): void { phones[who]!.online = false; },
  online(who: 'a' | 'b'): void {
    const p = phones[who]!;
    p.online = true;
    const queue = p.queue.splice(0);
    p.cache = new Map([...server].map(([k, d]) => [k, d]));
    for (const op of queue) commit(op, p.me);
  },
  /** Runs once, just before the server looks at the next compare-and-set. */
  beforeNextCompare(fn: () => Promise<void>): void { beforeCompare = fn; },
  advance(ms: number): void { clock += ms; },
  server: (coll: string, id: string): Data | undefined => server.get(key(coll, id))?.data,
  size: (coll: string): number => [...server.keys()].filter((k) => k.startsWith(`${coll}/`)).length,
};

function merged(base: Data, patch: Data): Data {
  const out: Data = { ...base };
  for (const [k, v] of Object.entries(patch)) {
    const isMap = v !== null && typeof v === 'object' && !Array.isArray(v);
    if (v === null) delete out[k];
    else out[k] = isMap ? merged((out[k] as Data | undefined) ?? {}, v as Data) : v;
  }
  return out;
}

function next(store: Map<string, Doc>, op: Op, me: string): Doc {
  const old = store.get(key(op.coll, op.id));
  const base = old?.data ?? {};
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? merged(base, op.patch)
    : { ...base, [op.field]: (typeof base[op.field] === 'number' ? (base[op.field] as number) : 0) + op.by };
  const t = ++clock;
  return { id: op.id, data, rev: (old?.rev ?? 0) + 1, createdAt: old?.createdAt ?? t, createdBy: old?.createdBy ?? me, updatedAt: t, updatedBy: me };
}

function commit(op: Op, me: string): void {
  const doc = next(server, op, me);
  server.set(key(op.coll, op.id), doc);
  for (const p of Object.values(phones)) if (p.online) p.cache.set(key(op.coll, op.id), doc);
  bump();
}

async function apply(ops: Op[]): Promise<void> {
  const p = phone();
  const compares = ops.some((o) => o.op !== 'inc' && o.opts?.ifRev !== undefined);
  if (compares) {
    if (!p.online) throw new OfflineError('offline');
    const hook = beforeCompare;
    beforeCompare = undefined;
    if (hook) { await hook(); current = p.me; }
    for (const o of ops) {
      if (o.op !== 'inc' && o.opts?.ifRev !== undefined && (server.get(key(o.coll, o.id))?.rev ?? 0) !== o.opts.ifRev) throw new ConflictError('conflict');
    }
  }
  for (const o of ops) {
    if (p.online) commit(o, p.me);
    else { p.cache.set(key(o.coll, o.id), next(p.cache, o, p.me)); p.queue.push(o); bump(); }
  }
}

function list(coll: string): Doc[] {
  const at = `${current}:${coll}`;
  const had = memo.get(at);
  if (had?.version === version) return had.docs;
  const docs = [...phone().cache].filter(([k]) => k.startsWith(`${coll}/`)).map(([, d]) => d);
  memo.set(at, { version, docs });
  return docs;
}
const subscribe = (fn: () => void): (() => void) => { listeners.add(fn); return () => listeners.delete(fn); };

export const db = {
  get: (coll: string, id: string): Doc | undefined => phone().cache.get(key(coll, id)),
  list,
  load: async (coll: string): Promise<Doc[]> => list(coll),
  set: (coll: string, id: string, data: Data, opts?: Opts) => apply([{ op: 'set', coll, id, data, opts }]),
  merge: (coll: string, id: string, patch: Data, opts?: Opts) => apply([{ op: 'merge', coll, id, patch, opts }]),
  inc: (coll: string, id: string, field: string, by = 1) => apply([{ op: 'inc', coll, id, field, by }]),
  batch: apply,
};
export const now = (): number => clock;
export const session = { get: () => ({ status: 'ready', me: { id: `m_${phone().me}` } }) };
export function useCollection(coll: string): { docs: Doc[]; loading: boolean } {
  return { docs: useSyncExternalStore(subscribe, () => list(coll)), loading: false };
}
export function useDoc(coll: string, id: string): { doc: Doc | undefined; data: Data | undefined; loading: boolean } {
  const doc = useSyncExternalStore(subscribe, () => db.get(coll, id));
  return { doc, data: doc?.data, loading: false };
}
