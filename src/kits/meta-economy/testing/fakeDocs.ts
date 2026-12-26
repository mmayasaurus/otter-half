// A Raft in memory: one server and two phones, each with its own replica and its own outbox. Each phone hands out a
// stand-in for '@/core/sdk', so the kit AND the platform's real rewards service run on top of it in tests.
//   const raft = createFakeRaft();
//   const phone = raft.phoneA;            // vi.doMock('@/core/sdk', () => phone.sdk), then import the modules
//   phone.goOffline(); … phone.goOnline(); await raft.settle();
// It models what matters here: optimistic plain writes, compare-and-set that only the server can grant, all-or-nothing
// batches, JSON merge patch, atomic increments, private documents, and answers lost on the way back.
import { useSyncExternalStore } from 'react';

type Json = null | boolean | number | string | Json[] | { [key: string]: Json };
interface WriteOpts { ifRev?: number; private?: boolean; sealed?: string }
type Op =
  | { op: 'set'; coll: string; id: string; data: Json; opts?: WriteOpts }
  | { op: 'merge'; coll: string; id: string; patch: Json; opts?: WriteOpts }
  | { op: 'inc'; coll: string; id: string; field: string; by: number }
  | { op: 'del'; coll: string; id: string; opts?: WriteOpts };
interface Stored {
  data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string; private: boolean;
}
type Tables = Map<string, Map<string, Stored>>;
interface Sending { ops: Op[]; guarded: boolean; resolve: () => void; reject: (error: Error) => void }

export interface FakeMember {
  id: string; name: string; color: string; otter: { fur: string; belly: string }; joinedAt: number;
}

export class ConflictError extends Error {}
export class OfflineError extends Error {}
export class ApiError extends Error {}

const NAME = /^[A-Za-z0-9._-]{1,80}$/;
const isObject = (v: unknown): v is { [key: string]: Json } => typeof v === 'object' && v !== null && !Array.isArray(v);
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const ticks = async (n: number): Promise<void> => {
  for (let i = 0; i < n; i++) await Promise.resolve();
};

function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: { [key: string]: Json } = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}
function increment(target: Json | undefined, field: string, by: number): Json {
  const root: { [key: string]: Json } = isObject(target) ? { ...target } : {};
  const parts = field.split('.');
  let node = root;
  for (const part of parts.slice(0, -1)) {
    const child = node[part];
    node = node[part] = isObject(child) ? { ...child } : {};
  }
  const leaf = parts[parts.length - 1]!;
  const cur = node[leaf];
  if (cur !== undefined && typeof cur !== 'number') throw new ApiError(`inc: "${field}" is not a number`);
  node[leaf] = (cur ?? 0) + by;
  return root;
}

export const MEMBER_A: FakeMember = { id: 'memberA', name: 'Robin', color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt: 1 };
export const MEMBER_B: FakeMember = { id: 'memberB', name: 'Sam', color: '#e76f51', otter: { fur: '#6b4a34', belly: '#f0dcc0' }, joinedAt: 2 };

export interface FakeRaftOptions {
  /** Server time at the start. Default 25 December 2026, noon UTC. */
  at?: number;
  /** When the Raft was made. Default: one hour before `at`, so no day rule has opened anything. */
  createdAt?: number;
  /** Only member A has joined. */
  solo?: boolean;
}

export type FakeRaft = ReturnType<typeof createFakeRaft>;
export type FakePhone = FakeRaft['phoneA'];

