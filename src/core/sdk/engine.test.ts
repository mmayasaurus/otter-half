import { afterEach, describe, expect, it } from 'vitest';
import { SyncEngine, toWireOp } from './engine';
import { createIdGenerator } from './ids';
import { applyData, type BatchResult, type ClientMsg, type DocsPage, type WireDoc, type WireOp } from './protocol';
import { memoryKV, type KV } from './store';
import { ApiError, ConflictError, OfflineError, type BatchOp, type Json, type SyncError, type WriteOpts } from './types';

const tick = (ms = 0) => new Promise((r) => setTimeout(r, ms));
let clock = 1_800_000_000_000;
const newId = createIdGenerator(() => ++clock);

/** The server's side of the protocol, reduced to what the engine can observe. */
class FakeServer {
  seq = 0;
  docs = new Map<string, WireDoc>();
  applied = new Set<string>();
  fetches: Array<{ coll: string; since: number }> = [];
  reset = false;

  write(id: string, ops: WireOp[], by: string): BatchResult {
    if (this.applied.has(id)) return { ok: true, seq: this.seq, docs: ops.flatMap((o) => this.docs.get(`${o.coll}/${o.id}`) ?? []) };
    const staged = new Map<string, WireDoc>();
    let seq = this.seq;
    for (const op of ops) {
      const key = `${op.coll}/${op.id}`;
      const cur = staged.get(key) ?? this.docs.get(key);
      const live = cur && !cur.deleted ? cur : undefined;
      if ('ifRev' in op && op.ifRev !== undefined && op.ifRev !== (live?.rev ?? 0)) {
        return { ok: false, error: { code: 'conflict', message: 'conflict' }, docs: cur ? [cur] : [] };
      }
      if (op.op === 'set' && op.data === 'refuse') return { ok: false, error: { code: 'forbidden', message: 'no' } };
      const data = applyData(live?.data, op);
      staged.set(key, {
        coll: op.coll, id: op.id, data: data ?? null, rev: (cur?.rev ?? 0) + 1, seq: ++seq,
        createdAt: live?.createdAt ?? 1, createdBy: live?.createdBy ?? by, updatedAt: 2, updatedBy: by,
        private: false, locked: false, deleted: data === undefined,
      });
    }
    this.seq = seq;
    this.applied.add(id);
    for (const [k, d] of staged) this.docs.set(k, d);
    return { ok: true, seq, docs: [...staged.values()] };
  }

  page(coll: string, since: number): DocsPage {
    this.fetches.push({ coll, since });
    const from = this.reset ? 0 : since;
    const docs = [...this.docs.values()].filter((d) => d.coll === coll && d.seq > from && !(from === 0 && d.deleted));
    return { seq: this.seq, reset: this.reset && since > 0, more: false, docs: structuredClone(docs) };
  }
}

/** One phone: an engine plus a socket that can be cut, and acks that can be held back. */
class Phone {
  open = false;
  offline = false;
  hold = false;
  held: ClientMsg[] = [];
  sent: ClientMsg[] = [];
  errors: SyncError[] = [];
  emits: string[] = [];
  engine: SyncEngine;
  constructor(readonly server: FakeServer, readonly me = 'me', readonly kv: KV = memoryKV()) {
    this.engine = new SyncEngine({
      me, kv, now: () => clock, newId, casTimeout: 60,
      isOpen: () => this.open,
      isOffline: () => this.offline,
      send: (msg) => {
        if (!this.open) return false;
        this.sent.push(msg);
        if (this.hold) this.held.push(msg);
        else queueMicrotask(() => this.answer(msg));
        return true;
      },
      fetchDocs: async (coll, since) => {
        if (!this.open) throw new OfflineError();
        return this.server.page(coll, since);
      },
      emit: (c) => void this.emits.push(c),
      onState: () => {},
      onSyncError: (e) => void this.errors.push(e),
    });
    phones.push(this);
  }
  answer(msg: ClientMsg) {
    if (msg.t === 'batch') this.engine.handleAck(msg.id, this.server.write(msg.id, structuredClone(msg.ops), this.me));
  }
  release() {
    this.hold = false;
    for (const m of this.held.splice(0)) this.answer(m);
  }
  connect() {
    const since = this.engine.connectSince();
    this.open = true;
    this.engine.handleReady(this.server.seq, false, since);
    if (since !== null) {
      const docs = [...this.server.docs.values()].filter((d) => d.seq > since);
      if (docs.length) this.engine.handleChanges(this.server.seq, structuredClone(docs));
    }
  }
  drop() {
    this.open = false;
    this.held = [];
    this.engine.handleClose();
  }
  do(...ops: BatchOp[]) {
    return this.engine.submit(ops.map(toWireOp), ops);
  }
  data(id: string, coll = 'c') {
    return this.engine.get(coll, id)?.data as Json | undefined;
  }
}
const phones: Phone[] = [];
afterEach(() => {
  for (const p of phones.splice(0)) p.engine.dispose();
});

