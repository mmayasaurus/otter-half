// A Raft's server and its phones, in memory: enough of the data layer to prove the rules of this kit.
// Every phone has its own cache and outbox. A write shows on its phone at once, like in the app, and rolls back when refused.
import { ApiError, ConflictError, OfflineError } from '@/core/sdk';
import type { BatchOp, Doc, Json } from '@/core/sdk';
import type { DbLike, Env, PartnerPresence, Person } from './env';

interface Stored {
  coll: string; id: string; data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
  private: boolean; sealed?: string; deleted: boolean;
}
interface Pending { ops: BatchOp[]; done(): void; fail(err: Error): void }

export interface FakeClock {
  now(): number;
  /** Jumps to a moment and fires everything due before it, in order. */
  set(ms: number): void;
  advance(ms: number): void;
}
export interface FakeClient {
  readonly member: Person;
  db: DbLike;
  setOnline(on: boolean): void;
  online(): boolean;
  /** What this phone sees of the partner. By default that follows the partner's own phone. */
  presence: { set(p: PartnerPresence | null): void };
  /** Writes this phone still has to send. */
  outbox(): number;
  /** Everything a kit needs from this phone but the platform and content. */
  env: Pick<Env, 'db' | 'now' | 'newId' | 'crew' | 'onCrew' | 'presence' | 'online' | 'onOnline' | 'after' | 'device'>;
}
export interface FakeServer {
  client(member: Person): FakeClient;
  /** Push every pending change to every online phone. Only needed with `autoDeliver: false`. */
  deliver(): void;
  docs(coll: string): { id: string; rev: number; data: unknown }[];
  /** Puts a document in place without any phone doing it. */
  put(coll: string, id: string, data: unknown, by?: string): void;
  /** Runs just before a batch is applied: the place to slip in somebody else's change. */
  intercept(fn: ((ops: readonly BatchOp[], by: string) => void) | null): void;
  /** Batches that carried a compare-and-set, in the order they arrived. */
  log: { by: string; ops: BatchOp[]; ok: boolean }[];
  clock: FakeClock;
}

const copy = <T>(v: T): T => (v === undefined ? v : JSON.parse(JSON.stringify(v)) as T);
const isObject = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);

function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: Record<string, Json> = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}
function increment(target: Json | undefined, field: string, by: number): Json {
  const [head = '', ...rest] = field.split('.');
  const out: Record<string, Json> = isObject(target) ? { ...target } : {};
  if (rest.length) out[head] = increment(out[head], rest.join('.'), by);
  else {
    const was = out[head];
    if (was !== undefined && typeof was !== 'number') throw new ApiError('invalid', `inc: "${field}" is not a number`);
    out[head] = (was ?? 0) + by;
  }
  return out;
}
/** The document's next content; undefined deletes it. */
function applyOp(data: Json | undefined, op: BatchOp): Json | undefined {
  if (op.op === 'del') return undefined;
  if (op.op === 'set') return op.data;
  if (op.op === 'merge') return mergePatch(data, op.patch);
  return increment(data, op.field, op.by);
}
const guardOf = (op: BatchOp): number | undefined => ('opts' in op ? op.opts?.ifRev : undefined);

function check(ops: BatchOp[]): void {
  if (ops.length > 100) throw new ApiError('invalid', 'at most 100 operations');
  for (const op of ops) {
    if (!/^[A-Za-z0-9._-]{1,80}$/.test(op.id)) throw new ApiError('invalid', `Bad id "${op.id}"`);
    if (op.op === 'inc' && !Number.isFinite(op.by)) throw new ApiError('invalid', 'inc needs a number');
  }
}

