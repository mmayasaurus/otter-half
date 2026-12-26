// The sync engine: local document cache, optimistic writes rebased over server state, a durable outbox,
// lazy per-collection loading with since-seq delta sync, and compare-and-set writes resolved by the server.
//
// It is transport-agnostic: ./runtime.ts feeds it socket events and gives it `send` / `fetchDocs`, and the
// unit tests drive it with a fake server. Nothing in here touches the DOM.
//
// Model
//   server state   the last version of each document the server told us about (per-document `seq` decides
//                  which of two versions is newer, so HTTP pages and socket frames can arrive in any order)
//   pending        writes not confirmed yet, in the order they were made
//   view           what the app reads: server state with every pending write re-applied on top (the rebase)

import { compareIds } from './ids';
import {
  LIMITS, OpError, applyData, byteLength, equalJson, needsServer, validateOp,
  type BatchResult, type ClientMsg, type DocsPage, type WireDoc, type WireError, type WireOp,
} from './protocol';
import type { KV } from './store';
import {
  ApiError, ConflictError, OfflineError,
  type BatchOp, type Doc, type Json, type SyncError, type WriteOpts,
} from './types';

export interface EngineDeps {
  /** the signed-in member id */
  me: string;
  kv: KV;
  now(): number;
  newId(): string;
  /** is the realtime socket ready? */
  isOpen(): boolean;
  /** sends a frame on the realtime socket; false when it could not be sent */
  send(msg: ClientMsg): boolean;
  /** the device knows it has no network at all (navigator.onLine === false) */
  isOffline(): boolean;
  /** GET /api/docs — one page of a collection's changes after `since`; `cont` marks a follow-up page */
  fetchDocs(coll: string, since: number, cont: boolean): Promise<DocsPage>;
  /** a collection's view changed: wake its subscribers */
  emit(coll: string): void;
  /** pendingWrites / syncing changed */
  onState(): void;
  /** a queued write was refused by the server and has been rolled back */
  onSyncError(error: SyncError): void;
  /** how long a compare-and-set write waits for the server before failing with OfflineError (ms) */
  casTimeout?: number;
}

interface Coll {
  name: string;
  server: Map<string, WireDoc>;
  view: Map<string, Doc>;
  list: Doc[];
  /** `list` has to be compared with `view` again */
  listStale: boolean;
  /** the local cache has been read: the collection can be shown */
  cacheRead: boolean;
  /** server state is complete up to this seq (0 = never synced) */
  seq: number;
  /** kept current by the socket stream right now */
  live: boolean;
  /** needs a server refresh as soon as one is possible */
  stale: boolean;
  loading: Promise<void> | null;
  refreshing: Promise<void> | null;
}

interface Mutation {
  id: string;
  ops: WireOp[];
  at: number;
  /** when it was made by this device's own clock (0 = before this start) */
  made: number;
  /** needs the server's answer (compare-and-set, reveal): not persisted, has a deadline */
  cas: boolean;
  sent: boolean;
  user: BatchOp[] | null;
  done?: { resolve(): void; reject(err: Error): void };
  timer?: ReturnType<typeof setTimeout>;
}

const EMPTY: Doc[] = [];
const WINDOW = 32; // unacknowledged writes in flight at once
const PERSIST_DELAY = 60;
const REFRESH_RETRY = 5_000;

export function toWireOp(op: BatchOp): WireOp {
  switch (op.op) {
    case 'set': {
      const wire: WireOp = { op: 'set', coll: op.coll, id: op.id, data: op.data };
      return withOpts(wire, op.opts);
    }
    case 'merge': {
      const wire: WireOp = { op: 'merge', coll: op.coll, id: op.id, patch: op.patch };
      return withOpts(wire, op.opts);
    }
    case 'inc':
      return { op: 'inc', coll: op.coll, id: op.id, field: op.field, by: op.by };
    case 'del':
      return op.opts?.ifRev !== undefined
        ? { op: 'del', coll: op.coll, id: op.id, ifRev: op.opts.ifRev }
        : { op: 'del', coll: op.coll, id: op.id };
    default:
      throw new ApiError('invalid', `Unknown operation "${String((op as { op?: unknown }).op)}"`);
  }
}

function withOpts<T extends Extract<WireOp, { op: 'set' | 'merge' }>>(wire: T, opts: WriteOpts | undefined): T {
  if (!opts) return wire;
  if (opts.ifRev !== undefined) wire.ifRev = opts.ifRev;
  if (opts.private !== undefined) wire.private = opts.private;
  if (opts.sealed !== undefined) wire.sealed = opts.sealed;
  return wire;
}

