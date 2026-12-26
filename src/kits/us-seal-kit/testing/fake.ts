// A tiny in-memory model of the platform's document semantics, for replaying races in unit tests:
// ordered application on one server, per-doc rev, ifRev conflicts, private docs, optimistic local writes.
import type { BatchOp, Json } from '@/core/sdk';
import { gateId, partId, slipId } from '../ids';
import { type PairCtx, type PairIO, type PairSnapshot } from '../pair-logic';
import type { PairGateDoc, PairOptions, PairPartDoc, PairSlipDoc } from '../types';

export class ConflictError extends Error { constructor() { super('conflict'); this.name = 'ConflictError'; } }
export class OfflineError extends Error { constructor() { super('offline'); this.name = 'OfflineError'; } }

interface Row { data: Json; rev: number; private: boolean; by: string }
export interface CachedDoc { data: { [field: string]: Json }; rev: number; pending: boolean; private: boolean }

export function mergePatch(target: Json | undefined, patch: Json): Json {
  if (patch === null || typeof patch !== 'object' || Array.isArray(patch)) return patch;
  const out: Record<string, Json> = target && typeof target === 'object' && !Array.isArray(target) ? { ...target } : {};
  for (const [k, v] of Object.entries(patch)) {
    if (v === null) delete out[k];
    else out[k] = mergePatch(out[k], v);
  }
  return out;
}
const key = (coll: string, id: string): string => `${coll}/${id}`;
const clone = <V>(v: V): V => (v === undefined ? v : (JSON.parse(JSON.stringify(v)) as V));

export class FakeServer {
  rows = new Map<string, Row>();
  /** revs survive deletion, like tombstones */
  revs = new Map<string, number>();
  now = 1_000_000;

  apply(ops: BatchOp[], by: string): void {
    for (const op of ops) {
      const ifRev = 'opts' in op ? op.opts?.ifRev : undefined;
      if (ifRev === undefined) continue;
      const row = this.rows.get(key(op.coll, op.id));
      if ((row ? row.rev : 0) !== ifRev) throw new ConflictError();
    }
    for (const op of ops) {
      const k = key(op.coll, op.id);
      const row = this.rows.get(k);
      const rev = (this.revs.get(k) ?? 0) + 1;
      this.revs.set(k, rev);
      if (op.op === 'del') { this.rows.delete(k); continue; }
      if (op.op === 'inc') continue;
      const data = op.op === 'set' ? clone(op.data) : mergePatch(row?.data, clone(op.patch));
      this.rows.set(k, { data, rev, private: row ? row.private : Boolean(op.opts?.private), by: row?.by ?? by });
    }
  }
  visibleTo(member: string): Map<string, CachedDoc> {
    const out = new Map<string, CachedDoc>();
    for (const [k, row] of this.rows) {
      if (row.private && row.by !== member) continue;
      out.set(k, { data: clone(row.data) as CachedDoc['data'], rev: row.rev, pending: false, private: row.private });
    }
    return out;
  }
}

/** One phone: a cache, an outbox of plain writes, and a connection that can drop. */
export class Phone<T = Json> implements PairIO<T> {
  cache = new Map<string, CachedDoc>();
  outbox: BatchOp[][] = [];
  isOnline = true;
  synced = false;
  conflicts = 0;

  constructor(readonly server: FakeServer, readonly me: string, readonly partner: string, readonly coll: string,
    readonly pairId: string, public defaults?: PairOptions) {}

  /** db.load(): pull the server's view; keeps local pending docs on top. */
  pull(): void {
    const fresh = this.server.visibleTo(this.me);
    const pending = [...this.cache].filter(([, d]) => d.pending);
    this.cache = fresh;
    for (const op of this.outbox.flat()) this.applyLocal(op);
    void pending;
  }
  private applyLocal(op: BatchOp): void {
    const k = key(op.coll, op.id);
    const cur = this.cache.get(k);
    if (op.op === 'del') { this.cache.delete(k); return; }
    if (op.op === 'inc') return;
    const data = op.op === 'set' ? clone(op.data) : mergePatch(cur?.data, clone(op.patch));
    this.cache.set(k, { data: data as CachedDoc['data'], rev: cur?.rev ?? 0, pending: true, private: cur ? cur.private : Boolean(op.opts?.private) });
  }
  /** A plain optimistic write: applied locally, queued, delivered when online. */
  write(ops: BatchOp[]): void {
    if (ops.length === 0) return;
    this.outbox.push(ops);
    for (const op of ops) this.applyLocal(op);
    if (this.isOnline) this.deliver();
  }
  /** Delivers the outbox in order and then refreshes the cache, as the real client's ack + fan-out would. */
  deliver(): void {
    const mineBefore = this.snapshot().mine;
    const wasConfirmed = !!mineBefore && mineBefore.rev > 0 && !mineBefore.pending;
    while (this.outbox.length > 0) this.server.apply(this.outbox.shift()!, this.me);
    this.pull();
    const mineAfter = this.snapshot().mine;
    // The hook's rule: my part flipping to confirmed starts a fresh load before anything may be revealed.
    if (!wasConfirmed && mineAfter && mineAfter.rev > 0 && !mineAfter.pending) {
      this.synced = false;
      this.load().catch(() => {});
    }
  }
  goOffline(): void { this.isOnline = false; this.synced = false; }
  goOnline(): void { this.isOnline = true; this.deliver(); this.pull(); this.synced = true; }

  // PairIO
  snapshot(): PairSnapshot<T> {
    const get = <D>(id: string): { data: D; rev: number; pending: boolean } | undefined => {
      const d = this.cache.get(key(this.coll, id));
      return d ? { data: d.data as D, rev: d.rev, pending: d.pending } : undefined;
    };
    const snap: PairSnapshot<T> = {};
    const mine = get<PairPartDoc<T>>(partId(this.pairId, this.me));
    const theirs = get<PairPartDoc<T>>(partId(this.pairId, this.partner));
    const gate = get<PairGateDoc>(gateId(this.pairId));
    const slip = get<PairSlipDoc<T>>(slipId(this.pairId, this.me));
    if (mine) snap.mine = mine;
    if (theirs) snap.theirs = theirs;
    if (gate) snap.gate = gate;
    if (slip) snap.slip = slip;
    return snap;
  }
  ctx(): PairCtx {
    const ctx: PairCtx = { me: this.me, now: this.server.now, synced: this.synced };
    if (this.defaults) ctx.defaults = this.defaults;
    return ctx;
  }
  online(): boolean { return this.isOnline; }
  async flush(): Promise<void> {
    if (!this.isOnline) throw new OfflineError();
    this.deliver();
  }
  async load(): Promise<void> {
    if (!this.isOnline) throw new OfflineError();
    this.pull();
    this.synced = true;
  }
  async send(ops: BatchOp[]): Promise<void> {
    if (!this.isOnline) throw new OfflineError();
    try { this.server.apply(ops, this.me); } catch (e) { this.conflicts++; throw e; }
    this.pull();
  }
}
