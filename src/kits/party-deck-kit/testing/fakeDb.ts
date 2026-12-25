// An in-memory Raft for the kit's own tests and demo: one server, any number of phones, each with its own cache
// and offline queue. It models what the stores rely on: optimistic writes, atomic batches in order, JSON merge
// patches, increments, documents only their author can see, and lists that keep their identity until they change.
// Not part of the kit's public API.
import type { BatchOp } from '@/core/sdk';
import type { Db, DbDoc } from '../store/db';

type Data = { [key: string]: unknown };
interface Row { data: Data; author: string; private: boolean }
type Table = Map<string, Row>;

const isObject = (v: unknown): v is Data => typeof v === 'object' && v !== null && !Array.isArray(v);

/** JSON merge patch: null removes, objects merge, everything else replaces. */
export function mergePatch(target: unknown, patch: Data): Data {
  const out: Data = isObject(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else if (v !== undefined) out[k] = isObject(v) ? mergePatch(out[k], v) : structuredClone(v);
  }
  return out;
}

const NAME = /^[A-Za-z0-9._-]{1,80}$/;
const rowKey = (coll: string, id: string) => `${coll}/${id}`;

function apply(rows: Table, op: BatchOp, author: string): void {
  const key = rowKey(op.coll, op.id);
  const row = rows.get(key);
  if (op.op === 'del') { rows.delete(key); return; }
  if (row?.private && row.author !== author) return;
  const priv = row ? row.private : op.op !== 'inc' && op.opts?.private === true;
  const base = { author: row?.author ?? author, private: priv };
  if (op.op === 'set') rows.set(key, { ...base, data: structuredClone(op.data) as Data });
  else if (op.op === 'merge') rows.set(key, { ...base, data: mergePatch(row?.data, op.patch as Data) });
  else {
    const cur = row?.data[op.field];
    rows.set(key, { ...base, data: { ...row?.data, [op.field]: (typeof cur === 'number' ? cur : 0) + op.by } });
  }
}

export interface FakePhone extends Db {
  readonly me: string;
  online: boolean;
  /** Every operation this phone submitted, in order. */
  readonly log: BatchOp[];
  setOnline(on: boolean): void;
}

export class FakeRaft {
  private server: Table = new Map();
  private phones: Phone[] = [];

  phone(me: string): FakePhone {
    const p = new Phone(this, me);
    this.phones.push(p);
    p.pull(this.server);
    return p;
  }

  /** Everything the server holds, as seen by nobody in particular. For assertions. */
  dump(coll?: string): { key: string; row: Row }[] {
    return [...this.server].filter(([k]) => !coll || k.startsWith(`${coll}/`)).map(([key, row]) => ({ key, row }));
  }

  accept(batch: BatchOp[], from: string): void {
    for (const op of batch) apply(this.server, op, from);
    for (const p of this.phones) if (p.online) p.pull(this.server);
  }

  sync(p: Phone): void { p.pull(this.server); }
}

class Phone implements FakePhone {
  online = true;
  readonly log: BatchOp[] = [];
  private confirmed: Table = new Map();
  private view: Table = new Map();
  private queue: BatchOp[][] = [];
  private lists = new Map<string, DbDoc<unknown>[]>();
  private subs = new Map<string, Set<() => void>>();

  constructor(private raft: FakeRaft, readonly me: string) {}

  get<T>(coll: string, id: string): DbDoc<T> | undefined { return this.list<T>(coll).find((d) => d.id === id); }

  list<T>(coll: string): DbDoc<T>[] {
    let l = this.lists.get(coll);
    if (!l) {
      const waiting = new Set(this.queue.flat().map((op) => rowKey(op.coll, op.id)));
      l = [...this.view].filter(([k]) => k.startsWith(`${coll}/`))
        .map(([k, row]) => ({ id: k.slice(coll.length + 1), data: row.data, pending: waiting.has(k) }));
      this.lists.set(coll, l);
    }
    return l as DbDoc<T>[];
  }

  isLoading(): boolean { return false; }
  async load(): Promise<void> {}

  subscribe(coll: string, cb: () => void): () => void {
    const set = this.subs.get(coll) ?? new Set();
    this.subs.set(coll, set);
    set.add(cb);
    return () => { set.delete(cb); };
  }

  async batch(ops: BatchOp[]): Promise<void> {
    if (ops.length === 0) return;
    if (ops.length > 100) throw new RangeError('a batch holds at most 100 operations');
    for (const op of ops) if (!NAME.test(op.coll) || !NAME.test(op.id)) throw new RangeError(`bad name ${op.coll}/${op.id}`);
    const copy = structuredClone(ops);
    this.log.push(...copy);
    if (this.online) this.raft.accept(copy, this.me);
    else {
      this.queue.push(copy);
      this.rebuild(new Set(copy.map((op) => op.coll)));
    }
  }

  setOnline(on: boolean): void {
    this.online = on;
    if (!on) return;
    const queued = this.queue;
    this.queue = [];
    if (queued.length === 0) this.raft.sync(this);
    for (const batch of queued) this.raft.accept(batch, this.me);
  }

  pull(server: Table): void {
    const next: Table = new Map([...server].filter(([, row]) => !row.private || row.author === this.me));
    const changed = new Set<string>();
    for (const [k, row] of next) if (this.confirmed.get(k)?.data !== row.data) changed.add(k.slice(0, k.indexOf('/')));
    for (const k of this.confirmed.keys()) if (!next.has(k)) changed.add(k.slice(0, k.indexOf('/')));
    this.confirmed = next;
    this.rebuild(changed);
  }

  private rebuild(changed: Set<string>): void {
    this.view = new Map(this.confirmed);
    for (const op of this.queue.flat()) {
      apply(this.view, op, this.me);
      changed.add(op.coll);
    }
    for (const coll of changed) this.lists.delete(coll);
    for (const coll of changed) for (const cb of [...(this.subs.get(coll) ?? [])]) cb();
  }
}
