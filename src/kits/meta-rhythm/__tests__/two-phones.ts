// Two phones and one server in memory, for the kit's integration tests. Each phone gets its own copy of the kit's
// modules (vi.resetModules) on its own stand-in for the SDK, prefs, economy and services; the server is shared.
// Models what the kit relies on: revisions, compare-and-set, atomic batches, merge patch, atomic increments,
// private documents, name limits, optimistic plain writes that wait offline, and refusal of compare-and-set offline.
import { vi } from 'vitest';

/* eslint-disable @typescript-eslint/no-explicit-any -- JSON of any shape passes through this stand-in */
type Json = any;
interface Stored { data: Json; rev: number; createdBy: string; private: boolean }
type Op =
  | { op: 'set'; coll: string; id: string; data: Json; opts?: { ifRev?: number; private?: boolean } }
  | { op: 'merge'; coll: string; id: string; patch: Json; opts?: { ifRev?: number; private?: boolean } }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string; opts?: { ifRev?: number } };

const NAME = /^[A-Za-z0-9._-]{1,80}$/;
const isObject = (v: Json): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);

function mergePatch(target: Json, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: Record<string, Json> = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}
function incPath(target: Json, field: string, by: number): Json {
  const [head, ...rest] = field.split('.');
  const out = isObject(target) ? { ...target } : {};
  out[head!] = rest.length > 0 ? incPath(out[head!], rest.join('.'), by) : (Number(out[head!]) || 0) + by;
  return out;
}
function applyOp(docs: Map<string, Stored>, op: Op, by: string): void {
  if (!NAME.test(op.coll) || !NAME.test(op.id)) throw new Error(`bad name ${op.coll}/${op.id}`);
  const key = `${op.coll}/${op.id}`;
  const cur = docs.get(key);
  if (cur?.private && cur.createdBy !== by) throw new Error(`${by} may not write the private document ${key}`);
  if (op.op === 'del') return void docs.delete(key);
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? mergePatch(cur?.data, op.patch) : incPath(cur?.data, op.field, op.by);
  docs.set(key, {
    data: JSON.parse(JSON.stringify(data)), rev: (cur?.rev ?? 0) + 1, createdBy: cur?.createdBy ?? by,
    private: cur?.private ?? (op.op !== 'inc' && op.opts?.private === true),
  });
}

export const MEMBERS = {
  a: { id: 'a', name: 'Robin', color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt: 1 },
  b: { id: 'b', name: 'Sam', color: '#e76f51', otter: { fur: '#6b4a34', belly: '#f0dcc0' }, joinedAt: 2 },
} as const;
export type Who = keyof typeof MEMBERS;

export class Server {
  docs = new Map<string, Stored>();
  nowMs = Date.UTC(2026, 2, 10, 12);
  aboard: Who[] = ['a', 'b'];
  /** Economy: every paid grant once, by key and source, and pair halves by pair. */
  grants: { key: string; sourceId: string; by: Who }[] = [];
  halves = new Map<string, Set<Who>>();
  pairsPaid: string[] = [];
  halfCalls = 0;
  /** How many of the next writes the server turns down. */
  refuse = 0;
  /** How many of the next compare-and-sets it answers with an error. */
  refuseCas = 0;
  feed = new Map<string, { by: Who; text: string }>();
  notices: { by: Who; title: string; body?: string; key?: string }[] = [];
  readonly listeners = new Set<(coll?: string) => void>();
  changed(coll?: string): void {
    for (const fn of [...this.listeners]) fn(coll);
  }
  data(coll: string, id: string): Json {
    return this.docs.get(`${coll}/${id}`)?.data;
  }
}

class ConflictError extends Error {}
class OfflineError extends Error {}
class ApiError extends Error {}

