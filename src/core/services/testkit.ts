// An in-memory stand-in for '@/core/sdk', used only by this folder's unit tests:
//   vi.mock('@/core/sdk', async () => (await import('./testkit')).sdk);
// It models what the services rely on — revisions, compare-and-set, all-or-nothing batches, JSON merge patch,
// atomic increments, name limits, "needs the server" while offline — plus documents that exist on the server
// but have not reached this phone yet (the partner's phone got there first).

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };

interface Stored {
  data: Json;
  rev: number;
  createdAt: number;
  createdBy: string;
  updatedAt: number;
  updatedBy: string;
  private: boolean;
}

interface WriteOpts {
  ifRev?: number;
  private?: boolean;
  sealed?: string;
}

type Op =
  | { op: 'set'; coll: string; id: string; data: Json; opts?: WriteOpts }
  | { op: 'merge'; coll: string; id: string; patch: Json; opts?: WriteOpts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string; opts?: WriteOpts };

interface FakeMember {
  id: string;
  name: string;
  color: string;
  otter: { fur: string; belly: string };
  joinedAt: number;
}

export class ConflictError extends Error {}
export class OfflineError extends Error {}
export class ApiError extends Error {}

const NAME = /^[A-Za-z0-9._-]{1,80}$/;

const server = new Map<string, Map<string, Stored>>();
const unseen = new Set<string>(); // `${coll}/${id}`: on the server, not yet in this phone's cache
const listeners = new Map<string, Set<() => void>>();
const lists = new Map<string, unknown[]>();
let online = true;
let clock = 0;
let idCounter = 0;
let beforeBatch: ((ops: Op[]) => void) | null = null;
let batches = 0;

const A: FakeMember = { id: 'memberA', name: 'Robin', color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt: 1 };
const B: FakeMember = { id: 'memberB', name: 'Sam', color: '#e76f51', otter: { fur: '#6b4a34', belly: '#f0dcc0' }, joinedAt: 2 };

interface FakeSession {
  status: 'loading' | 'signed-out' | 'ready';
  space: { id: string; name: string; createdAt: number; members: FakeMember[] } | null;
  me: FakeMember | null;
  partner: FakeMember | null;
}
let current: FakeSession = { status: 'signed-out', space: null, me: null, partner: null };
const sessionListeners = new Set<() => void>();

function table(coll: string): Map<string, Stored> {
  let t = server.get(coll);
  if (!t) server.set(coll, (t = new Map()));
  return t;
}

function changed(coll: string): void {
  lists.delete(coll);
  listeners.get(coll)?.forEach((fn) => fn());
}

function isObject(value: unknown): value is { [key: string]: Json } {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: { [key: string]: Json } = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}

function incPath(target: Json | undefined, field: string, by: number): Json {
  const parts = field.split('.');
  if (!field || parts.some((p) => !p)) throw new ApiError(`inc: bad field path "${field}"`);
  if (!Number.isFinite(by)) throw new ApiError('inc: by must be finite');
  const root: { [key: string]: Json } = isObject(target) ? { ...target } : {};
  let node = root;
  for (const part of parts.slice(0, -1)) {
    const child = node[part];
    if (child !== undefined && child !== null && !isObject(child)) throw new ApiError(`inc: "${part}" is not an object`);
    node[part] = isObject(child) ? { ...child } : {};
    node = node[part] as { [key: string]: Json };
  }
  const leaf = parts[parts.length - 1];
  const cur = node[leaf];
  if (cur !== undefined && cur !== null && typeof cur !== 'number') throw new ApiError(`inc: "${field}" is not a number`);
  node[leaf] = (typeof cur === 'number' ? cur : 0) + by;
  return root;
}

function toDoc(coll: string, id: string, s: Stored) {
  return { coll, id, ...s, data: s.data as any, locked: false, pending: false };
}