export function createFakeServer(o: { autoDeliver?: boolean } = {}): FakeServer {
  const auto = o.autoDeliver ?? true;
  const store = new Map<string, Map<string, Stored>>();
  const clients: { member: Person; receive(docs: Stored[]): void; resend(): void; isOnline(): boolean; state: Record<string, Json>;
    crewChanged(): void; presenceChanged(): void }[] = [];
  const undelivered = new Map<object, Map<string, Stored>>();
  const log: FakeServer['log'] = [];
  let interceptor: Parameters<FakeServer['intercept']>[0] = null;
  let ids = 0;

  // ---- time
  let time = Date.UTC(2031, 2, 3, 9, 0, 0);
  let timerSeq = 0;
  const timers = new Map<number, { at: number; fn: () => void }>();
  const clock: FakeClock = {
    now: () => time,
    set(ms) {
      for (;;) {
        const due = [...timers.entries()].filter(([, t]) => t.at <= ms).sort((a, b) => a[1].at - b[1].at || a[0] - b[0])[0];
        if (!due) break;
        timers.delete(due[0]);
        time = Math.max(time, due[1].at);
        due[1].fn();
      }
      time = Math.max(time, ms);
    },
    advance: (ms) => clock.set(time + ms),
  };
  const after = (ms: number, fn: () => void): (() => void) => {
    const id = ++timerSeq;
    timers.set(id, { at: time + Math.max(0, ms), fn });
    return () => { timers.delete(id); };
  };

  // ---- documents
  const coll = (name: string): Map<string, Stored> => {
    let c = store.get(name);
    if (!c) store.set(name, (c = new Map()));
    return c;
  };
  const live = (name: string, id: string): Stored | undefined => {
    const d = store.get(name)?.get(id);
    return d && !d.deleted ? d : undefined;
  };

  function spread(changed: Stored[], author: object | null): void {
    for (const c of clients) {
      if (c === author) { c.receive(changed); continue; }
      if (!undelivered.has(c)) undelivered.set(c, new Map());
      for (const d of changed) undelivered.get(c)!.set(`${d.coll}/${d.id}`, d);
    }
    if (auto) queueMicrotask(deliver);
  }
  function deliver(): void {
    for (const c of clients) {
      const waiting = undelivered.get(c);
      if (!waiting?.size || !c.isOnline()) continue;
      undelivered.delete(c);
      c.receive([...waiting.values()]);
    }
  }

  /** All or nothing. Throws ConflictError with the current versions already in the author's cache. */
  function commit(author: (typeof clients)[number], ops: BatchOp[]): void {
    const guarded = ops.some((op) => guardOf(op) !== undefined);
    interceptor?.(ops, author.member.id);
    const refused = ops.filter((op) => guardOf(op) !== undefined && guardOf(op) !== (live(op.coll, op.id)?.rev ?? 0));
    if (guarded) log.push({ by: author.member.id, ops, ok: refused.length === 0 });
    if (refused.length) {
      author.receive(refused.map((op) => store.get(op.coll)?.get(op.id)).filter((d): d is Stored => d !== undefined));
      throw new ConflictError();
    }
    const staged = new Map<string, Stored>();
    for (const op of ops) {
      const key = `${op.coll}/${op.id}`;
      const was = staged.get(key) ?? coll(op.coll).get(op.id);
      const now = was && !was.deleted ? was : undefined;
      const data = applyOp(now?.data, op);
      const opts = op.op === 'set' || op.op === 'merge' ? op.opts : undefined;
      const sealed = now ? now.sealed : opts?.sealed;
      staged.set(key, {
        coll: op.coll, id: op.id, data: data === undefined ? null : copy(data), rev: (was?.rev ?? 0) + 1,
        createdAt: now?.createdAt ?? time, createdBy: now?.createdBy ?? author.member.id, updatedAt: time, updatedBy: author.member.id,
        private: now ? now.private : Boolean(opts?.private), ...(sealed !== undefined ? { sealed } : {}), deleted: data === undefined,
      });
    }
    for (const d of staged.values()) coll(d.coll).set(d.id, d);
    spread([...staged.values()], author);
  }

  /** What a member may see of a stored document. */
  function seenBy(d: Stored, memberId: string): Doc<unknown> | undefined {
    if (d.deleted || (d.private && d.createdBy !== memberId)) return undefined;
    const open = d.sealed === undefined || d.createdBy === memberId
      || [...coll(d.coll).values()].some((x) => !x.deleted && x.sealed === d.sealed && x.createdBy !== d.createdBy);
    return {
      coll: d.coll, id: d.id, data: open ? d.data : null, rev: d.rev, createdAt: d.createdAt, createdBy: d.createdBy, updatedAt: d.updatedAt,
      updatedBy: d.updatedBy, private: d.private || !open, locked: !open, pending: false,
    };
  }

  function client(member: Person): FakeClient {
    const confirmed = new Map<string, Map<string, Doc<unknown>>>();
    const shown = new Map<string, Doc<unknown>[]>();
    /** Every id ever seen in a collection, sorted. */
    const order = new Map<string, { known: Set<string>; sorted: string[] }>();
    /** What `get` answered since the last change of a collection. */
    const seen = new Map<string, Map<string, { doc: Doc<unknown> | undefined }>>();
    const subs = new Map<string, Set<() => void>>();
    const outbox: Pending[] = [];
    const onlineSubs = new Set<() => void>();
    const presenceSubs = new Set<() => void>();
    const crewSubs = new Set<() => void>();
    const kept = new Map<string, string>();
    let online = true;
    let pinned: PartnerPresence | null = null;
    let sending = false;

    const touch = (changed: readonly { coll: string; id: string }[]): void => {
      const all = new Set(changed.map((d) => d.coll));
      for (const name of all) shown.delete(name);
      for (const { coll: name, id } of changed) {
        seen.get(name)?.delete(id);
        if (!order.get(name)?.known.has(id)) order.delete(name);
      }
      for (const name of all) for (const cb of [...(subs.get(name) ?? [])]) cb();
    };
    const mine = (name: string): Map<string, Doc<unknown>> => {
      let c = confirmed.get(name);
      if (!c) confirmed.set(name, (c = new Map()));
      return c;
    };

    const self: (typeof clients)[number] = {
      member, state: {}, isOnline: () => online,
      receive(docs) {
        const changed: Stored[] = [];
        for (const d of docs) {
          // the second half of a sealed pair opens the first one
          const group = d.sealed === undefined ? [d] : [...coll(d.coll).values()].filter((x) => x.sealed === d.sealed);
          for (const g of group) {
            const view = seenBy(g, member.id);
            if (view) mine(g.coll).set(g.id, view);
            else mine(g.coll).delete(g.id);
            changed.push(g);
          }
        }
        touch(changed);
      },
      resend: () => { void send(); },
      crewChanged: () => { for (const cb of [...crewSubs]) cb(); },
      presenceChanged: () => { for (const cb of [...presenceSubs]) cb(); },
    };

    /** One document with the outbox on top; undefined when it is not there. */
    function get(name: string, id: string): Doc<unknown> | undefined {
      const known = seen.get(name)?.get(id);
      if (known) return known.doc;
      let doc = mine(name).get(id);
      for (const { ops } of outbox) {
        for (const op of ops) {
          if (op.coll !== name || op.id !== id) continue;
          const data = applyOp(doc?.data as Json | undefined, op);
          doc = data === undefined ? undefined : {
            coll: name, id, data, rev: doc?.rev ?? 0, createdAt: doc?.createdAt ?? time, createdBy: doc?.createdBy ?? member.id,
            updatedAt: time, updatedBy: member.id, private: doc?.private ?? false, locked: false, pending: true,
          };
        }
      }
      if (!seen.has(name)) seen.set(name, new Map());
      seen.get(name)!.set(id, { doc });
      return doc;
    }
    /** The whole collection, ordered by id; the array is kept until something changes. */
    function list(name: string): Doc<unknown>[] {
      const known = shown.get(name);
      if (known) return known;
      let ids = order.get(name);
      if (!ids) {
        const all = new Set(mine(name).keys());
        for (const { ops } of outbox) for (const op of ops) if (op.coll === name) all.add(op.id);
        order.set(name, (ids = { known: all, sorted: [...all].sort() }));
      }
      const docs = ids.sorted.map((id) => get(name, id)).filter((d): d is Doc<unknown> => d !== undefined);
      shown.set(name, docs);
      return docs;
    }

    async function send(): Promise<void> {
      if (sending) return;
      sending = true;
      await Promise.resolve();
      while (online && outbox.length) {
        const job = outbox[0]!;
        let failure: Error | null = null;
        try {
          commit(self, job.ops);
        } catch (err) {
          failure = err as Error;
        }
        outbox.shift();
        touch(job.ops);
        if (failure) job.fail(failure);
        else job.done();
        await Promise.resolve();
      }
      sending = false;
    }

    function batch(input: BatchOp[]): Promise<void> {
      if (!input.length) return Promise.resolve();
      const ops = copy(input);
      try {
        check(ops);
      } catch (err) {
        return Promise.reject(err as Error);
      }
      const guarded = ops.some((op) => guardOf(op) !== undefined);
      if (guarded && !online) return Promise.reject(new OfflineError());
      return new Promise((resolve, reject) => {
        outbox.push({
          ops,
          done: () => { if (guarded) resolve(); },
          fail: (err) => { if (guarded) reject(err); else console.error('[fake server] refused a queued write', err); },
        });
        touch(ops);
        if (!guarded) resolve(); // a plain write counts as done once it is queued
        void send();
      });
    }

    const db: DbLike = {
      get: <T>(name: string, id: string) => get(name, id) as Doc<T> | undefined,
      list: <T>(name: string) => list(name) as Doc<T>[],
      isLoading: () => false,
      load: () => Promise.resolve(),
      set: (name, id, data, opts) => batch([{ op: 'set', coll: name, id, data: data as Json, ...(opts ? { opts } : {}) }]),
      merge: (name, id, patch, opts) => batch([{ op: 'merge', coll: name, id, patch: patch as Json, ...(opts ? { opts } : {}) }]),
      inc: (name, id, field, by) => batch([{ op: 'inc', coll: name, id, field, by }]),
      del: (name, id, opts) => batch([{ op: 'del', coll: name, id, ...(opts ? { opts } : {}) }]),
      batch,
      subscribe(name, cb) {
        if (!subs.has(name)) subs.set(name, new Set());
        subs.get(name)!.add(cb);
        return () => { subs.get(name)?.delete(cb); };
      },
    };

    const other = (): (typeof clients)[number] | undefined => clients.find((c) => c.member.id !== member.id);
    const others = (): void => { for (const c of clients) if (c.member.id !== member.id) c.presenceChanged(); };
    const listen = (set: Set<() => void>) => (cb: () => void) => { set.add(cb); return () => { set.delete(cb); }; };

    clients.push(self);
    self.receive([...store.values()].flatMap((c) => [...c.values()]));
    for (const c of clients) c.crewChanged();

    return {
      member, db, outbox: () => outbox.length, online: () => online,
      setOnline(on) {
        if (on === online) return;
        online = on;
        others();
        if (!on) return;
        deliver();
        void send();
        for (const cb of [...onlineSubs]) cb();
      },
      presence: { set(p) { pinned = p; self.presenceChanged(); } },
      env: {
        db, now: clock.now, after, online: () => online, onOnline: listen(onlineSubs),
        newId: () => `${time.toString(36)}-${(++ids).toString(36).padStart(4, '0')}`,
        crew: () => ({ me: member, partner: other()?.member ?? null }),
        onCrew: listen(crewSubs),
        presence: {
          partner() {
            if (pinned) return pinned;
            const them = clients.find((c) => c.member.id !== member.id && c.isOnline());
            return them && online ? { online: true, state: them.state } : { online: false, state: {} };
          },
          subscribe: listen(presenceSubs),
          set(patch) {
            const next = { ...self.state, ...patch };
            for (const [k, v] of Object.entries(next)) if (v === null) delete next[k];
            self.state = next;
            others();
          },
        },
        device: { get: (key) => kept.get(key) ?? null, set: (key, value) => { kept.set(key, value); } },
      },
    };
  }

  return {
    client, deliver, log, clock,
    docs: (name) => [...coll(name).values()].filter((d) => !d.deleted).sort((a, b) => (a.id < b.id ? -1 : 1))
      .map(({ id, rev, data }) => ({ id, rev, data })),
    put(name, id, data, by = 'server') {
      const was = coll(name).get(id);
      const doc: Stored = {
        coll: name, id, data: copy(data) as Json, rev: (was?.rev ?? 0) + 1, createdAt: was?.createdAt ?? time, createdBy: was?.createdBy ?? by,
        updatedAt: time, updatedBy: by, private: false, deleted: data === undefined,
      };
      coll(name).set(id, doc);
      spread([doc], null);
      if (auto) deliver();
    },
    intercept(fn) { interceptor = fn; },
  };
}