function makeSdk(server: Server, who: Who, slow: readonly string[] = []) {
  // Collections this phone has not read yet: nothing of them is in the cache until `finishLoading`.
  const unread = new Set(slow);
  let finishLoading = (): void => {};
  const read = new Promise<void>((resolve) => {
    finishLoading = () => {
      unread.clear();
      lists.clear();
      resolve();
    };
  });
  const link = { online: true };
  let known = server.docs; // while offline: what this phone last saw, plus its own waiting writes
  const outbox: Op[][] = [];
  const listeners = new Map<string, Set<() => void>>();
  const lists = new Map<string, Json[]>();
  const fire = (coll?: string): void => {
    if (coll) lists.delete(coll);
    else lists.clear();
    for (const [name, set] of listeners) if (!coll || name === coll) set.forEach((fn) => fn());
  };
  server.listeners.add((coll) => {
    if (link.online) fire(coll);
  });
  const readable = (s: Stored | undefined): s is Stored => s !== undefined && (!s.private || s.createdBy === who);
  const toDoc = (coll: string, id: string, s: Stored) => ({ coll, id, ...s, locked: false, pending: false });
  const turn = async (): Promise<void> => {
    for (let i = 0; i < 6; i++) await Promise.resolve();
  };

  async function batch(ops: Op[]): Promise<void> {
    if (server.refuse > 0) {
      server.refuse -= 1;
      throw new Error('refused');
    }
    const checks = ops.filter((op) => op.op !== 'inc' && op.opts?.ifRev !== undefined);
    if (!link.online) {
      if (checks.length > 0) throw new OfflineError();
      ops.forEach((op) => applyOp(known, op, who));
      outbox.push(ops);
      fire();
      return;
    }
    if (checks.length > 0) await turn(); // a round trip: the other phone runs in between
    for (const op of checks) {
      if (op.op !== 'inc' && (server.docs.get(`${op.coll}/${op.id}`)?.rev ?? 0) !== op.opts?.ifRev) throw new ConflictError();
    }
    const copy = new Map(server.docs);
    ops.forEach((op) => applyOp(copy, op, who));
    server.docs = known = copy;
    new Set(ops.map((op) => op.coll)).forEach((coll) => server.changed(coll));
  }
  const cache = () => (link.online ? server.docs : known);
  const db = {
    get(coll: string, id: string) {
      if (unread.has(coll)) return undefined;
      const s = cache().get(`${coll}/${id}`);
      return readable(s) ? toDoc(coll, id, s) : undefined;
    },
    list(coll: string) {
      let list = lists.get(coll);
      if (!list) {
        list = [...cache()].filter(([key, s]) => key.startsWith(`${coll}/`) && readable(s))
          .map(([key, s]) => toDoc(coll, key.slice(coll.length + 1), s)).sort((x, y) => (x.id < y.id ? -1 : 1));
        lists.set(coll, list);
      }
      return list;
    },
    load: (coll: string) => (unread.has(coll) ? read : Promise.resolve()), // offline it resolves with what the cache has, like the real one
    isLoading: () => false,
    subscribe(coll: string, cb: () => void) {
      if (!listeners.has(coll)) listeners.set(coll, new Set());
      listeners.get(coll)!.add(cb);
      return () => listeners.get(coll)!.delete(cb);
    },
    set: (coll: string, id: string, data: Json, opts?: Json) => batch([{ op: 'set', coll, id, data, opts }]),
    merge: (coll: string, id: string, patch: Json, opts?: Json) => batch([{ op: 'merge', coll, id, patch, opts }]),
    inc: (coll: string, id: string, field: string, by = 1) => batch([{ op: 'inc', coll, id, field, by }]),
    batch,
    async update(coll: string, id: string, fn: (cur: Json) => Json) {
      if (server.refuseCas > 0) {
        server.refuseCas -= 1;
        throw new ApiError('server error');
      }
      for (let i = 0; i < 5; i++) {
        const cur = db.get(coll, id);
        const next = fn(cur?.data);
        try {
          await batch([{ op: 'set', coll, id, data: next, opts: { ifRev: cur?.rev ?? 0 } }]);
          return db.get(coll, id);
        } catch (err) {
          if (!(err instanceof ConflictError)) throw err;
        }
      }
      throw new ConflictError();
    },
  };
  let session: Json;
  const sessionListeners = new Set<() => void>();
  const readSession = (): void => {
    const other = who === 'a' ? 'b' : 'a';
    const members = server.aboard.map((id) => MEMBERS[id]);
    session = {
      status: 'ready', me: MEMBERS[who], partner: server.aboard.includes(other) ? MEMBERS[other] : null,
      space: { id: 'raft1', name: 'Raft', createdAt: Date.UTC(2026, 0, 1, 12), members },
    };
  };
  readSession();
  return {
    module: {
      db, ApiError, ConflictError, OfflineError, now: () => server.nowMs,
      session: { get: () => session, subscribe: (cb: () => void) => (sessionListeners.add(cb), () => sessionListeners.delete(cb)) },
      useSession: () => session, useMe: () => session.me, usePartner: () => session.partner, useSpace: () => session.space,
      channel: () => ({ send() {}, on: () => () => {} }),
    },
    refreshSession() {
      readSession();
      sessionListeners.forEach((fn) => fn());
    },
    /** `blank`: this phone has nothing cached. */
    setOnline(online: boolean, blank = false) {
      if (online === link.online) return;
      link.online = online;
      if (!online) {
        known = blank ? new Map() : new Map(server.docs);
        fire();
        return;
      }
      const waiting = outbox.splice(0);
      const copy = new Map(server.docs);
      waiting.flat().forEach((op) => applyOp(copy, op, who));
      server.docs = known = copy;
      server.changed();
      fire();
    },
    isOnline: () => link.online,
    finishLoading: () => finishLoading(),
  };
}