function applyOne(op: Op): void {
  const t = table(op.coll);
  const cur = t.get(op.id);
  if (op.op === 'del') {
    t.delete(op.id);
  } else {
    const data = op.op === 'set' ? op.data : op.op === 'merge' ? mergePatch(cur?.data, op.patch) : incPath(cur?.data, op.field, op.by);
    const by = current.me?.id ?? 'nobody';
    const isPrivate = cur ? cur.private : Boolean('opts' in op && (op.opts?.private || op.opts?.sealed));
    t.set(op.id, {
      data: JSON.parse(JSON.stringify(data)) as Json,
      rev: (cur?.rev ?? 0) + 1,
      createdAt: cur?.createdAt ?? clock,
      createdBy: cur?.createdBy ?? by,
      updatedAt: clock,
      updatedBy: by,
      private: isPrivate,
    });
  }
  unseen.delete(`${op.coll}/${op.id}`);
}

async function runBatch(ops: Op[]): Promise<void> {
  batches += 1;
  for (const op of ops) {
    if (!NAME.test(op.coll)) throw new ApiError(`bad collection name "${op.coll}"`);
    if (!NAME.test(op.id)) throw new ApiError(`bad document id "${op.id}"`);
    if ((op.op === 'set' && op.data === undefined) || (op.op === 'merge' && op.patch === undefined)) {
      throw new ApiError('data must be plain JSON');
    }
  }
  const needsServer = ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined);
  if (needsServer) {
    await Promise.resolve(); // a network round trip: other calls get to run in between
    if (!online) throw new OfflineError();
    beforeBatch?.(ops);
    for (const op of ops) {
      if (!('opts' in op) || op.opts?.ifRev === undefined) continue;
      const rev = table(op.coll).get(op.id)?.rev ?? 0;
      if (rev !== op.opts.ifRev) {
        // Like the real engine: a conflict brings the current server version into the cache.
        unseen.delete(`${op.coll}/${op.id}`);
        changed(op.coll);
        throw new ConflictError();
      }
    }
  }
  // All or nothing: apply on a copy first so a bad op leaves nothing behind.
  const snapshot = new Map([...server].map(([name, docs]) => [name, new Map(docs)] as const));
  try {
    ops.forEach(applyOne);
  } catch (error) {
    server.clear();
    snapshot.forEach((docs, name) => server.set(name, docs));
    throw error;
  }
  new Set(ops.map((op) => op.coll)).forEach(changed);
}

const db = {
  get(coll: string, id: string) {
    if (unseen.has(`${coll}/${id}`)) return undefined;
    const s = server.get(coll)?.get(id);
    return s ? toDoc(coll, id, s) : undefined;
  },
  list(coll: string) {
    let list = lists.get(coll);
    if (!list) {
      list = [...(server.get(coll) ?? new Map<string, Stored>())]
        .filter(([id]) => !unseen.has(`${coll}/${id}`))
        .sort(([a], [b]) => (a < b ? -1 : a > b ? 1 : 0))
        .map(([id, s]) => toDoc(coll, id, s));
      lists.set(coll, list);
    }
    return list;
  },
  async load(_coll: string): Promise<void> {},
  isLoading: (_coll: string): boolean => false,
  async fetch(coll: string) {
    return db.list(coll);
  },
  async set(coll: string, id: string, data: Json, opts?: WriteOpts) {
    await runBatch([{ op: 'set', coll, id, data, opts }]);
    return db.get(coll, id);
  },
  async add(coll: string, data: Json, opts?: WriteOpts) {
    return db.set(coll, newId(), data, opts);
  },
  async merge(coll: string, id: string, patch: Json, opts?: WriteOpts) {
    await runBatch([{ op: 'merge', coll, id, patch, opts }]);
    return db.get(coll, id);
  },
  async inc(coll: string, id: string, field: string, by: number) {
    await runBatch([{ op: 'inc', coll, id, field, by }]);
    return db.get(coll, id);
  },
  async del(coll: string, id: string, opts?: WriteOpts) {
    await runBatch([{ op: 'del', coll, id, opts }]);
  },
  async batch(ops: Op[]) {
    await runBatch(ops);
  },
  subscribe(coll: string, cb: () => void) {
    let set = listeners.get(coll);
    if (!set) listeners.set(coll, (set = new Set()));
    set.add(cb);
    return () => {
      set.delete(cb);
    };
  },
  async flush(): Promise<void> {},
};