function fromWireOps(ops: WireOp[]): BatchOp[] {
  const out: BatchOp[] = [];
  for (const op of ops) {
    if (op.op === 'set') out.push({ op: 'set', coll: op.coll, id: op.id, data: op.data, opts: { ifRev: op.ifRev, private: op.private, sealed: op.sealed } });
    else if (op.op === 'merge') out.push({ op: 'merge', coll: op.coll, id: op.id, patch: op.patch, opts: { ifRev: op.ifRev, private: op.private, sealed: op.sealed } });
    else if (op.op === 'inc') out.push({ op: 'inc', coll: op.coll, id: op.id, field: op.field, by: op.by });
    else if (op.op === 'del') out.push({ op: 'del', coll: op.coll, id: op.id, opts: { ifRev: op.ifRev } });
  }
  return out;
}

function toDoc(w: WireDoc): Doc {
  return {
    coll: w.coll, id: w.id, data: w.data, rev: w.rev,
    createdAt: w.createdAt, createdBy: w.createdBy, updatedAt: w.updatedAt, updatedBy: w.updatedBy,
    private: w.private, locked: w.locked, pending: false,
  };
}

/**
 * Rebase step: one pending operation applied on top of a document as the app currently sees it.
 * Operations the server is going to refuse (the partner's locked doc, an increment on a non-number) leave
 * the document untouched.
 */
export function applyOptimistic(cur: Doc | undefined, op: WireOp, at: number, me: string): Doc | undefined {
  if (cur?.locked) return cur;
  if (op.op === 'del') return undefined;
  if (op.op === 'reveal') return cur ? { ...cur, private: false, pending: true } : undefined;
  let data: Json | undefined;
  try {
    data = applyData(cur?.data as Json | undefined, op);
  } catch (err) {
    if (err instanceof OpError) return cur;
    throw err;
  }
  return {
    coll: op.coll,
    id: op.id,
    data,
    rev: cur?.rev ?? 0,
    createdAt: cur?.createdAt ?? at,
    createdBy: cur?.createdBy ?? me,
    updatedAt: at,
    updatedBy: me,
    private: cur ? cur.private : op.op !== 'inc' && Boolean(op.private || op.sealed),
    locked: false,
    pending: true,
  };
}

/** `next`, sharing with `prev` whatever did not change: `prev` itself when nothing did, else its data if equal. */
function keepIdentity(prev: Doc, next: Doc): Doc {
  if (next.data !== prev.data) {
    if (!equalJson(prev.data as Json, next.data as Json)) return next;
    next = { ...next, data: prev.data };
  }
  const same =
    next.rev === prev.rev && next.updatedAt === prev.updatedAt && next.pending === prev.pending &&
    next.private === prev.private && next.locked === prev.locked && next.updatedBy === prev.updatedBy &&
    next.createdAt === prev.createdAt && next.createdBy === prev.createdBy;
  return same ? prev : next;
}

function toError(error: WireError): Error {
  return error.code === 'conflict' ? new ConflictError(error.message) : new ApiError(error.code, error.message);
}

export class SyncEngine {
  private readonly colls = new Map<string, Coll>();
  private pending: Mutation[] = [];
  private restored = false;
  private readonly restoring: Promise<void>;
  private disposed = false;
  /** seq from which the current socket keeps collections current; null while disconnected */
  private liveFrom: number | null = null;
  private refreshes = 0;
  private flushWaiters: Array<() => void> = [];
  private persistSets = new Map<string, WireDoc>();
  private persistDels = new Set<string>();
  private persistMeta = new Set<Coll>();
  private persistTimer: ReturnType<typeof setTimeout> | null = null;
  private retryTimer: ReturnType<typeof setTimeout> | null = null;
  private readonly casTimeout: number;

  constructor(private readonly deps: EngineDeps) {
    this.casTimeout = deps.casTimeout ?? 10_000;
    this.restoring = this.restore();
  }

  // -------------------------------------------------------------------------------------------------------
  // Reads
  // -------------------------------------------------------------------------------------------------------

  get(coll: string, id: string): Doc | undefined {
    return this.colls.get(coll)?.view.get(id);
  }