const set = (id: string, data: Json, opts?: WriteOpts): BatchOp => ({ op: 'set', coll: 'c', id, data, opts });
const inc = (id: string, by: number): BatchOp => ({ op: 'inc', coll: 'c', id, field: 'n', by });
const merge = (id: string, patch: Json): BatchOp => ({ op: 'merge', coll: 'c', id, patch });

describe('optimistic writes', () => {
  it('are visible in the same tick, pending until confirmed', async () => {
    const p = new Phone(new FakeServer());
    p.connect();
    await p.engine.load('c');
    p.hold = true;
    const done = p.do(set('a', { n: 1 }));
    expect(p.engine.get('c', 'a')).toMatchObject({ data: { n: 1 }, pending: true, rev: 0, createdBy: 'me' });
    await done;
    expect(p.engine.pendingWrites()).toBe(1);
    p.release();
    expect(p.engine.get('c', 'a')).toMatchObject({ data: { n: 1 }, pending: false, rev: 1 });
    expect(p.engine.pendingWrites()).toBe(0);
  });

  it('rebase over the partner\'s changes', async () => {
    const server = new FakeServer();
    server.write('w1', [{ op: 'set', coll: 'c', id: 'a', data: { n: 10, x: 1 } }], 'partner');
    const p = new Phone(server);
    p.connect();
    await p.engine.load('c');
    p.hold = true;
    await p.do(inc('a', 1));
    await p.do(merge('a', { mine: true }));
    const r = server.write('w2', [{ op: 'inc', coll: 'c', id: 'a', field: 'n', by: 100 }, { op: 'merge', coll: 'c', id: 'a', patch: { x: 2 } }], 'partner');
    if (r.ok) p.engine.handleChanges(r.seq, r.docs);
    expect(p.data('a')).toEqual({ n: 111, x: 2, mine: true });
    p.release();
    expect(p.data('a')).toEqual({ n: 111, x: 2, mine: true });
    expect(server.docs.get('c/a')!.data).toEqual({ n: 111, x: 2, mine: true });
  });

  it('roll back and report when the server refuses', async () => {
    const p = new Phone(new FakeServer());
    p.connect();
    await p.engine.load('c');
    await p.do(set('a', 1));
    await tick();
    await p.do(set('a', 'refuse'));
    await tick();
    expect(p.data('a')).toBe(1);
    expect(p.errors).toMatchObject([{ code: 'forbidden', ops: [{ op: 'set', id: 'a', data: 'refuse' }] }]);
    expect(await p.kv.range('o|')).toEqual([]);
  });

  it('reject invalid input at once, changing nothing', async () => {
    const p = new Phone(new FakeServer());
    await expect(p.do(set('bad id', 1))).rejects.toBeInstanceOf(ApiError);
    await expect(p.do(set('big', 'x'.repeat(70_000)))).rejects.toMatchObject({ code: 'too_large' });
    await p.do(set('s', { n: 'text' }));
    await expect(p.do(inc('s', 1))).rejects.toMatchObject({ code: 'invalid' });
    expect(p.engine.list('c').map((d) => d.id)).toEqual(['s']);
  });
});

describe('outbox', () => {
  it('delivers in order after coming online, and survives a restart', async () => {
    const server = new FakeServer();
    const kv = memoryKV();
    const first = new Phone(server, 'me', kv);
    await first.do(set('a', { n: 1 }));
    await first.do(inc('a', 1));
    await first.do(inc('a', 1));
    first.engine.dispose();

    const second = new Phone(server, 'me', kv);
    await second.engine.load('c');
    expect(second.data('a')).toEqual({ n: 3 });
    expect(second.engine.pendingWrites()).toBe(3);
    second.connect();
    await second.engine.flush();
    expect(server.docs.get('c/a')).toMatchObject({ data: { n: 3 }, rev: 3 });
    expect(await kv.range('o|')).toEqual([]);
  });

  it('does not apply a write twice when its answer was lost', async () => {
    const server = new FakeServer();
    const p = new Phone(server);
    p.connect();
    await p.engine.load('c');
    p.hold = true;
    await p.do(inc('a', 5));
    const [msg] = p.held;
    if (msg?.t === 'batch') server.write(msg.id, msg.ops, 'me'); // applied, but the socket dies before the ack
    p.drop();
    p.hold = false;
    p.connect();
    await p.engine.flush();
    expect(server.docs.get('c/a')!.data).toEqual({ n: 5 });
    expect(p.data('a')).toEqual({ n: 5 });
  });
});

