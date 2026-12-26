// A couple of phones on one pretend server: optimistic caches, a queue while offline, private documents, JSON merge
// patch, atomic increments, grants that pay once per key.
import { NO_AMBIENT, type Ambient, type KitDb, type KitDoc, type Notice, type Pay, type Ports, type Post, type Who } from '../kitdb';
import { createLogbook, type Logbook } from '../logbook';
import { createRegistry } from '../registry';
import type { KeepsakesManifest } from '../types';

type Data = Record<string, unknown>;
interface Row { id: string; data: Data; owner: string | null; createdBy: string }
type Table = Map<string, Row>;
type Op = { by: string; coll: string; id: string; private?: boolean } & ({ patch: Data } | { field: string; by1: number });

export const DAY = 86_400_000;
export const T0 = Date.UTC(2027, 0, 4, 12);

const isObj = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);
function mergePatch(target: unknown, patch: unknown): unknown {
  if (!isObj(patch)) return patch;
  const out: Data = isObj(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === undefined) continue;
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}
function incAt(target: unknown, path: string[], by: number): Data {
  const out: Data = isObj(target) ? { ...target } : {};
  const [head, ...rest] = path as [string, ...string[]];
  out[head] = rest.length === 0 ? ((out[head] as number | undefined) ?? 0) + by : incAt(out[head], rest, by);
  return out;
}
function apply(tables: Map<string, Table>, op: Op): void {
  const table = tables.get(op.coll) ?? new Map<string, Row>();
  tables.set(op.coll, table);
  const cur = table.get(op.id);
  if (cur?.owner && cur.owner !== op.by) throw new Error('forbidden');
  const data = 'patch' in op ? mergePatch(cur?.data, op.patch) : incAt(cur?.data, op.field.split('.'), op.by1);
  table.set(op.id, {
    id: op.id, data: JSON.parse(JSON.stringify(data)) as Data, createdBy: cur?.createdBy ?? op.by,
    owner: cur ? cur.owner : op.private ? op.by : null,
  });
}

export class FakeRaft {
  clock = T0;
  createdAt = T0 - 5 * DAY;
  tables = new Map<string, Table>();
  phones: Phone[] = [];
  grants = new Map<string, Pay & { by: string }>();
  feed = new Map<string, Post & { by: string }>();
  members: string[];
  constructor(members: string[] = ['ann', 'bob']) {
    this.members = members;
  }
  /** Shells one member's phones were paid. */
  shells(by: string): number {
    return [...this.grants.values()].filter((g) => g.by === by).reduce((n, g) => n + (g.shells ?? 0), 0);
  }
  pearls(): number {
    return [...this.grants.values()].reduce((n, g) => n + (g.pearls ?? 0), 0);
  }
  phone(me: string, manifests: KeepsakesManifest[], ambient: Partial<Ambient> = {}): Phone {
    const phone = new Phone(this, me, manifests, ambient);
    this.phones.push(phone);
    return phone;
  }
  join(id: string): void {
    this.members.push(id);
    for (const phone of this.phones) phone.identityChanged();
  }
}

export class Phone {
  online = true;
  queue: Op[] = [];
  /** What this phone sees: the server's rows (as of the last contact) plus its own queue. */
  base = new Map<string, Table>();
  view = new Map<string, Table>();
  listeners = new Map<string, Set<() => void>>();
  whoListeners = new Set<() => void>();
  notices: Notice[] = [];
  resolved: string[] = [];
  reports: string[] = [];
  purse = 1000;
  /** What each purchase took, and 0 once it was given back. */
  receipts = new Map<string, number>();
  writes = 0;
  book: Logbook;
  private ids = 0;