  list(coll: string): Doc[] {
    const c = this.colls.get(coll);
    if (!c) return EMPTY;
    if (c.listStale) {
      c.listStale = false;
      const next = c.view.size ? [...c.view.values()].sort((a, b) => compareIds(a.id, b.id)) : EMPTY;
      const prev = c.list;
      if (next.length !== prev.length || next.some((doc, i) => doc !== prev[i])) c.list = next;
    }
    return c.list;
  }

  /** True until the collection's local cache has been read (never waits for the network). */
  isLoading(coll: string): boolean {
    return !this.colls.get(coll)?.cacheRead;
  }

  /** Queued writes the server has not confirmed yet. */
  pendingWrites(): number {
    return this.pending.length;
  }

  /** Date.now() when the oldest of them was made (0: before this start), null without one. */
  oldestWrite(): number | null {
    return this.pending[0]?.made ?? null;
  }

  /** Collections are being read from the server. */
  refreshing(): boolean {
    return this.refreshes > 0;
  }

  /**
   * Makes sure a collection is loaded: resolves once the local cache has been read and a refresh from the
   * server has been attempted. Never rejects — offline, the cache (possibly empty) is what there is, and the
   * collection is refreshed automatically when the connection returns.
   */
  load(coll: string): Promise<void> {
    const c = this.coll(coll);
    if (!c.loading) {
      c.loading = (async () => {
        const [meta, rows] = await Promise.all([this.deps.kv.get(`c|${coll}`), this.deps.kv.range(`d|${coll}|`)]);
        if (this.disposed) return;
        const changed = new Set<string>();
        for (const [, value] of rows) {
          const doc = value as WireDoc;
          if (doc && doc.coll === coll && this.putServer(c, doc, false)) changed.add(doc.id);
        }
        const cachedSeq = Number((meta as { seq?: number } | undefined)?.seq ?? 0);
        if (c.seq === 0 && cachedSeq > 0) c.seq = cachedSeq;
        c.cacheRead = true;
        for (const id of changed) this.recompute(c, id);
        this.invalidate(c);
        await this.refresh(c);
      })();
    }
    return c.loading;
  }

  /**
   * Asks the server for everything newer than what we hold. True: the cache has everything the server had when
   * it answered. False: offline or failed.
   */
  async refreshNow(coll: string): Promise<boolean> {
    const c = this.coll(coll);
    const first = !c.loading; // the first load reads from the server itself
    await this.load(coll);
    if (!first) {
      if (c.refreshing) await c.refreshing; // may have been answered before we were called: ask again
      if (this.disposed) return false;
      await this.refresh(c);
    }
    return !c.stale && !this.disposed;
  }

  // -------------------------------------------------------------------------------------------------------
  // Writes
  // -------------------------------------------------------------------------------------------------------

  /**
   * Submits one atomic write. Plain writes resolve as soon as they are applied locally and queued durably;
   * writes that carry a compare-and-set or a reveal resolve when the server has answered and reject with
   * ConflictError, OfflineError or ApiError.
   */
  async submit(ops: WireOp[], user: BatchOp[] | null): Promise<void> {
    if (this.disposed) throw new ApiError('unauthorized', 'Not signed in');
    if (!ops.length) return;
    this.validate(ops);
    const m: Mutation = { id: this.deps.newId(), ops, at: this.deps.now(), made: Date.now(), cas: needsServer(ops), sent: false, user };

    if (!m.cas) {
      this.pending.push(m);
      const saved = this.deps.kv.write([[`o|${m.id}`, { id: m.id, ops: m.ops, at: m.at }]], []);
      this.touch(m);
      this.pump();
      await saved;
      return;
    }

    if (!this.deps.isOpen() && this.deps.isOffline()) throw new OfflineError();
    await new Promise<void>((resolve, reject) => {
      m.done = { resolve, reject };
      m.timer = setTimeout(() => this.expire(m), this.casTimeout);
      this.pending.push(m);
      this.touch(m);
      this.pump();
    });
  }

  /** Is an unconfirmed write (plain or compare-and-set) touching this document? */
  busy(coll: string, id: string): boolean {
    return this.pending.some((m) => m.ops.some((op) => op.coll === coll && op.id === id));
  }