function newId(): string {
  idCounter += 1;
  return `id${String(clock).padStart(15, '0')}${String(idCounter).padStart(6, '0')}`;
}

const notUsed = (name: string) => (): never => {
  throw new Error(`${name} is not available in unit tests`);
};

/** The module that stands in for '@/core/sdk'. */
export const sdk = {
  db,
  newId,
  now: (): number => clock,
  ConflictError,
  OfflineError,
  ApiError,
  session: {
    get: (): FakeSession => current,
    subscribe(cb: () => void) {
      sessionListeners.add(cb);
      return () => {
        sessionListeners.delete(cb);
      };
    },
  },
  useCollection: notUsed('useCollection'),
  useDoc: notUsed('useDoc'),
  useSession: notUsed('useSession'),
};

/** Test controls. */
export const fake = {
  A,
  B,
  /** Empty the world and sign in as A with partner B at the given time. */
  reset(at = Date.parse('2026-12-25T12:00:00Z')): void {
    server.clear();
    unseen.clear();
    lists.clear();
    listeners.clear();
    online = true;
    clock = at;
    idCounter = 0;
    beforeBatch = null;
    batches = 0;
    fake.signIn('A');
  },
  /** Become one of the two partners (the same shared data, seen from the other phone). */
  signIn(which: 'A' | 'B' | 'solo'): void {
    const me = which === 'B' ? B : A;
    const partner = which === 'solo' ? null : which === 'B' ? A : B;
    current = {
      status: 'ready',
      space: { id: 'space1', name: 'Our Raft', createdAt: Date.parse('2026-11-03T09:00:00Z'), members: partner ? [A, B] : [A] },
      me,
      partner,
    };
    sessionListeners.forEach((fn) => fn());
  },
  signOut(): void {
    current = { status: 'signed-out', space: null, me: null, partner: null };
  },
  setOnline(value: boolean): void {
    online = value;
  },
  now: (): number => clock,
  setNow(at: number): void {
    clock = at;
  },
  advance(ms: number): void {
    clock += ms;
  },
  /** Write a document on the server as the partner would, without this phone's cache seeing it yet. */
  partnerWrote(coll: string, id: string, data: Json): void {
    const t = table(coll);
    const cur = t.get(id);
    t.set(id, {
      data,
      rev: (cur?.rev ?? 0) + 1,
      createdAt: cur?.createdAt ?? clock,
      createdBy: cur?.createdBy ?? B.id,
      updatedAt: clock,
      updatedBy: B.id,
      private: false,
    });
    unseen.add(`${coll}/${id}`);
  },
  /** Everything on the server reaches this phone. */
  sync(): void {
    const colls = new Set([...unseen].map((k) => k.slice(0, k.indexOf('/'))));
    unseen.clear();
    colls.forEach(changed);
  },
  /** Run once just before the next compare-and-set batch is checked (to slip a concurrent change in). */
  onNextCas(fn: (ops: Op[]) => void): void {
    beforeBatch = (ops) => {
      beforeBatch = null;
      fn(ops);
    };
  },
  /** A document's data as stored on the server (whether or not this phone has seen it). */
  data<T = any>(coll: string, id: string): T | undefined {
    return server.get(coll)?.get(id)?.data as T | undefined;
  },
  /** Every document of a collection on the server. */
  all<T = any>(coll: string): { id: string; data: T; private: boolean }[] {
    return [...(server.get(coll) ?? new Map<string, Stored>())].map(([id, s]) => ({ id, data: s.data as T, private: s.private }));
  },
  collections(): string[] {
    return [...server.keys()].filter((name) => (server.get(name)?.size ?? 0) > 0).sort();
  },
  batchCount: (): number => batches,
};
