// Two (or more) simulated phones sharing one simulated server, for the kit's own tests (spec section 11).
//
// Each phone has its own '@/core/sdk' stand-in: a cache, optimistic local writes in one ordered queue, an offline
// switch and a live channel. The server applies a batch all-or-nothing, checks `ifRev`, hides private documents and
// opens a sealed pair in the same step that completes it. Delivery takes LATENCY_MS each way, so races are real:
// drive the clock with vi.useFakeTimers().
import type { BatchOp, Doc, Json, Member } from '@/core/sdk';

export const LATENCY_MS = 20;

export class ConflictError extends Error {}
export class OfflineError extends Error {}
export class ApiError extends Error {
  readonly code: string;
  constructor(code: string, message = code) {
    super(message);
    this.code = code;
  }
}

interface Row {
  data: Json; rev: number; createdAt: number; createdBy: string; updatedAt: number; updatedBy: string;
  private: boolean; seal?: string;
}
type Table = Map<string, Row>;
type Rec = Record<string, Json>;

const NAME = /^[A-Za-z0-9._-]{1,80}$/;
const CONFIRM = new Set(['ifRev']);
const isRec = (v: unknown): v is Rec => typeof v === 'object' && v !== null && !Array.isArray(v);

function mergePatch(target: Json | undefined, patch: Json): Json {
  if (!isRec(patch)) return patch;
  const out: Rec = isRec(target) ? { ...target } : {};
  for (const [key, value] of Object.entries(patch)) {
    if (value === null) delete out[key];
    else out[key] = mergePatch(out[key], value);
  }
  return out;
}

function incPath(target: Json | undefined, path: string[], by: number): Json {
  const out: Rec = isRec(target) ? { ...target } : {};
  const [head, ...rest] = path as [string, ...string[]];
  const cur = out[head];
  if (rest.length) out[head] = incPath(cur, rest, by);
  else {
    if (cur !== undefined && typeof cur !== 'number') throw new ApiError('invalid', `inc on ${head}`);
    out[head] = (cur ?? 0) + by;
  }
  return out;
}

function applyOp(row: Row | undefined, op: BatchOp, by: string, at: number): Row | undefined {
  if (op.op === 'del') return undefined;
  const data = op.op === 'set' ? op.data : op.op === 'merge' ? mergePatch(row?.data, op.patch) : incPath(row?.data, op.field.split('.'), op.by);
  const opts = op.op === 'inc' ? undefined : op.opts;
  return {
    data, rev: row?.rev ?? 0, createdAt: row?.createdAt ?? at, createdBy: row?.createdBy ?? by, updatedAt: at, updatedBy: by,
    private: row ? row.private : !!(opts?.private || opts?.sealed), seal: row ? row.seal : opts?.sealed,
  };
}

function check(ops: readonly BatchOp[]): BatchOp[] {
  if (ops.length > 100) throw new ApiError('too_large');
  for (const op of ops) {
    if (!NAME.test(op.coll)) throw new ApiError('invalid', `bad collection "${op.coll}"`);
    if (!NAME.test(op.id)) throw new ApiError('invalid', `bad document id "${op.id}"`);
    if (op.op === 'set' && op.data === undefined) throw new ApiError('invalid', 'no data');
  }
  return JSON.parse(JSON.stringify(ops)) as BatchOp[];
}

export class FakeServer {
  readonly tables = new Map<string, Table>();
  readonly phones: FakePhone[] = [];
  /** Every batch that was applied, for counting. */
  readonly applied: Array<{ by: string; ops: BatchOp[] }> = [];

  table(coll: string): Table {
    let t = this.tables.get(coll);
    if (!t) this.tables.set(coll, (t = new Map()));
    return t;
  }

  /** The stored data, whoever may see it. */
  data<T = Rec>(coll: string, id: string): T | undefined {
    return this.tables.get(coll)?.get(id)?.data as T | undefined;
  }

  ids(coll: string): string[] {
    return [...(this.tables.get(coll)?.keys() ?? [])].sort();
  }

  commit(ops: BatchOp[], by: string): void {
    const at = Date.now();
    for (const op of ops) {
      const row = this.table(op.coll).get(op.id);
      if (row?.private && row.createdBy !== by) throw new ApiError('forbidden');
      const want = op.op === 'inc' ? undefined : op.opts?.ifRev;
      if (want !== undefined && want !== (row?.rev ?? 0)) throw new ConflictError();
    }
    const staged = new Map<string, { coll: string; id: string; row: Row | undefined }>();
    for (const op of ops) {
      const key = `${op.coll}/${op.id}`;
      const before = staged.has(key) ? staged.get(key)!.row : this.table(op.coll).get(op.id);
      staged.set(key, { coll: op.coll, id: op.id, row: applyOp(before, op, by, at) });
    }
    const touched = new Set<string>();
    for (const { coll, id, row } of staged.values()) {
      touched.add(coll);
      if (row) this.table(coll).set(id, { ...row, rev: (this.table(coll).get(id)?.rev ?? 0) + 1 });
      else this.table(coll).delete(id);
    }
    for (const { coll, row } of staged.values()) if (row?.seal) this.reveal(coll, row.seal);
    this.applied.push({ by, ops });
    for (const phone of this.phones) if (phone.online) for (const coll of touched) phone.pull(coll);
  }