  /** Resolves when no unconfirmed write touches this document any more: what get() returns is server state. */
  async settled(coll: string, id: string): Promise<void> {
    await this.restoring;
    const busy = () => this.busy(coll, id);
    if (!busy()) return;
    if (!this.deps.isOpen() && this.deps.isOffline()) throw new OfflineError();
    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => {
        this.flushWaiters = this.flushWaiters.filter((w) => w !== check);
        reject(new OfflineError());
      }, this.casTimeout);
      const check = () => {
        if (busy()) return;
        clearTimeout(timer);
        this.flushWaiters = this.flushWaiters.filter((w) => w !== check);
        resolve();
      };
      this.flushWaiters.push(check);
    });
  }

  /** Resolves when every queued write has been confirmed by the server. */
  async flush(): Promise<void> {
    await this.restoring;
    if (!this.pending.length) return;
    await new Promise<void>((resolve) => {
      const check = () => {
        if (this.pending.length) return;
        this.flushWaiters = this.flushWaiters.filter((w) => w !== check);
        resolve();
      };
      this.flushWaiters.push(check);
    });
  }

  private validate(ops: WireOp[]): void {
    try {
      if (ops.length > LIMITS.batchOps) throw new OpError('too_large', `A batch can hold at most ${LIMITS.batchOps} operations`);
      // dry run over the current view: catches bad increments and oversized results before anything is queued
      const scratch = new Map<string, Doc | undefined>();
      for (const op of ops) {
        validateOp(op);
        const key = `${op.coll}\n${op.id}`;
        const cur = scratch.has(key) ? scratch.get(key) : this.get(op.coll, op.id);
        if (cur?.locked) throw new OpError('forbidden', 'This document is still sealed by your partner');
        if (op.op === 'set' || op.op === 'merge' || op.op === 'inc') applyData(cur?.data as Json | undefined, op);
        scratch.set(key, applyOptimistic(cur, op, 0, this.deps.me));
      }
      if (byteLength(JSON.stringify(ops)) > LIMITS.batchBytes - 256) {
        throw new OpError('too_large', 'This write is too large to send in one piece');
      }
    } catch (err) {
      if (err instanceof OpError) throw new ApiError(err.code, err.message);
      throw err;
    }
  }

  private expire(m: Mutation): void {
    const index = this.pending.indexOf(m);
    if (index < 0) return;
    this.pending.splice(index, 1);
    this.touch(m);
    m.done?.reject(new OfflineError());
    this.afterPendingChange();
  }

  // -------------------------------------------------------------------------------------------------------
  // Socket events (called by the runtime)
  // -------------------------------------------------------------------------------------------------------

  /** The `since` cursor for the next socket connection: everything loaded is complete up to here. */
  connectSince(): number | null {
    let min: number | null = null;
    for (const c of this.colls.values()) {
      if (c.cacheRead && c.seq > 0) min = min === null ? c.seq : Math.min(min, c.seq);
    }
    return min;
  }

  /** The socket is ready. `since` is the cursor it was opened with (the server replays what follows it). */
  handleReady(serverSeq: number, resync: boolean, since: number | null): void {
    if (this.disposed) return;
    this.liveFrom = since !== null && !resync ? Math.min(since, serverSeq) : serverSeq;
    for (const c of this.colls.values()) {
      if (c.seq > 0 && c.seq >= this.liveFrom && !c.stale) c.live = true;
      else if (c.cacheRead) void this.refresh(c);
    }
    this.pump();
    this.deps.onState();
  }

  handleChanges(seq: number, docs: WireDoc[]): void {
    if (this.disposed) return;
    this.applyServer(docs);
    this.advance(seq);
  }

  handleAck(id: string, result: BatchResult): void {
    if (this.disposed) return;
    const index = this.pending.findIndex((m) => m.id === id);
    const m = index >= 0 ? this.pending[index] : undefined;
    if (m) {
      this.pending.splice(index, 1);
      if (m.timer) clearTimeout(m.timer);
      if (!m.cas) void this.deps.kv.write([], [`o|${m.id}`]);
    }
    // server docs first, then the rebase without the confirmed write — subscribers see one consistent step
    const touched = this.applyServer(result.docs ?? [], false);
    if (m) for (const op of m.ops) this.recomputeInto(op.coll, op.id, touched);
    for (const c of touched) this.invalidate(c);
    if (result.ok) this.advance(result.seq);

    if (m) {
      if (result.ok) m.done?.resolve();
      else if (m.done) m.done.reject(toError(result.error));
      else this.deps.onSyncError({ code: result.error.code, message: result.error.message, ops: m.user ?? fromWireOps(m.ops) });
    }
    this.afterPendingChange();
    this.pump();
  }

  handleClose(): void {
    this.liveFrom = null;
    for (const m of this.pending) m.sent = false;
    for (const c of this.colls.values()) c.live = false;
    this.deps.onState();
  }

  /** Stops everything. Compare-and-set writes still waiting are rejected; the cache is flushed. */
  dispose(): void {
    if (this.disposed) return;
    this.flushPersist();
    this.disposed = true;
    if (this.retryTimer) clearTimeout(this.retryTimer);
    for (const m of this.pending) {
      if (m.timer) clearTimeout(m.timer);
      m.done?.reject(new OfflineError());
    }
    this.pending = [];
    for (const waiter of [...this.flushWaiters]) waiter();
  }

  // -------------------------------------------------------------------------------------------------------
  // Internals
  // -------------------------------------------------------------------------------------------------------

  private coll(name: string): Coll {
    let c = this.colls.get(name);
    if (!c) {
      c = {
        name, server: new Map(), view: new Map(), list: EMPTY, listStale: true,
        cacheRead: false, seq: 0, live: false, stale: false, loading: null, refreshing: null,
      };
      this.colls.set(name, c);
      // writes restored from the outbox (or made earlier) that touch this collection show up at once
      for (const m of this.pending) for (const op of m.ops) if (op.coll === name) this.recompute(c, op.id);
    }
    return c;
  }

  private async restore(): Promise<void> {
    let rows: Array<[string, unknown]> = [];
    try {
      rows = await this.deps.kv.range('o|');
    } catch {
      // unreadable outbox: start empty
    }
    if (this.disposed) return;
    const old: Mutation[] = [];
    for (const [, value] of rows) {
      const entry = value as { id?: string; ops?: WireOp[]; at?: number };
      if (!entry || typeof entry.id !== 'string' || !Array.isArray(entry.ops)) continue;
      old.push({ id: entry.id, ops: entry.ops, at: Number(entry.at ?? 0), made: 0, cas: false, sent: false, user: null });
    }
    this.restored = true;
    if (old.length) {
      this.pending = [...old, ...this.pending];
      const touched = new Set<Coll>();
      for (const m of old) for (const op of m.ops) if (this.colls.has(op.coll)) this.recomputeInto(op.coll, op.id, touched);
      for (const c of touched) this.invalidate(c);
      this.deps.onState();
    }
    this.pump();
  }

  private pump(): void {
    if (!this.restored || this.disposed || !this.deps.isOpen()) return;
    let inFlight = 0;
    for (const m of this.pending) {
      if (m.sent) {
        inFlight++;
        continue;
      }
      if (inFlight >= WINDOW) break;
      if (!this.deps.send({ t: 'batch', id: m.id, ops: m.ops })) break;
      m.sent = true;
      inFlight++;
    }
  }

  private afterPendingChange(): void {
    for (const waiter of [...this.flushWaiters]) waiter();
    this.deps.onState();
  }

  /** A write was added or removed: rebase the documents it touches and wake subscribers. */
  private touch(m: Mutation): void {
    const touched = new Set<Coll>();
    for (const op of m.ops) {
      this.coll(op.coll);
      this.recomputeInto(op.coll, op.id, touched);
    }
    for (const c of touched) this.invalidate(c);
    this.deps.onState();
  }

  private recomputeInto(coll: string, id: string, touched: Set<Coll>): void {
    const c = this.colls.get(coll);
    if (c && this.recompute(c, id)) touched.add(c);
  }

  /** Rebuilds one document of the view: server state, then every pending op on it, in order. */
  private recompute(c: Coll, id: string): boolean {
    const base = c.server.get(id);
    let cur: Doc | undefined = base && !base.deleted ? toDoc(base) : undefined;
    for (const m of this.pending) {
      for (const op of m.ops) {
        if (op.id === id && op.coll === c.name) cur = applyOptimistic(cur, op, m.at, this.deps.me);
      }
    }
    const prev = c.view.get(id);
    if (!cur) {
      if (!prev) return false;
      c.view.delete(id);
      return true;
    }
    const next = prev ? keepIdentity(prev, cur) : cur;
    if (next === prev) return false;
    c.view.set(id, next);
    return true;
  }

  private invalidate(c: Coll): void {
    c.listStale = true;
    this.deps.emit(c.name);
  }

  /** Stores a server version if it is newer than what we hold. Returns true when it was taken. */
  private putServer(c: Coll, doc: WireDoc, persist: boolean): boolean {
    const cur = c.server.get(doc.id);
    if (cur && cur.seq >= doc.seq) return false;
    c.server.set(doc.id, doc);
    if (persist) {
      const key = `d|${c.name}|${doc.id}`;
      if (doc.deleted) {
        this.persistSets.delete(key);
        this.persistDels.add(key);
      } else {
        this.persistDels.delete(key);
        this.persistSets.set(key, doc);
      }
      this.persistMeta.add(c);
      this.schedulePersist();
    }
    return true;
  }

  /** Applies server versions to every collection we hold. Returns the collections whose view changed. */
  private applyServer(docs: WireDoc[], notify = true): Set<Coll> {
    const touched = new Set<Coll>();
    for (const doc of docs) {
      const c = this.colls.get(doc.coll);
      if (!c) continue; // a collection nobody has asked for: it is fetched when someone loads it
      if (this.putServer(c, doc, true) && this.recompute(c, doc.id)) touched.add(c);
    }
    if (notify) for (const c of touched) this.invalidate(c);
    return touched;
  }

  private advance(seq: number): void {
    for (const c of this.colls.values()) {
      if (c.live && seq > c.seq) c.seq = seq;
    }
  }

  /** Brings a collection up to date over HTTP (delta after its seq, or everything when it has none). */
  private refresh(c: Coll): Promise<void> {
    if (!c.refreshing && !this.deps.isOpen() && this.deps.isOffline()) {
      c.stale = true; // no network at all: the next 'ready' refreshes it
      return Promise.resolve();
    }
    if (!c.refreshing) {
      this.refreshes++;
      this.deps.onState();
      c.refreshing = (async () => {
        try {
          for (;;) {
            let since = c.seq;
            let full = since === 0;
            let seen = new Set<string>();
            let page: DocsPage;
            let cont = false;
            do {
              page = await this.deps.fetchDocs(c.name, since, cont);
              cont = true;
              if (this.disposed) return;
              if (page.reset && !full) {
                full = true;
                seen = new Set<string>();
              }
              if (full) for (const doc of page.docs) seen.add(doc.id);
              const touched = new Set<string>();
              for (const doc of page.docs) if (doc.coll === c.name && this.putServer(c, doc, true)) touched.add(doc.id);
              let changed = false;
              for (const id of touched) changed = this.recompute(c, id) || changed;
              if (changed) this.invalidate(c);
              since = page.seq;
            } while (page.more);

            if (full) {
              // a full read lists every live document: whatever we still hold that it did not mention, and
              // that is not newer than the read, no longer exists
              let changed = false;
              for (const [id, doc] of c.server) {
                if (seen.has(id) || doc.seq > page.seq) continue;
                c.server.delete(id);
                this.persistSets.delete(`d|${c.name}|${id}`);
                this.persistDels.add(`d|${c.name}|${id}`);
                changed = this.recompute(c, id) || changed;
              }
              if (changed) this.invalidate(c);
            }
            c.seq = page.seq;
            c.stale = false;
            this.persistMeta.add(c);
            this.schedulePersist();
            if (this.liveFrom === null) break;
            if (c.seq >= this.liveFrom) {
              c.live = true;
              break;
            }
            // the socket went live after this read was taken: fetch the gap
          }
        } catch (err) {
          c.stale = true;
          if (!(err instanceof OfflineError)) console.warn(`[sdk] could not refresh "${c.name}"`, err);
          this.scheduleRetry();
        } finally {
          c.refreshing = null;
          this.refreshes--;
          this.deps.onState();
        }
      })();
    }
    return c.refreshing;
  }

  private scheduleRetry(): void {
    if (this.retryTimer || this.disposed) return;
    this.retryTimer = setTimeout(() => {
      this.retryTimer = null;
      if (this.disposed || this.liveFrom === null) return; // offline: the next 'ready' refreshes stale collections
      for (const c of this.colls.values()) if (c.stale && c.cacheRead) void this.refresh(c);
    }, REFRESH_RETRY);
  }

  private schedulePersist(): void {
    if (this.persistTimer || this.disposed) return;
    this.persistTimer = setTimeout(() => this.flushPersist(), PERSIST_DELAY);
  }

  private flushPersist(): void {
    if (this.persistTimer) clearTimeout(this.persistTimer);
    this.persistTimer = null;
    if (this.disposed) return;
    const sets: Array<[string, unknown]> = [...this.persistSets];
    const dels = [...this.persistDels];
    for (const c of this.persistMeta) if (c.seq > 0) sets.push([`c|${c.name}`, { seq: c.seq }]);
    this.persistSets.clear();
    this.persistDels.clear();
    this.persistMeta.clear();
    if (sets.length || dels.length) void this.deps.kv.write(sets, dels);
  }
}
