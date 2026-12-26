// An in-memory Raft with two phones, for unit tests only (never exported from index.ts). It models what the kit
// relies on in the document SDK and nothing more: revisions, compare-and-set, private and sealed documents,
// nested merge patches, optimistic local writes, and an online switch per phone.
import { ConflictError, OfflineError } from '@/core/sdk';
import type { BatchOp, Doc, Json, Member, WriteOpts } from '@/core/sdk';
import type { DuoDb, DuoIO } from '../io';
import { createLedger, type Ledger } from '../ledger';
import type { DuoPlatform, NoticeOut } from '../platform';
import type { MomentPlan } from '../types';

interface StoredDoc {
  coll: string; id: string; data: Json; rev: number; seal: string | null; private: boolean;
  createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
}

const at = (coll: string, id: string): string => `${coll}/${id}`;
const isObject = (v: unknown): v is Record<string, Json> => typeof v === 'object' && v !== null && !Array.isArray(v);

function merged(target: Json | undefined, patch: Json): Json {
  if (!isObject(patch)) return patch;
  const out: Record<string, Json> = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = merged(out[k], v);
  }
  return out;
}

export class FakeRaft {
  docs = new Map<string, StoredDoc>();
  phones: FakePhone[] = [];
  /** reward keys that have been paid */
  paid = new Set<string>();
  private rev = 0;
  constructor(public clock = Date.parse('2026-12-25T12:00:00Z'), public spaceId = 'raft_demo') {}

  /** Apply all operations or none. Throws ConflictError like the server. */
  apply(ops: readonly BatchOp[], by: string): void {
    const next = new Map(this.docs);
    for (const op of ops) {
      const key = at(op.coll, op.id);
      const cur = next.get(key);
      const opts: WriteOpts = ('opts' in op && op.opts) || {};
      if (opts.ifRev !== undefined && (cur?.rev ?? 0) !== opts.ifRev) throw new ConflictError();
      if (op.op === 'del') {
        next.delete(key);
        continue;
      }
      if (op.op === 'inc') throw new Error('the kit never uses inc');
      next.set(key, {
        coll: op.coll, id: op.id,
        data: JSON.parse(JSON.stringify(op.op === 'set' ? op.data : merged(cur?.data, op.patch))) as Json,
        rev: ++this.rev,
        seal: cur ? cur.seal : opts.sealed ?? null,
        private: cur ? cur.private : opts.private === true,
        createdAt: cur?.createdAt ?? this.clock, createdBy: cur?.createdBy ?? by,
        updatedAt: this.clock, updatedBy: by,
      });
    }
    this.docs = next;
  }

  reveal(coll: string, id: string, by: string): void {
    const doc = this.docs.get(at(coll, id));
    if (!doc || doc.createdBy !== by) throw new Error('only the author can reveal');
    this.docs.set(at(coll, id), { ...doc, private: false, rev: ++this.rev });
  }

  /** What one member is allowed to see right now. */
  visibleTo(member: string): Map<string, Doc> {
    const out = new Map<string, Doc>();
    for (const d of this.docs.values()) {
      const authors = d.seal === null ? null : new Set([...this.docs.values()].filter((o) => o.coll === d.coll && o.seal === d.seal).map((o) => o.createdBy));
      const sealed = authors !== null && authors.size < 2;
      if (d.private && d.createdBy !== member) continue;
      const locked = sealed && d.createdBy !== member;
      out.set(at(d.coll, d.id), {
        coll: d.coll, id: d.id, data: locked ? null : d.data, rev: d.rev, private: d.private || sealed, locked, pending: false,
        createdAt: d.createdAt, createdBy: d.createdBy, updatedAt: d.updatedAt, updatedBy: d.updatedBy,
      });
    }
    return out;
  }

  deliver(): void {
    for (const phone of this.phones) phone.pull();
  }
}

interface Platform extends DuoPlatform {
  grants: { moduleId: string; reason: string; key: string }[];
  notices: { moduleId: string; key: string; title: string; body?: string; link?: string; kind: string }[];
  cleared: string[];
  feed: { moduleId: string; text: string; key: string }[];
  stats: { moduleId: string; result: string; score?: number; key: string }[];
  failing: boolean;
}