  private reveal(coll: string, seal: string): void {
    const rows = [...this.table(coll)].filter(([, row]) => row.seal === seal);
    if (new Set(rows.map(([, row]) => row.createdBy)).size < 2) return;
    for (const [id, row] of rows) if (row.private) this.table(coll).set(id, { ...row, private: false, rev: row.rev + 1 });
  }
}

interface Pending { ops: BatchOp[]; confirm: boolean; done(): void; fail(error: Error): void; }

const wait = (ms: number): Promise<void> => new Promise((resolve) => setTimeout(resolve, ms));

export class FakePhone {
  online = true;
  /** Live channel drops only (a socket hiccup), documents still flow. */
  muted = false;
  readonly errors: Error[] = [];
  private readonly server: FakeServer;
  private readonly me: Member;
  private partner: Member | null;
  private readonly cache = new Map<string, Table>();
  private readonly views = new Map<string, Doc[]>();
  private readonly listeners = new Map<string, Set<() => void>>();
  private readonly sessionListeners = new Set<() => void>();
  private readonly channels = new Map<string, Set<(msg: unknown, from: string) => void>>();
  private readonly lost = new Set<string>();
  private queue: Pending[] = [];
  private pumping = false;
  private snapshot: { status: 'ready'; me: Member; partner: Member | null; space: { id: string; name: string; createdAt: number; members: Member[] } };

  constructor(server: FakeServer, me: Member, partner: Member | null, spaceId = 'raft-demo') {
    this.server = server;
    this.me = me;
    this.partner = partner;
    this.snapshot = this.makeSession(spaceId);
    server.phones.push(this);
    for (const coll of server.tables.keys()) this.pull(coll);
  }

  private makeSession(spaceId: string): FakePhone['snapshot'] {
    return {
      status: 'ready', me: this.me, partner: this.partner,
      space: { id: spaceId, name: 'Test Raft', createdAt: 0, members: this.partner ? [this.me, this.partner] : [this.me] },
    };
  }

  pairWith(partner: Member): void {
    this.partner = partner;
    this.snapshot = this.makeSession(this.snapshot.space.id);
    this.sessionListeners.forEach((fn) => fn());
  }

  setOnline(online: boolean): void {
    this.online = online;
    if (!online) return;
    for (const coll of this.server.tables.keys()) this.pull(coll);
    void this.pump();
  }

  /** Bring a collection up to date with the server. */
  pull(coll: string): void {
    if (this.lost.has(coll)) return;
    this.cache.set(coll, new Map(this.server.table(coll)));
    this.changed(coll);
  }

  /** This phone has lost a collection and does not get it back: a second device whose first load is still under way. */
  forget(coll: string): void {
    this.lost.add(coll);
    this.cache.set(coll, new Map());
    this.changed(coll);
  }

  private changed(coll: string): void {
    this.views.delete(coll);
    this.listeners.get(coll)?.forEach((fn) => fn());
  }

  private list(coll: string): Doc[] {
    const known = this.views.get(coll);
    if (known) return known;
    const rows = new Map(this.cache.get(coll) ?? []);
    const pending = new Set<string>();
    for (const item of this.queue) {
      for (const op of item.ops) {
        if (op.coll !== coll) continue;
        const next = applyOp(rows.get(op.id), op, this.me.id, Date.now());
        if (next) rows.set(op.id, next);
        else rows.delete(op.id);
        pending.add(op.id);
      }
    }
    const docs: Doc[] = [];
    for (const [id, row] of [...rows].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const hidden = row.private && row.createdBy !== this.me.id;
      if (hidden && !row.seal) continue;
      const { seal: _seal, ...rest } = row;
      docs.push({ coll, id, ...rest, data: hidden ? null : row.data, locked: hidden, pending: pending.has(id) });
    }
    this.views.set(coll, docs);
    return docs;
  }

  private submit(raw: readonly BatchOp[]): Promise<void> {
    let ops: BatchOp[];
    try {
      ops = check(raw);
    } catch (error) {
      return Promise.reject(error as Error);
    }
    const confirm = ops.some((op) => op.op !== 'inc' && op.opts && Object.keys(op.opts).some((k) => CONFIRM.has(k)));
    if (confirm && !this.online) return wait(LATENCY_MS).then(() => { throw new OfflineError(); });
    const result = new Promise<void>((done, fail) => {
      this.queue.push({ ops, confirm, done, fail });
    });
    new Set(ops.map((op) => op.coll)).forEach((coll) => this.changed(coll));
    void this.pump();
    // Plain writes are done as soon as this phone shows them; compare-and-set waits for the server.
    if (confirm) return result;
    result.catch((error: Error) => this.errors.push(error));
    return Promise.resolve();
  }