export function createFakeRaft(options: FakeRaftOptions = {}) {
  let clock = options.at ?? Date.parse('2026-12-25T12:00:00Z');
  const createdAt = options.createdAt ?? clock - 3_600_000;
  const server: Tables = new Map();
  let ids = 0;
  let members = options.solo ? [MEMBER_A] : [MEMBER_A, MEMBER_B];
  const phones: ReturnType<typeof createPhone>[] = [];

  const table = (tables: Tables, coll: string): Map<string, Stored> => {
    let t = tables.get(coll);
    if (!t) tables.set(coll, (t = new Map()));
    return t;
  };
  const after = (cur: Stored | undefined, op: Op, by: string): Stored | undefined => {
    if (op.op === 'del') return undefined;
    const data = op.op === 'set' ? op.data : op.op === 'merge' ? mergePatch(cur?.data, op.patch) : increment(cur?.data, op.field, op.by);
    return {
      data: copy(data), rev: (cur?.rev ?? 0) + 1, createdAt: cur?.createdAt ?? clock, createdBy: cur?.createdBy ?? by, updatedAt: clock,
      updatedBy: by, private: cur ? cur.private : Boolean('opts' in op && op.opts?.private),
    };
  };

  /** All or nothing. Returns the touched documents. */
  function commit(ops: Op[], by: string): void {
    for (const op of ops) {
      if ('opts' in op && op.opts?.ifRev !== undefined && (table(server, op.coll).get(op.id)?.rev ?? 0) !== op.opts.ifRev) throw new ConflictError();
    }
    const next = ops.reduce((acc, op) => {
      const key = `${op.coll}\n${op.id}`;
      const cur = acc.has(key) ? acc.get(key) : table(server, op.coll).get(op.id);
      return acc.set(key, after(cur, op, by));
    }, new Map<string, Stored | undefined>());
    for (const [key, stored] of next) {
      const [coll, id] = key.split('\n') as [string, string];
      if (stored) table(server, coll).set(id, stored);
      else table(server, coll).delete(id);
    }
    phones.forEach((phone) => phone._hear(ops));
  }

  function createPhone(me: FakeMember) {
    const replica: Tables = new Map();
    const outbox: Sending[] = [];
    const listeners = new Map<string, Set<() => void>>();
    const lists = new Map<string, unknown[]>();
    const sessionListeners = new Set<() => void>();
    let online = true;
    let pumping = false;
    let loseAnswers = 0;
    let deafNext = false;
    let deaf = false;
    let beforeGuarded: (() => void) | null = null;

    const makeSession = () => ({
      status: 'ready' as const,
      space: { id: 'space1', name: 'Our Raft', createdAt, members: [...members] },
      me,
      partner: members.find((m) => m.id !== me.id) ?? null,
    });
    let session = makeSession();

    const changed = (coll: string): void => {
      lists.delete(coll);
      listeners.get(coll)?.forEach((fn) => fn());
    };
    const pull = (coll: string, id: string): void => {
      const stored = server.get(coll)?.get(id);
      if (stored && (!stored.private || stored.createdBy === me.id)) table(replica, coll).set(id, stored);
      else table(replica, coll).delete(id);
    };
    const pullAll = (): void => {
      const colls = new Set([...server.keys(), ...replica.keys()]);
      for (const coll of colls) {
        const known = new Set([...(server.get(coll)?.keys() ?? []), ...(replica.get(coll)?.keys() ?? [])]);
        known.forEach((id) => pull(coll, id));
      }
      colls.forEach(changed);
    };
    const view = (coll: string, id: string) => {
      let stored = replica.get(coll)?.get(id);
      let pending = false;
      for (const item of outbox) {
        for (const op of item.ops) {
          if (op.coll !== coll || op.id !== id) continue;
          const rev = stored?.rev ?? 0;
          stored = after(stored, op, me.id);
          if (stored) stored.rev = rev;
          pending = true;
        }
      }
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      return stored ? { coll, id, ...stored, data: stored.data as any, locked: false, pending } : undefined;
    };

    async function pump(): Promise<void> {
      if (pumping) return;
      pumping = true;
      try {
        while (online && outbox.length) {
          const item = outbox[0]!;
          await ticks(8); // the way to the server
          if (!online) break;
          if (item.guarded) {
            beforeGuarded?.();
            beforeGuarded = null;
            if (loseAnswers > 0 && deafNext) deaf = true;
            deafNext = false;
          }
          let error: Error | null = null;
          try {
            commit(item.ops, me.id);
          } catch (e) {
            error = e as Error;
          }
          if (!error && item.guarded && loseAnswers > 0) {
            loseAnswers -= 1;
            error = new OfflineError();
          }
          outbox.splice(outbox.indexOf(item), 1);
          new Set(item.ops.map((op) => op.coll)).forEach((coll) => {
            if (!deaf) item.ops.filter((op) => op.coll === coll).forEach((op) => pull(coll, op.id));
            changed(coll);
          });
          if (error) item.reject(error);
          else item.resolve();
        }
      } finally {
        pumping = false;
      }
    }

    function batch(ops: Op[]): Promise<void> {
      for (const op of ops) {
        if (!NAME.test(op.coll) || !NAME.test(op.id)) return Promise.reject(new ApiError(`bad name "${op.coll}/${op.id}"`));
      }
      const guarded = ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined);
      if (guarded && !online) return Promise.reject(new OfflineError());
      let settle: Pick<Sending, 'resolve' | 'reject'> = { resolve: () => undefined, reject: (e) => console.error('a plain write was refused', e) };
      const answered = guarded ? new Promise<void>((resolve, reject) => (settle = { resolve, reject })) : Promise.resolve();
      outbox.push({ ops: copy(ops), guarded, ...settle });
      new Set(ops.map((op) => op.coll)).forEach(changed);
      void pump();
      return answered;
    }

    const db = {
      get: view,
      list(coll: string) {
        let list = lists.get(coll);
        if (!list) {
          const known = new Set(replica.get(coll)?.keys() ?? []);
          for (const item of outbox) for (const op of item.ops) if (op.coll === coll) known.add(op.id);
          list = [...known].sort().flatMap((id) => view(coll, id) ?? []);
          lists.set(coll, list);
        }
        return list as NonNullable<ReturnType<typeof view>>[];
      },
      async load(): Promise<void> {},
      /** Everything the server has now. False: no answer. */
      async refresh(coll: string): Promise<boolean> {
        await ticks(8);
        if (!online || deaf) return false;
        new Set([...(server.get(coll)?.keys() ?? []), ...(replica.get(coll)?.keys() ?? [])]).forEach((id) => pull(coll, id));
        changed(coll);
        return true;
      },
      isLoading: (): boolean => false,
      async fetch(coll: string) {
        return db.list(coll);
      },
      async set(coll: string, id: string, data: Json, opts?: WriteOpts) {
        await batch([{ op: 'set', coll, id, data, ...(opts ? { opts } : {}) }]);
        return view(coll, id);
      },
      async add(coll: string, data: Json, opts?: WriteOpts) {
        return db.set(coll, newId(), data, opts);
      },
      async merge(coll: string, id: string, patch: Json, opts?: WriteOpts) {
        await batch([{ op: 'merge', coll, id, patch, ...(opts ? { opts } : {}) }]);
        return view(coll, id);
      },
      async inc(coll: string, id: string, field: string, by: number) {
        await batch([{ op: 'inc', coll, id, field, by }]);
        return view(coll, id);
      },
      async del(coll: string, id: string, opts?: WriteOpts) {
        await batch([{ op: 'del', coll, id, ...(opts ? { opts } : {}) }]);
      },
      batch,
      subscribe(coll: string, cb: () => void) {
        let set = listeners.get(coll);
        if (!set) listeners.set(coll, (set = new Set()));
        set.add(cb);
        return () => {
          set.delete(cb);
        };
      },
      async flush(): Promise<void> {
        for (let i = 0; i < 500 && online && outbox.length; i++) await Promise.resolve();
      },
    };
    const newId = (): string => `id${String(clock).padStart(15, '0')}${String((ids += 1)).padStart(6, '0')}`;
    const onSession = (cb: () => void) => {
      sessionListeners.add(cb);
      return () => {
        sessionListeners.delete(cb);
      };
    };
    const useSession = () => useSyncExternalStore(onSession, () => session, () => session);
    const useCollection = (coll: string) => ({
      docs: useSyncExternalStore((cb) => db.subscribe(coll, cb), () => db.list(coll), () => db.list(coll)), loading: false,
    });

    const sdk = {
      db, newId, now: (): number => clock, ConflictError, OfflineError, ApiError,
      session: { get: () => session, subscribe: onSession },
      useSession, useCollection,
      useMe: () => useSession().me,
      usePartner: () => useSession().partner,
      useSpace: () => useSession().space,
      useMembers: () => useSession().space.members,
      useDoc(coll: string, id: string | null | undefined) {
        const doc = useCollection(coll).docs.find((d) => d.id === id);
        return { doc, data: doc?.data, loading: false };
      },
      useConnection: () => ({ online, syncing: false, pendingWrites: outbox.length }),
      usePresence: () => ({ online: false, at: null, lastSeen: null, state: null }),
      useChannel: () => () => undefined,
    };

    const phone = {
      me, sdk,
      isOnline: (): boolean => online,
      goOffline(): void {
        online = false;
      },
      goOnline(): void {
        online = true;
        pullAll();
        void pump();
      },
      /** The app is closed: whatever the server has not received is still on disk, as with the real engine. */
      forgetListeners(): void {
        listeners.clear();
        sessionListeners.clear();
      },
      /**
       * The server will do what the next guarded write asks, but its answer never arrives. With `deaf`, nothing else
       * from the server does either, until hearAgain(): the line looks open and is dead.
       */
      loseNextAnswer(o?: { deaf?: boolean }): void {
        loseAnswers += 1;
        deafNext = Boolean(o?.deaf);
      },
      hearAgain(): void {
        deaf = false;
        pullAll();
      },
      /** Runs on the server just before this phone's next compare-and-set is looked at. */
      beforeNextClaim(fn: () => void): void {
        beforeGuarded = fn;
      },
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      data: <T = any,>(coll: string, id: string): T | undefined => view(coll, id)?.data as T | undefined,
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      all: <T = any,>(coll: string): { id: string; data: T }[] => db.list(coll).map((d) => ({ id: d.id, data: d.data as T })),
      queued: (): number => outbox.length,
      _hear(ops: Op[]): void {
        if (!online || deaf) return;
        const colls = new Set(ops.map((op) => op.coll));
        ops.forEach((op) => pull(op.coll, op.id));
        colls.forEach(changed);
      },
      _newSession(): void {
        session = makeSession();
        sessionListeners.forEach((fn) => fn());
      },
    };
    return phone;
  }

  const phoneA = createPhone(MEMBER_A);
  phones.push(phoneA);
  const phoneB = createPhone(MEMBER_B);
  phones.push(phoneB);

  return {
    phoneA, phoneB, createdAt,
    now: (): number => clock,
    advance(ms: number): void {
      clock += ms;
    },
    /** Member B joins a Raft that was made with `solo`. */
    join(): void {
      members = [MEMBER_A, MEMBER_B];
      phones.forEach((phone) => phone._newSession());
    },
    /** What the server holds. */
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    data: <T = any,>(coll: string, id: string): T | undefined => server.get(coll)?.get(id)?.data as T | undefined,
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    all: <T = any,>(coll: string): { id: string; data: T; private: boolean }[] =>
      [...(server.get(coll) ?? [])].map(([id, s]) => ({ id, data: s.data as T, private: s.private })),
    /** A plain write straight on the server, as `by`. */
    write(coll: string, id: string, data: unknown, by = MEMBER_A.id): void {
      commit([{ op: 'merge', coll, id, patch: copy(data) as Json }], by);
    },
    /** Let everything in flight arrive. */
    async settle(): Promise<void> {
      for (let i = 0; i < 6; i++) await new Promise((resolve) => setTimeout(resolve, 0));
    },
  };
}