  constructor(readonly raft: FakeRaft, readonly me: string, manifests: KeepsakesManifest[], ambient: Partial<Ambient>) {
    const registry = createRegistry({ strict: true });
    for (const m of manifests) registry.addManifest(m, 'test');
    this.pull();
    this.book = createLogbook({ db: this.db(), ports: this.ports(), registry });
    this.ambient(ambient);
  }
  ambient(patch: Partial<Ambient>): void {
    const base = this.book.core.ambient() === NO_AMBIENT ? { ...NO_AMBIENT, ready: true, open: { sets: true, keystones: true, firstSeason: false } } : this.book.core.ambient();
    this.book.core.setAmbient({ ...base, ...patch });
  }
  identityChanged(): void {
    for (const cb of this.whoListeners) cb();
  }
  private pull(): void {
    const seen = new Map<string, Table>();
    for (const [coll, table] of this.raft.tables) {
      seen.set(coll, new Map([...table].filter(([, row]) => !row.owner || row.owner === this.me)));
    }
    this.base = seen;
    this.rebuild();
  }
  private rebuild(): void {
    this.view = new Map([...this.base].map(([coll, table]) => [coll, new Map(table)]));
    for (const op of this.queue) apply(this.view, op);
  }
  private notify(): void {
    for (const set of this.listeners.values()) for (const cb of [...set]) cb();
  }
  private write(ops: Op[]): Promise<void> {
    this.writes += ops.length;
    if (this.online) {
      for (const op of ops) apply(this.raft.tables, op);
      this.sync();
    } else {
      this.queue.push(...ops);
      this.rebuild();
      this.notify();
    }
    return Promise.resolve();
  }
  private sync(): void {
    for (const phone of this.raft.phones.concat(this.raft.phones.includes(this) ? [] : [this])) {
      if (!phone.online) continue;
      phone.pull();
      phone.notify();
    }
  }
  goOffline(): void {
    this.online = false;
  }
  goOnline(): void {
    this.online = true;
    for (const op of this.queue.splice(0)) apply(this.raft.tables, op);
    this.sync();
  }
  private db(): KitDb {
    const doc = (row: Row): KitDoc => ({ id: row.id, data: row.data, createdBy: row.createdBy });
    return {
      get: (coll, id) => {
        const row = this.view.get(coll)?.get(id);
        return row && doc(row);
      },
      list: (coll) => [...(this.view.get(coll)?.values() ?? [])].sort((a, b) => (a.id < b.id ? -1 : 1)).map(doc),
      load: () => Promise.resolve(),
      merge: (coll, id, patch, opts) => this.write([{ by: this.me, coll, id, patch, private: opts?.private }]),
      mergeAll: (ops) => this.write(ops.map((op) => ({ by: this.me, ...op }))),
      inc: (coll, id, field, by) => this.write([{ by: this.me, coll, id, field, by1: by }]),
      subscribe: (coll, cb) => {
        const set = this.listeners.get(coll) ?? new Set();
        this.listeners.set(coll, set);
        set.add(cb);
        return () => set.delete(cb);
      },
    };
  }
  private ports(): Ports {
    const { raft } = this;
    return {
      who: (): Who => ({
        me: this.me, members: raft.members, names: { ann: 'Ann', bob: 'Bob' }, spaceId: 'raft1', raftName: 'The Good Ship Snack',
        createdAt: raft.createdAt,
      }),
      onWho: (cb) => {
        this.whoListeners.add(cb);
        return () => this.whoListeners.delete(cb);
      },
      now: () => raft.clock,
      // Days turn at 04:00, as in the app.
      dayOf: (ms) => new Date(ms - 4 * 3_600_000).toISOString().slice(0, 10),
      newId: () => `${this.me}${++this.ids}`,
      pay: (p) => {
        const duplicate = raft.grants.has(p.key);
        if (!duplicate) raft.grants.set(p.key, { ...p, by: this.me });
        return Promise.resolve({ shells: duplicate ? 0 : (p.shells ?? 0), duplicate });
      },
      spend: (shells, _reason, key) => {
        if (!this.online) return Promise.resolve('offline');
        if (this.receipts.has(key)) return Promise.resolve('ok');
        if (shells > this.purse) return Promise.resolve('insufficient');
        this.purse -= shells;
        this.receipts.set(key, shells);
        return Promise.resolve('ok');
      },
      refund: (key) => {
        if (!this.online) return Promise.reject(new Error('offline'));
        const back = this.receipts.get(key) ?? 0;
        this.receipts.set(key, 0);
        this.purse += back;
        return Promise.resolve(back > 0);
      },
      post: (p) => {
        if (!raft.feed.has(p.key)) raft.feed.set(p.key, { ...p, by: this.me });
        return Promise.resolve();
      },
      notice: (n) => Promise.resolve(this.notices.push(n)),
      resolveNotice: (tag) => Promise.resolve(this.resolved.push(tag)),
      report: (what, error) => void this.reports.push(`${what}: ${String(error)}`),
      strict: true,
    };
  }
}
