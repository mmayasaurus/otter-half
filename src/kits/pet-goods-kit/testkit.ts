// Tests only: one little server, two phones. It models what the kit relies on — revisions, compare-and-set,
// all-or-nothing batches, merge patches, documents private to their author, optimistic plain writes that wait in
// a queue while a phone is offline — plus one shared wallet. Import it from tests, never from the app.
import type { BatchOp, Doc, Json, WriteOpts } from '@/core/sdk';
import type { ActivityPost, NotifyOptions } from '@/core/services';
import { CATALOG } from './catalog';
import { makeRng } from './logic/random';
import { createGoods } from './store/store';
import type { Goods } from './store/store';
import type { GoodsDb, GoodsDeps } from './store/deps';
import type { OwnedItem, PearlMode } from './types';

const named = (name: string): Error => Object.assign(new Error(name), { name });

type Obj = { [key: string]: Json };
const isObj = (v: unknown): v is Obj => typeof v === 'object' && v !== null && !Array.isArray(v);
function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isObj(patch)) return patch;
  const out: Obj = isObj(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}
const copy = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;

interface Stored { data: Json; rev: number; by: string; private: boolean }

export interface Phone {
  goods: Goods;
  deps: GoodsDeps;
  storage: Map<string, string>;
  toasts: OwnedItem[];
  reports: string[];
  setOnline(on: boolean): void;
  /** the documents this phone holds, private ones of the other partner excluded */
  sees(coll: string): { id: string; data: unknown }[];
  /** a fresh start of the app on the same phone (same storage, same account) */
  restart(): Phone;
}

export interface World {
  a: Phone;
  b: Phone;
  /** a second device of A */
  extra(who: 'a' | 'b'): Phone;
  clock: { now: number };
  wallet: { shells: number; pearls: number };
  spends: { shells?: number; pearls?: number }[];
  /** what each pay key took; `back` once it was given back */
  paid: Map<string, { shells: number; pearls: number; back: boolean }>;
  mode: { value: PearlMode | undefined };
  notices: (NotifyOptions & { to: string })[];
  cleared: string[];
  feed: ActivityPost[];
  /** runs right before the next spend; throw to simulate a crash or a lost answer */
  hooks: {
    beforeSpend?: () => void | Promise<void>; afterSpend?: () => void;
    /** runs after a write has reached the server; throw to lose the answer on its way back */
    afterWrite?: (ops: readonly BatchOp[]) => void;
  };
  all(coll: string): { id: string; data: unknown }[];
}

export const START = Date.UTC(2026, 2, 10, 12, 0, 0);