  private async pump(): Promise<void> {
    if (this.pumping) return;
    this.pumping = true;
    while (this.online && this.queue.length) {
      const item = this.queue[0]!;
      await wait(LATENCY_MS);
      if (!this.online) {
        if (item.confirm) {
          this.drop(item);
          item.fail(new OfflineError());
        }
        break;
      }
      let failure: Error | undefined;
      try {
        this.server.commit(item.ops, this.me.id);
      } catch (error) {
        failure = error as Error;
      }
      this.drop(item);
      if (failure) item.fail(failure);
      else item.done();
    }
    this.pumping = false;
    if (this.online && this.queue.length) void this.pump();
  }

  private drop(item: Pending): void {
    this.queue = this.queue.filter((other) => other !== item);
    new Set(item.ops.map((op) => op.coll)).forEach((coll) => this.changed(coll));
  }

  private get = (coll: string, id: string): Doc | undefined => this.list(coll).find((doc) => doc.id === id);

  private channel(name: string) {
    let set = this.channels.get(name);
    if (!set) this.channels.set(name, (set = new Set()));
    const mine = set;
    return {
      send: (msg: unknown): void => {
        if (!this.online || this.muted) return;
        const wire = JSON.stringify(msg);
        for (const other of this.server.phones) {
          if (other === this) continue;
          setTimeout(() => {
            if (other.online && !other.muted) other.channels.get(name)?.forEach((cb) => cb(JSON.parse(wire), this.me.id));
          }, LATENCY_MS);
        }
      },
      on: (cb: (msg: unknown, from: string) => void) => {
        mine.add(cb);
        return () => void mine.delete(cb);
      },
    };
  }

  /** What `vi.doMock('@/core/sdk', …)` returns for this phone. */
  sdk() {
    const { get } = this;
    const after = async (run: Promise<void>, coll: string, id: string): Promise<Doc | undefined> => {
      await run;
      return get(coll, id);
    };
    const db = {
      get,
      list: (coll: string) => this.list(coll),
      load: () => wait(this.online ? LATENCY_MS : 0),
      isLoading: () => false,
      subscribe: (coll: string, cb: () => void) => {
        let set = this.listeners.get(coll);
        if (!set) this.listeners.set(coll, (set = new Set()));
        const mine = set;
        mine.add(cb);
        return () => void mine.delete(cb);
      },
      set: (coll: string, id: string, data: Json, opts?: object) => after(this.submit([{ op: 'set', coll, id, data, opts }]), coll, id),
      merge: (coll: string, id: string, patch: Json, opts?: object) => after(this.submit([{ op: 'merge', coll, id, patch, opts }]), coll, id),
      inc: (coll: string, id: string, field: string, by: number) => after(this.submit([{ op: 'inc', coll, id, field, by }]), coll, id),
      del: (coll: string, id: string, opts?: object) => this.submit([{ op: 'del', coll, id, opts }]),
      batch: (ops: BatchOp[]) => this.submit(ops),
      update: async (coll: string, id: string, fn: (cur: Json | undefined) => Json): Promise<Doc | undefined> => {
        for (let attempt = 0; ; attempt++) {
          while (get(coll, id)?.pending && this.online) await wait(LATENCY_MS);
          const doc = get(coll, id);
          try {
            await this.submit([{ op: 'set', coll, id, data: fn(doc?.data as Json | undefined), opts: { ifRev: doc?.rev ?? 0 } }]);
            return get(coll, id);
          } catch (error) {
            if (!(error instanceof ConflictError) || attempt >= 5) throw error;
          }
        }
      },
    };
    let ids = 0;
    const subscribeSession = (cb: () => void) => {
      this.sessionListeners.add(cb);
      return () => void this.sessionListeners.delete(cb);
    };
    const unused = (name: string) => () => {
      throw new Error(`${name} is not part of the fake: these tests run without React`);
    };
    return {
      db, ConflictError, OfflineError, ApiError,
      now: () => Date.now(),
      newId: () => `${this.me.id.slice(-1).toLowerCase()}${String(ids++).padStart(17, '0')}`,
      session: { get: () => this.snapshot, subscribe: subscribeSession },
      channel: (name: string) => this.channel(name),
      setPresence: () => {},
      useCollection: unused('useCollection'), useDoc: unused('useDoc'), useSession: unused('useSession'), useMe: unused('useMe'),
      usePartner: unused('usePartner'), usePresence: unused('usePresence'), useChannel: unused('useChannel'),
      useConnection: unused('useConnection'), useSpace: unused('useSpace'), useMembers: unused('useMembers'),
    };
  }
}

export const MARA: Member = { id: 'memberA', name: 'Mara', color: '#2a9d8f', otter: { fur: '#8a5a3c', belly: '#e8cfa8' }, joinedAt: 1 };
export const JO: Member = { id: 'memberB', name: 'Jo', color: '#e76f51', otter: { fur: '#6b4a34', belly: '#f0dcc0' }, joinedAt: 2 };