const receipt = (over: Json): Json => ({
  grantId: 'g', shells: 0, pearls: 0, bondXp: 0, duplicate: false, resting: false, ...over,
});

/** A freshly started app for one member. `prefs` survive a restart when the same map is passed again. */
export async function boot(server: Server, who: Who, opts: { zone?: string; prefs?: Map<string, Json>; offline?: boolean; slow?: readonly string[] } = {}) {
  const prefs = opts.prefs ?? new Map<string, Json>();
  const sdk = makeSdk(server, who, opts.slow);
  if (opts.offline) sdk.setOnline(false, true);
  const events: Json[] = [];
  const toasts: string[] = [];
  const bodies: string[] = [];
  vi.resetModules();
  vi.doMock('@/core/sdk', () => sdk.module);
  vi.doMock('@/core/prefs', () => ({
    getPref: (k: string, d: Json) => (prefs.has(k) ? JSON.parse(prefs.get(k)) : d),
    setPref: (k: string, v: Json) => void prefs.set(k, JSON.stringify(v)),
  }));
  vi.doMock('@/core/services', () => ({
    activity: {
      async post(p: Json) {
        const key = p.key ?? `auto:${server.feed.size}`;
        if (!server.feed.has(key)) server.feed.set(key, { by: who, text: p.text });
      },
    },
    notify: {
      async partner(n: Json) {
        server.notices.push({ by: who, title: n.title, body: n.body, key: n.key });
      },
      async clear(key: string) {
        server.notices = server.notices.filter((n) => n.key !== key);
      },
    },
  }));
  vi.doMock('@/core/rewards', () => ({
    rewards: {
      async grant({ key, sourceId }: Json) {
        if (!sdk.isOnline()) return receipt({ pending: true });
        const duplicate = server.grants.some((g) => g.key === key && g.sourceId === sourceId);
        if (!duplicate) server.grants.push({ key, sourceId, by: who });
        return receipt({ duplicate });
      },
      async pairHalf({ pairId }: Json) {
        server.halfCalls += 1;
        if (!sdk.isOnline()) return receipt({ pending: true, pair: 'half' });
        const set = server.halves.get(pairId) ?? new Set<Who>();
        const duplicate = set.has(who);
        set.add(who);
        server.halves.set(pairId, set);
        const complete = set.size === 2;
        if (complete && !duplicate) server.pairsPaid.push(pairId);
        return receipt({ duplicate, pearls: complete ? 1 : 0, pair: complete ? 'complete' : 'half' });
      },
    },
  }));
  vi.doMock('../daykey', async (original) => ({
    ...(await original<typeof import('../daykey')>()), deviceZone: () => opts.zone ?? 'UTC',
  }));
  const kit = {
    ...(await import('../stamp')), ...(await import('../pawhold')), ...(await import('../reconcile')),
    ...(await import('../ashore')), ...(await import('../tuck')), ...(await import('../tide')), ...(await import('../tally')),
    ...(await import('../records')), ...(await import('../pace')), ...(await import('../clock')), ...(await import('../ports')),
  };
  const store = await import('../store');
  const { onRhythm } = await import('../events');
  for (const type of ['both-in', 'milestone', 'paw-complete', 'tide-tier', 'ashore', 'tucked', 'stamp', 'rollover'] as const) {
    onRhythm(type, (e) => events.push(e));
  }
  store.start();
  kit.configureRhythm({ toast: (x) => {
    toasts.push(x.title);
    bodies.push(x.body ?? '');
  } });
  if (!opts.offline) await store.markCaughtUp();
  await store.whenLoaded();
  await kit.reconcileNow();
  return { kit, store, events, toasts, bodies, prefs, finishLoading: sdk.finishLoading, setOnline: sdk.setOnline, refreshSession: sdk.refreshSession };
}
export type Phone = Awaited<ReturnType<typeof boot>>;

export const DAY = 86_400_000;