function fakePlatform(paid: Set<string>): Platform {
  const guard = (p: Platform): void => {
    if (p.failing) throw new Error('the platform is having a nap');
  };
  const p: Platform = {
    grants: [], notices: [], cleared: [], feed: [], stats: [], failing: false,
    grant(moduleId: string, g: MomentPlan['grants'][number]) {
      guard(p);
      // A receipt counts for the whole Raft, whichever phone was paid.
      const duplicate = paid.has(g.key);
      paid.add(g.key);
      if (!duplicate) p.grants.push({ moduleId, reason: g.reason, key: g.key });
      return Promise.resolve(duplicate ? { shells: 0, pearls: 0, xp: 0, duplicate } : { shells: g.shells ?? 0, pearls: g.pearls ?? 0, xp: g.xp ?? 0, duplicate });
    },
    notifyPartner(moduleId: string, n: NoticeOut) {
      guard(p);
      p.notices.push({ moduleId, ...n });
      return Promise.resolve();
    },
    clearNotice(key) {
      p.cleared.push(key);
      return Promise.resolve();
    },
    postFeed(moduleId, f) {
      guard(p);
      p.feed.push({ moduleId, text: f.text, key: f.key });
      return Promise.resolve();
    },
    recordStat(moduleId, s, key) {
      guard(p);
      p.stats.push({ moduleId, result: s.result, score: s.score, key });
      return Promise.resolve();
    },
    featureTitle: (id) => (id === 'word-tide-table' ? 'Tide Table' : 'Test Game'),
  };
  return p;
}

export class FakePhone implements DuoIO {
  me: Member;
  partner: Member | null = null;
  platform: Platform;
  ledger: Ledger;
  /** false: the server's changes stay on their way (a slow connection), my own requests still work */
  receiving = true;
  isOnline = true;
  private cache = new Map<string, Doc>();
  private queue: BatchOp[] = [];
  private loaded = new Set<string>();
  private watchers = new Set<{ coll: string; cb: () => void }>();
  private ids = 0;

  constructor(private raft: FakeRaft, id: string, name: string) {
    this.me = { id, name, color: 'teal', otter: { fur: '#8a5a3c', belly: '#f1dcb9' }, joinedAt: 0 };
    this.platform = fakePlatform(raft.paid);
    let keys: string[] = [];
    this.ledger = createLedger({ read: () => keys, write: (k) => { keys = k; } });
    raft.phones.push(this);
  }

  get spaceId(): string {
    return this.raft.spaceId;
  }
  now = (): number => this.raft.clock;
  newId = (): string => `${this.me.id}-${String(++this.ids).padStart(4, '0')}`;

  /** Turn the connection on or off; coming back sends what was queued. */
  online(on: boolean): void {
    this.isOnline = on;
    if (!on) return this.tell();
    const waiting = this.queue;
    this.queue = [];
    for (const op of waiting) this.raft.apply([op], this.me.id);
    this.raft.deliver();
    this.pull();
  }

  pull(): void {
    if (!this.isOnline || !this.receiving) return;
    this.cache = this.raft.visibleTo(this.me.id);
    this.tell();
  }

  private tell(): void {
    for (const w of [...this.watchers]) w.cb();
  }

  /** Apply to this phone's cache only, as an unconfirmed write. */
  private local(ops: readonly BatchOp[]): void {
    const me = this.me.id;
    for (const op of ops) {
      const key = at(op.coll, op.id);
      const cur = this.cache.get(key);
      if (op.op === 'del') this.cache.delete(key);
      else if (op.op !== 'inc') {
        const opts: WriteOpts = op.opts ?? {};
        this.cache.set(key, {
          coll: op.coll, id: op.id, data: op.op === 'set' ? op.data : merged(cur?.data as Json, op.patch), rev: cur?.rev ?? 0,
          private: cur?.private ?? (opts.private === true || opts.sealed !== undefined), locked: false, pending: true,
          createdAt: cur?.createdAt ?? this.now(), createdBy: cur?.createdBy ?? me, updatedAt: this.now(), updatedBy: me,
        });
      }
    }
    this.tell();
  }