describe('compare-and-set', () => {
  it('rolls back with ConflictError and leaves the current version in the cache', async () => {
    const server = new FakeServer();
    const p = new Phone(server);
    p.connect();
    await p.engine.load('c');
    await p.do(set('a', 1));
    await tick();
    server.write('w', [{ op: 'set', coll: 'c', id: 'a', data: 2 }], 'partner'); // not broadcast yet
    await expect(p.do(set('a', 3, { ifRev: 1 }))).rejects.toBeInstanceOf(ConflictError);
    expect(p.engine.get('c', 'a')).toMatchObject({ data: 2, rev: 2, pending: false });
    await p.do(set('a', 3, { ifRev: 2 }));
    expect(p.engine.get('c', 'a')).toMatchObject({ data: 3, rev: 3 });
  });

  it('rejects with OfflineError: at once without a network, after the deadline otherwise', async () => {
    const p = new Phone(new FakeServer());
    p.offline = true;
    await expect(p.do(set('a', 1, { ifRev: 0 }))).rejects.toBeInstanceOf(OfflineError);
    p.offline = false;
    const waiting = p.do(set('a', 1, { ifRev: 0 }));
    expect(p.data('a')).toBe(1);
    await expect(waiting).rejects.toBeInstanceOf(OfflineError);
    expect(p.data('a')).toBeUndefined();
    expect(await p.kv.range('o|')).toEqual([]);
  });

  it('settled() waits for unconfirmed compare-and-set writes too', async () => {
    const p = new Phone(new FakeServer());
    p.connect();
    await p.engine.load('c');
    p.hold = true;
    const write = p.do(set('a', 1, { ifRev: 0 }));
    let settled = false;
    const wait = p.engine.settled('c', 'a').then(() => (settled = true));
    await tick(5);
    expect(settled).toBe(false);
    p.release();
    await Promise.all([write, wait]);
    expect(p.engine.busy('c', 'a')).toBe(false);
  });
});

describe('loading and resuming', () => {
  it('reads the cache first, then only the delta', async () => {
    const server = new FakeServer();
    server.write('w1', [{ op: 'set', coll: 'c', id: 'a', data: 1 }, { op: 'set', coll: 'c', id: 'b', data: 1 }], 'partner');
    const kv = memoryKV();
    const first = new Phone(server, 'me', kv);
    first.connect();
    await first.engine.load('c');
    first.engine.dispose();
    await tick();

    server.write('w2', [{ op: 'del', coll: 'c', id: 'a' }, { op: 'set', coll: 'c', id: 'd', data: 4 }], 'partner');
    server.fetches = [];
    const second = new Phone(server, 'me', kv);
    await second.engine.load('c'); // offline: the cache is what there is
    expect(second.engine.list('c').map((d) => d.id)).toEqual(['a', 'b']);
    second.connect();
    await tick(5);
    expect(second.engine.list('c').map((d) => d.id)).toEqual(['b', 'd']);
    expect(server.fetches.every((f) => f.since === 2)).toBe(true);
  });

  it('drops what no longer exists when the server asks for a reset', async () => {
    const server = new FakeServer();
    server.write('w1', [{ op: 'set', coll: 'c', id: 'a', data: 1 }, { op: 'set', coll: 'c', id: 'b', data: 1 }], 'partner');
    const kv = memoryKV();
    const first = new Phone(server, 'me', kv);
    first.connect();
    await first.engine.load('c');
    first.engine.dispose();
    await tick();
    server.docs.delete('c/a'); // deleted, and its tombstone pruned
    server.reset = true;
    const second = new Phone(server, 'me', kv);
    second.connect();
    await second.engine.load('c');
    expect(second.engine.list('c').map((d) => d.id)).toEqual(['b']);
  });

  it('refreshNow() fetches what the socket has not delivered, and says when it cannot', async () => {
    const server = new FakeServer();
    const p = new Phone(server);
    expect(await p.engine.refreshNow('c')).toBe(false);
    p.connect();
    expect(await p.engine.refreshNow('c')).toBe(true);
    server.write('w', [{ op: 'set', coll: 'c', id: 'a', data: 1 }], 'partner'); // no broadcast
    expect(p.data('a')).toBeUndefined();
    expect(await p.engine.refreshNow('c')).toBe(true);
    expect(p.data('a')).toBe(1);
    p.drop();
    expect(await p.engine.refreshNow('c')).toBe(false);
  });

  it('ignores versions older than the one it has', async () => {
    const server = new FakeServer();
    const p = new Phone(server);
    p.connect();
    await p.engine.load('c');
    await p.do(set('a', 1));
    await tick();
    const old = structuredClone(server.docs.get('c/a')!);
    await p.do(set('a', 2));
    await tick();
    p.engine.handleChanges(server.seq, [old]);
    expect(p.data('a')).toBe(2);
  });

  it('keeps the list identity until something changes', async () => {
    const p = new Phone(new FakeServer());
    p.connect();
    await p.engine.load('c');
    await p.do(set('b', 1), set('a', 1));
    await tick();
    const list = p.engine.list('c');
    expect(list.map((d) => d.id)).toEqual(['a', 'b']);
    p.engine.handleChanges(p.server.seq, []);
    expect(p.engine.list('c')).toBe(list);
    await p.do(merge('a', { x: 1 }));
    expect(p.engine.list('c')).not.toBe(list);
  });
});
