// Two phones and a server in memory, behaving like docs/api/sdk.md says the real ones do: optimistic writes with a
// durable queue, per-member views of private and sealed documents, revisions, compare-and-set, offline and on.
// Test support only; not exported from index.ts.
import { useCallback, useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react';
import { ConflictError, OfflineError, useSettledWith } from '../ports';
import type { ActivityPost, BatchOp, Doc, GrantAnswer, GrantOrder, Json, NotifyOptions, PlayRecord, Ports } from '../ports';
import type { Runtime } from '../runtime';

type Dict = Record<string, unknown>;
const isDict = (x: unknown): x is Dict => typeof x === 'object' && x !== null && !Array.isArray(x);
const clone = <T>(x: T): T => (x === undefined ? x : JSON.parse(JSON.stringify(x)) as T);

/** RFC 7396: null removes a key (also when the target has none), arrays are replaced whole. */
export function mergePatch(target: unknown, patch: unknown): unknown {
  if (!isDict(patch)) return patch;
  const out: Dict = isDict(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}

function incAt(data: unknown, field: string, by: number): unknown {
  const root: Dict = isDict(data) ? { ...data } : {};
  let at = root;
  const path = field.split('.');
  for (const k of path.slice(0, -1)) {
    at[k] = isDict(at[k]) ? { ...(at[k] as Dict) } : {};
    at = at[k] as Dict;
  }
  const last = path[path.length - 1]!;
  at[last] = (typeof at[last] === 'number' ? at[last] as number : 0) + by;
  return root;
}

function apply(cur: unknown, op: BatchOp): unknown {
  if (op.op === 'set') return clone(op.data);
  if (op.op === 'merge') return mergePatch(cur, clone(op.patch));
  if (op.op === 'inc') return incAt(cur, op.field, op.by);
  return undefined;
}

interface Row {
  coll: string; id: string; data: unknown; rev: number; deleted: boolean;
  createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
  vis: 'shared' | 'private' | 'sealed'; seal: string | null;
}
interface Mutation { ops: BatchOp[]; cas: boolean; at: number; resolve: () => void; reject: (err: unknown) => void }

export class FakeRaft {
  time = Date.UTC(2026, 5, 10, 12);
  /** The real server keeps the revision on a reveal; the spec assumed it bumps it. The kit must survive both. */
  revealBumpsRev = false;
  paired = true;
  readonly rows = new Map<string, Row>();
  readonly grants = new Map<string, GrantOrder & { by: string }>();
  readonly inbox = new Map<string, NotifyOptions & { to: string }>();
  readonly noticesSent: (NotifyOptions & { to: string })[] = [];
  readonly cleared: string[] = [];
  readonly feed = new Map<string, ActivityPost & { by: string }>();
  readonly plays: { by: string; feature: string; rec: PlayRecord }[] = [];
  /** Installed features, as the registry would list them. */
  installed: { id: string; icon: string; status: string }[] = [];
  shellCap = Infinity;
  private ids = 0;
  readonly a: FakePhone = new FakePhone(this, 'aa');
  readonly b: FakePhone = new FakePhone(this, 'bb');
  readonly phones: FakePhone[] = [this.a, this.b];

  newId(): string {
    this.ids += 1;
    return `id${String(this.ids).padStart(6, '0')}`;
  }
  days(n: number): void { this.time += n * 86_400_000; }
  other(phone: FakePhone): FakePhone { return phone.me === this.a.me ? this.b : this.a; }
  /** One more device of a member who already has one (the SDK's linkDevice). */
  linkDevice(me: string): FakePhone {
    const phone = new FakePhone(this, me);
    this.phones.push(phone);
    phone.sync();
    return phone;
  }
  /** Let queued writes, answers and follow-up work run. */
  async settle(): Promise<void> {
    for (let i = 0; i < 60; i++) await Promise.resolve();
  }

  /** All or nothing. */
  commit(by: string, ops: readonly BatchOp[]): void {
    const staged = new Map<string, Row>();
    const seals = new Set<string>();
    for (const op of ops) {
      const key = `${op.coll}\n${op.id}`;
      const row = staged.get(key) ?? this.rows.get(key);
      const exists = Boolean(row && !row.deleted);
      if (exists && row!.createdBy !== by && row!.vis !== 'shared') throw new Error(`forbidden: ${op.id}`);
      const opts = 'opts' in op ? op.opts : undefined;
      if (opts?.ifRev !== undefined && opts.ifRev !== (exists ? row!.rev : 0)) throw new ConflictError();
      if (op.op === 'del' && !exists) continue;
      const base: Row = exists ? row! : {
        coll: op.coll, id: op.id, data: undefined, rev: row?.rev ?? 0, deleted: false, createdAt: this.time, createdBy: by,
        updatedAt: this.time, updatedBy: by, vis: opts?.sealed ? 'sealed' : opts?.private ? 'private' : 'shared', seal: opts?.sealed ?? null,
      };
      staged.set(key, {
        ...base, data: op.op === 'del' ? null : apply(base.data, op), rev: base.rev + 1, deleted: op.op === 'del', updatedAt: this.time, updatedBy: by,
      });
      if (base.seal && op.op !== 'del') seals.add(`${op.coll}\n${base.seal}`);
    }
    for (const [key, row] of staged) this.rows.set(key, row);
    for (const [key, row] of this.rows) {
      if (row.deleted || !row.seal || !seals.has(`${row.coll}\n${row.seal}`) || row.vis !== 'sealed') continue;
      const authors = new Set([...this.rows.values()].filter((r) => !r.deleted && r.coll === row.coll && r.seal === row.seal).map((r) => r.createdBy));
      if (authors.size > 1) this.rows.set(key, { ...row, vis: 'shared', rev: row.rev + (this.revealBumpsRev ? 1 : 0) });
    }
  }

  view(member: string): Map<string, Doc> {
    const out = new Map<string, Doc>();
    for (const [key, r] of this.rows) {
      const mine = r.createdBy === member;
      if (r.deleted || (r.vis === 'private' && !mine)) continue;
      const locked = r.vis === 'sealed' && !mine;
      out.set(key, {
        coll: r.coll, id: r.id, data: locked ? null : clone(r.data), rev: r.rev, createdAt: r.createdAt, createdBy: r.createdBy,
        updatedAt: r.updatedAt, updatedBy: r.updatedBy, private: r.vis !== 'shared', locked, pending: false,
      });
    }
    return out;
  }
}

export class FakePhone {
  online = true;
  /** true = my writes are on the wire but have not reached the server; the server's news still reaches me */
  held = false;
  /** true = compare-and-set writes land, but the server's answer never comes back */
  mute = false;
  /** where I am in the app */
  at: string | null = null;
  path = '/';
  wentTo: string[] = [];
  private queue: Mutation[] = [];
  private server = new Map<string, Doc>();
  private docs = new Map<string, Doc>();
  private lists = new Map<string, Doc[]>();
  private subs = new Set<() => void>();
  private handlers = new Map<string, Set<(msg: unknown, from: string) => void>>();
  readonly ports: Ports;

  constructor(readonly raft: FakeRaft, readonly me: string) {
    this.ports = this.makePorts();
  }

  /** What PartyProviders would have mounted on this phone. */
  runtime(moduleId = 'party-rather'): Runtime {
    const phone = this;
    return {
      ports: this.ports, moduleId, me: this.me,
      get partner() { return phone.partnerId(); },
      online: () => phone.online,
      whereabouts: () => phone.partnerWhereabouts(),
    };
  }

  partnerId(): string | null { return this.raft.paired ? this.raft.other(this).me : null; }
  partnerWhereabouts(): { online: boolean; at: string | null } {
    const other = this.raft.other(this);
    const seen = this.online && other.online && this.raft.paired;
    return { online: seen, at: seen ? other.at : null };
  }

  setOnline(on: boolean): void {
    this.online = on;
    if (on) { this.pump(); this.sync(); } else {
      const [lost, kept] = [this.queue.filter((m) => m.cas), this.queue.filter((m) => !m.cas)];
      this.queue = kept;
      for (const m of lost) m.reject(new OfflineError());
      this.rebuild();
    }
    this.raft.other(this).changed();
  }
  hold(): void { this.held = true; }
  release(): void { this.held = false; this.pump(); }

  goTo(at: string | null, path = '/'): void {
    this.at = at;
    this.path = path;
    this.changed();
    this.raft.other(this).changed();
  }

  private changed(): void { for (const fn of [...this.subs]) fn(); }

  /** Take over the server's state, if there is a line to it. */
  sync(): void {
    if (!this.online) return;
    this.server = this.raft.view(this.me);
    this.rebuild();
  }

  private rebuild(): void {
    const next = new Map(this.server);
    for (const m of this.queue) {
      for (const op of m.ops) {
        const key = `${op.coll}\n${op.id}`;
        if (op.op === 'del') { next.delete(key); continue; }
        const cur = next.get(key);
        const opts = 'opts' in op ? op.opts : undefined;
        next.set(key, {
          coll: op.coll, id: op.id, rev: cur?.rev ?? 0, createdAt: cur?.createdAt ?? m.at, createdBy: cur?.createdBy ?? this.me,
          private: cur?.private ?? Boolean(opts?.private || opts?.sealed), locked: false,
          data: apply(cur?.data, op) as Json, updatedAt: m.at, updatedBy: this.me, pending: true,
        });
      }
    }
    for (const [key, doc] of next) {
      const old = this.docs.get(key);
      if (old && JSON.stringify(old) === JSON.stringify(doc)) next.set(key, old);
    }
    this.docs = next;
    this.lists.clear();
    this.changed();
  }

  private submit(ops: BatchOp[]): Promise<void> {
    const cas = ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined);
    if (cas && !this.online) return Promise.reject(new OfflineError());
    return new Promise((resolve, reject) => {
      this.queue.push({ ops: clone(ops), cas, at: this.raft.time, resolve, reject });
      this.rebuild();
      if (!cas) resolve();
      void Promise.resolve().then(() => this.pump());
    });
  }

  private pump(): void {
    while (this.online && !this.held && this.queue.length) {
      const m = this.queue.shift()!;
      try {
        this.raft.commit(this.me, m.ops);
        for (const phone of this.raft.phones) if (phone !== this) phone.sync();
        this.sync();
        if (m.cas && this.mute) m.reject(new OfflineError());
        else m.resolve();
      } catch (err) {
        this.sync();
        if (!m.cas) throw err; // a refused plain write is a bug in the kit
        m.reject(err);
      }
    }
  }

  list(coll: string): Doc[] {
    let list = this.lists.get(coll);
    if (!list) {
      list = [...this.docs.values()].filter((d) => d.coll === coll).sort((x, y) => (x.id < y.id ? -1 : 1));
      this.lists.set(coll, list);
    }
    return list;
  }

  private async one<T>(op: BatchOp): Promise<Doc<T>> {
    const done = this.submit([op]);
    const optimistic = this.docs.get(`${op.coll}\n${op.id}`);
    await done;
    return (this.docs.get(`${op.coll}\n${op.id}`) ?? optimistic) as Doc<T>;
  }

  private subscribe = (cb: () => void): (() => void) => {
    this.subs.add(cb);
    return () => { this.subs.delete(cb); };
  };

  private makePorts(): Ports {
    const phone = this;
    const { raft } = this;
    const docs: Ports['docs'] = {
      get: <T,>(coll: string, id: string) => phone.docs.get(`${coll}\n${id}`) as Doc<T> | undefined,
      list: <T,>(coll: string) => phone.list(coll) as Doc<T>[],
      isLoading: () => false,
      load: () => Promise.resolve(),
      subscribe: (_coll, cb) => phone.subscribe(cb),
      set: (coll, id, data, opts) => phone.one({ op: 'set', coll, id, data: data as Json, opts }),
      merge: (coll, id, patch, opts) => phone.one({ op: 'merge', coll, id, patch: patch as Json, opts }),
      del: (coll, id, opts) => phone.submit([{ op: 'del', coll, id, opts }]),
      batch: (ops) => phone.submit(ops),
      async update<T>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined) {
        for (let attempt = 0; ; attempt++) {
          const cur = phone.docs.get(`${coll}\n${id}`);
          const next = fn(clone(cur?.data) as T | undefined);
          try {
            return await phone.one<T>({ op: 'set', coll, id, data: next as Json, opts: { ifRev: cur?.rev ?? 0 } });
          } catch (err) {
            if (!(err instanceof ConflictError) || attempt >= 4) throw err;
          }
        }
      },
    };
    const use = <T,>(read: () => T): T => useSyncExternalStore(phone.subscribe, read, read);
    return {
      docs,
      now: () => raft.time,
      newId: () => raft.newId(),
      today: () => new Date(raft.time).toISOString().slice(0, 10),
      identity: () => ({ me: phone.me, partner: phone.partnerId() }),
      async grant(order): Promise<GrantAnswer> {
        if (raft.grants.has(order.key)) return { shells: 0, pearls: 0, xp: 0, duplicate: true, capped: false };
        raft.grants.set(order.key, { ...order, by: phone.me });
        const shells = Math.min(order.shells ?? 0, raft.shellCap);
        return { shells, pearls: order.pearls ?? 0, xp: order.xp ?? 0, duplicate: false, capped: shells < (order.shells ?? 0) };
      },
      async notifyPartner(opts) {
        const to = phone.partnerId();
        if (!to) return null;
        raft.noticesSent.push({ ...opts, to });
        raft.inbox.set(`${to}|${opts.key}`, { ...opts, to });
        return 'sent';
      },
      async clearNotice(key) {
        raft.cleared.push(key);
        for (const m of [raft.a.me, raft.b.me]) raft.inbox.delete(`${m}|${key}`);
      },
      async post(item) {
        const key = item.key ?? raft.newId();
        if (raft.feed.has(key)) return null;
        raft.feed.set(key, { ...item, by: phone.me });
        return key;
      },
      async recordPlay(feature, rec) {
        if (rec.key && raft.plays.some((p) => p.by === phone.me && p.rec.key === rec.key)) return false;
        raft.plays.push({ by: phone.me, feature, rec });
        return true;
      },
      link: (moduleId, sub = '') => `/f/${moduleId}${sub === '/' ? '' : sub}`,
      go: (path) => { phone.wentTo.push(path); },
      hooks: {
        useIdentity() {
          const partner = use(() => phone.partnerId());
          return useMemo(() => ({ me: phone.me, partner }), [partner]);
        },
        useOnline: () => use(() => phone.online),
        useWhereabouts() {
          const online = use(() => phone.partnerWhereabouts().online);
          const at = use(() => phone.partnerWhereabouts().at);
          return useMemo(() => ({ online, at }), [online, at]);
        },
        useCollection<T>(coll: string) {
          const list = use(() => phone.list(coll));
          return useMemo(() => ({ docs: list as Doc<T>[], loading: false }), [list]);
        },
        useDoc<T>(coll: string, id: string | null | undefined) {
          const doc = use(() => (id ? phone.docs.get(`${coll}\n${id}`) : undefined));
          return useMemo(() => ({ doc: doc as Doc<T> | undefined, loading: false }), [doc]);
        },
        useSettled: (coll) => useSettledWith(docs, coll),
        useChannel<T>(name: string, handler: (msg: T, from: string) => void) {
          const latest = useRef(handler);
          useEffect(() => { latest.current = handler; });
          useEffect(() => {
            const set = phone.handlers.get(name) ?? new Set();
            phone.handlers.set(name, set);
            const fn = (msg: unknown, from: string): void => latest.current(msg as T, from);
            set.add(fn);
            return () => { set.delete(fn); };
          }, [name]);
          return useCallback((msg: T) => phone.send(name, msg), [name]);
        },
        usePath: () => use(() => phone.path),
        useInstalled() {
          const [features] = useState(raft.installed);
          return { features, loading: false };
        },
      },
    };
  }

  readonly sent: { name: string; msg: unknown }[] = [];
  send(name: string, msg: unknown): void {
    this.sent.push({ name, msg });
    const other = this.raft.other(this);
    if (this.online && other.online) for (const fn of [...(other.handlers.get(name) ?? [])]) fn(msg, this.me);
  }
}