export function createWorld(opts: { paired?: boolean; shells?: number; pearls?: number; mode?: PearlMode } = {}): World {
  const paired = opts.paired ?? true;
  const server = new Map<string, Map<string, Stored>>();
  const table = (coll: string): Map<string, Stored> => {
    let t = server.get(coll);
    if (!t) server.set(coll, (t = new Map()));
    return t;
  };
  let ids = 0;
  const people = { a: { id: 'memberA', name: 'Robin' }, b: { id: 'memberB', name: 'Sam' } };
  const world = {
    clock: { now: START }, wallet: { shells: opts.shells ?? 1000, pearls: opts.pearls ?? 50 }, spends: [], paid: new Map(), mode: { value: opts.mode ?? 'open' },
    notices: [], cleared: [], feed: [], hooks: {},
    all: (coll: string) => [...table(coll)].map(([id, s]) => ({ id, data: copy(s.data) as unknown })),
  } as unknown as World;

  function commit(ops: readonly BatchOp[], by: string): void {
    const next = new Map<string, Stored | null>();
    for (const op of ops) {
      const key = `${op.coll}\n${op.id}`;
      const cur = next.has(key) ? next.get(key) ?? undefined : table(op.coll).get(op.id);
      if (cur?.private && cur.by !== by) throw named('ApiError');
      const w: WriteOpts | undefined = 'opts' in op ? op.opts : undefined;
      if (w?.ifRev !== undefined && w.ifRev !== (cur?.rev ?? 0)) throw named('ConflictError');
      if (op.op === 'del') { next.set(key, null); continue; }
      const data = op.op === 'set' ? op.data : op.op === 'merge' ? mergePatch(cur?.data, op.patch) : cur?.data ?? null;
      next.set(key, { data: copy(data), rev: (cur?.rev ?? 0) + 1, by: cur?.by ?? by, private: cur ? cur.private : Boolean(w?.private) });
    }
    for (const [key, s] of next) {
      const [coll, id] = key.split('\n') as [string, string];
      if (s) table(coll).set(id, s);
      else table(coll).delete(id);
    }
  }

  function phone(who: 'a' | 'b', storage = new Map<string, string>()): Phone {
    const me = people[who];
    const other = who === 'a' ? people.b : people.a;
    let online = true;
    /** while offline: what the phone had, and the plain writes waiting to go out */
    let frozen: Map<string, Map<string, Stored>> | null = null;
    const queue: BatchOp[][] = [];
    const onlineSubs = new Set<() => void>();
    const lists = new Map<string, { sig: string; docs: Doc[] }>();

    const view = (coll: string): Map<string, Stored> => {
      const src = frozen ? frozen.get(coll) ?? new Map<string, Stored>() : table(coll);
      return new Map([...src].filter(([, s]) => !s.private || s.by === me.id));
    };
    const toDoc = (coll: string, id: string, s: Stored): Doc => ({
      coll, id, data: copy(s.data), rev: s.rev, createdAt: 0, createdBy: s.by, updatedAt: 0, updatedBy: s.by, private: s.private, locked: false, pending: false,
    }) as unknown as Doc;
    const localApply = (ops: readonly BatchOp[]): void => {
      if (!frozen) return;
      for (const op of ops) {
        let t = frozen.get(op.coll);
        if (!t) frozen.set(op.coll, (t = new Map()));
        const cur = t.get(op.id);
        if (op.op === 'del') t.delete(op.id);
        else t.set(op.id, { data: copy(op.op === 'set' ? op.data : op.op === 'merge' ? mergePatch(cur?.data, op.patch) : cur?.data ?? null), rev: cur?.rev ?? 0, by: cur?.by ?? me.id, private: cur?.private ?? Boolean('opts' in op && op.opts?.private) });
      }
    };
    const write = async (ops: BatchOp[]): Promise<void> => {
      await Promise.resolve();
      if (online) { commit(ops, me.id); world.hooks.afterWrite?.(ops); return; }
      if (ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined)) throw named('OfflineError');
      localApply(ops);
      queue.push(copy(ops));
    };
    const get = (coll: string, id: string): Doc | undefined => {
      const s = view(coll).get(id);
      return s ? toDoc(coll, id, s) : undefined;
    };
    const db = {
      get, load: () => Promise.resolve(), refresh: async () => online,
      list(coll: string) {
        const v = view(coll);
        const sig = [...v].map(([id, s]) => `${id}:${s.rev}:${JSON.stringify(s.data)}`).join('|');
        const hit = lists.get(coll);
        if (hit?.sig === sig) return hit.docs;
        const docs = [...v].sort(([x], [y]) => (x < y ? -1 : 1)).map(([id, s]) => toDoc(coll, id, s));
        lists.set(coll, { sig, docs });
        return docs;
      },
      async set(coll: string, id: string, data: Json, o?: WriteOpts) { await write([{ op: 'set', coll, id, data, ...(o ? { opts: o } : {}) }]); return get(coll, id); },
      async merge(coll: string, id: string, patch: Json) { await write([{ op: 'merge', coll, id, patch }]); return get(coll, id); },
      async del(coll: string, id: string) { await write([{ op: 'del', coll, id }]); },
      async update(coll: string, id: string, fn: (cur: Json | undefined) => Json | null | undefined) {
        if (!online) throw named('OfflineError');
        const cur = get(coll, id);
        const next = fn(cur ? copy(cur.data as Json) : undefined);
        if (next === undefined) return cur; // leave it alone
        if (next === null) { if (cur) await write([{ op: 'del', coll, id, opts: { ifRev: cur.rev } }]); return undefined; }
        await write([{ op: 'set', coll, id, data: next, opts: { ifRev: cur?.rev ?? 0 } }]);
        return get(coll, id);
      },
      batch: write,
    } as unknown as GoodsDb;

    const toasts: OwnedItem[] = [];
    const reports: string[] = [];
    const deps: GoodsDeps = {
      db, me: () => me, partner: () => (paired ? other : null), online: () => online,
      onOnline(cb) { onlineSubs.add(cb); return () => { onlineSubs.delete(cb); }; },
      now: () => world.clock.now,
      today: () => new Date(world.clock.now).toISOString().slice(0, 10),
      dayKey: (ts) => new Date(ts).toISOString().slice(0, 10),
      newId: () => `id${String(++ids).padStart(6, '0')}`,
      makeRng, catalog: CATALOG,
      wallet: async () => ({ ...world.wallet }),
      async spend(amount, key) {
        await world.hooks.beforeSpend?.();
        if (!online) throw named('OfflineError');
        const before = world.paid.get(key);
        if (before) return !before.back;
        const s = amount.shells ?? 0;
        const p = amount.pearls ?? 0;
        if (world.wallet.shells < s || world.wallet.pearls < p) return false;
        world.wallet.shells -= s;
        world.wallet.pearls -= p;
        world.spends.push(amount);
        world.paid.set(key, { shells: s, pearls: p, back: false });
        world.hooks.afterSpend?.();
        return true;
      },
      async refund(key) {
        if (!online) throw named('OfflineError');
        const paid = world.paid.get(key);
        if (!paid || paid.back) return false;
        paid.back = true;
        world.wallet.shells += paid.shells;
        world.wallet.pearls += paid.pearls;
        return true;
      },
      async notifyPartner(o) { if (paired) world.notices.push({ ...o, to: other.id }); },
      async clearNotice(key) { world.cleared.push(key); },
      async postActivity(p) { world.feed.push(p); },
      pearlMode: async () => world.mode.value,
      toast: (o) => { toasts.push(o); },
      storage: { get: (k) => storage.get(k) ?? null, set: (k, v) => { storage.set(k, v); }, remove: (k) => { storage.delete(k); } },
      report: (what, error) => { reports.push(`${what}: ${String(error)}`); },
    };
    return {
      goods: createGoods(deps), deps, storage, toasts, reports,
      setOnline(on) {
        if (on === online) return;
        if (!on) {
          frozen = new Map([...server].map(([coll, t]) => [coll, new Map([...t].filter(([, s]) => !s.private || s.by === me.id).map(([id, s]) => [id, copy(s)]))]));
          online = false;
          return;
        }
        online = true;
        frozen = null;
        for (const ops of queue.splice(0)) commit(ops, me.id);
        for (const cb of [...onlineSubs]) cb();
      },
      sees: (coll) => [...view(coll)].map(([id, s]) => ({ id, data: copy(s.data) as unknown })),
      restart: () => phone(who, storage),
    };
  }

  world.a = phone('a');
  world.b = phone('b');
  world.extra = (who) => phone(who);
  return world;
}