  private async write(ops: readonly BatchOp[]): Promise<void> {
    const cas = ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined);
    if (cas && !this.isOnline) throw new OfflineError();
    if (!cas) {
      this.local(ops);
      if (!this.isOnline) {
        this.queue.push(...ops);
        return;
      }
      this.raft.apply(ops, this.me.id);
      this.raft.deliver();
      return;
    }
    const before = new Map(this.cache);
    this.local(ops); // shown at once with rev 0, then confirmed or rolled back
    await Promise.resolve();
    try {
      this.raft.apply(ops, this.me.id);
    } catch (err) {
      this.cache = before;
      this.pull();
      this.tell();
      throw err;
    }
    if (!this.receiving) for (const op of ops) this.refresh(op.coll, op.id);
    this.raft.deliver();
  }

  private refresh(coll: string, id: string): void {
    const doc = this.raft.visibleTo(this.me.id).get(at(coll, id));
    if (doc) this.cache.set(at(coll, id), doc);
  }

  /** The document after a write of mine. */
  private after<T>(coll: string, id: string): Doc<T> {
    return this.cache.get(at(coll, id)) as Doc<T>;
  }

  db: DuoDb = {
    get: <T,>(coll: string, id: string) => this.cache.get(at(coll, id)) as Doc<T> | undefined,
    list: <T,>(coll: string) => [...this.cache.values()].filter((d) => d.coll === coll) as Doc<T>[],
    isLoading: (coll) => !this.loaded.has(coll),
    load: async (coll) => {
      await Promise.resolve();
      this.loaded.add(coll);
      if (this.receiving) this.pull();
    },
    set: async <T,>(coll: string, id: string, data: T, opts?: WriteOpts) => {
      await this.write([{ op: 'set', coll, id, data: data as Json, opts }]);
      return this.after<T>(coll, id);
    },
    merge: async <T,>(coll: string, id: string, patch: unknown, opts?: WriteOpts) => {
      await this.write([{ op: 'merge', coll, id, patch: patch as Json, opts }]);
      return this.after<T>(coll, id);
    },
    del: (coll, id, opts) => this.write([{ op: 'del', coll, id, opts }]),
    reveal: async <T,>(coll: string, id: string) => {
      if (!this.isOnline) throw new OfflineError();
      this.raft.reveal(coll, id, this.me.id);
      this.raft.deliver();
      return Promise.resolve(this.after<T>(coll, id));
    },
    update: async <T,>(coll: string, id: string, fn: (cur: T | undefined) => T | undefined) => {
      const cur = this.after<T>(coll, id) as Doc<T> | undefined;
      const next = fn(cur?.data);
      if (next === undefined) return cur;
      await this.write([{ op: 'set', coll, id, data: next as Json, opts: { ifRev: cur?.rev ?? 0 } }]);
      return this.after<T>(coll, id);
    },
    batch: (ops) => this.write(ops),
    subscribe: (coll, cb) => {
      const w = { coll, cb };
      this.watchers.add(w);
      return () => this.watchers.delete(w);
    },
  };
}

export interface FakePair {
  raft: FakeRaft;
  robin: FakePhone;
  sam: FakePhone;
}

/** Two phones on a fresh Raft: robin and sam, both online. */
export function pair(): FakePair {
  const raft = new FakeRaft();
  const robin = new FakePhone(raft, 'm_robin', 'Robin');
  const sam = new FakePhone(raft, 'm_sam', 'Sam');
  robin.partner = sam.me;
  sam.partner = robin.me;
  return { raft, robin, sam };
}

/** One phone, partner not joined yet. */
export function solo(): { raft: FakeRaft; robin: FakePhone } {
  const raft = new FakeRaft();
  return { raft, robin: new FakePhone(raft, 'm_robin', 'Robin') };
}
