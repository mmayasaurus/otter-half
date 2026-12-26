// Reads through migrations, the newer-than-me guard, and the one transaction loop every shared write goes through.
import { ApiError, ConflictError, OfflineError } from '@/core/sdk';
import type { BatchOp, Doc, Json } from '@/core/sdk';
import { ENGINE_V } from '@/kits/rpg-engine';
import { CLIENT_V, COLLECTIONS, COLLECTION_KEYS, CONFLICT_WAIT_MS, DOC_V } from './constants';
import type { CollectionKey } from './constants';
import type { Env } from './env';
import { NewerThanMe, RpgError } from './errors';
import { migrate } from './migrations';
import type { Campaign, ReceiptDoc, RunDoc } from './types';

export interface Snap<T> { id: string; rev: number; data: T; pending: boolean }

export interface Plan<R> {
  ops: BatchOp[];
  result: R;
  /** Best-effort follow-ups, run once after the batch has landed, each whether or not the one before it worked. */
  after?: (() => unknown) | (() => unknown)[];
}

const ATTEMPTS = 4;
const WRITE_BACK_GAP_MS = 50;
const WRITE_BACK_MAX = 40;
const KEY = /^[A-Za-z0-9._-]{1,64}$/;

export function checkKey(key: string): string {
  if (!KEY.test(key)) throw new RpgError('invalid', `key "${key}"`);
  return key;
}

const dev = (): boolean => Boolean((import.meta as { env?: { DEV?: boolean } }).env?.DEV);

/** Turns whatever a write rejected with into the kit's own error. Programming errors stay what they are. */
export function asRpgError(err: unknown): unknown {
  if (err instanceof RpgError) return err;
  if (err instanceof NewerThanMe) return new RpgError('needs-update');
  if (err instanceof OfflineError) return new RpgError('offline');
  if (err instanceof ConflictError) return new RpgError('stale');
  if (err instanceof ApiError) return new RpgError(err.code === 'unauthorized' ? 'not-available' : 'invalid', err.message);
  return err;
}

export type Store = ReturnType<typeof createStore>;

export function createStore(env: Env) {
  const { db } = env;
  const versions = new Map<CollectionKey, number>();
  const listeners = new Map<CollectionKey, Set<() => void>>();
  const migrated = new WeakMap<object, object | null>();
  const newer = new Map<CollectionKey, { version: number; value: boolean }>();
  const logged = new Set<string>();
  const writeBacks = new Map<string, { key: CollectionKey; id: string; rev: number }>();
  let wroteBack = 0;
  let cancelWriteBack: (() => void) | null = null;
  let stops: (() => void)[] = [];

  function bump(key: CollectionKey): void {
    versions.set(key, (versions.get(key) ?? 0) + 1);
    for (const cb of [...(listeners.get(key) ?? [])]) cb();
  }

  /** Follows the collections. Called once per kit; `stop` undoes it. */
  function start(): void {
    if (stops.length) return;
    stops = COLLECTION_KEYS.map((key) => db.subscribe(COLLECTIONS[key], () => bump(key)));
  }
  function stop(): void {
    for (const s of stops) s();
    stops = [];
    cancelWriteBack?.();
    cancelWriteBack = null;
  }

  function subscribe(keys: readonly CollectionKey[], cb: () => void): () => void {
    for (const key of keys) {
      if (!listeners.has(key)) listeners.set(key, new Set());
      listeners.get(key)!.add(cb);
    }
    return () => { for (const key of keys) listeners.get(key)?.delete(cb); };
  }
  const versionOf = (keys: readonly CollectionKey[]): number => keys.reduce((n, k) => n + (versions.get(k) ?? 0), 0);

  const loadAll = async (): Promise<void> => { await Promise.all(COLLECTION_KEYS.map((k) => db.load(COLLECTIONS[k]))); };
  const isLoading = (key: CollectionKey): boolean => db.isLoading(COLLECTIONS[key]);

  // ---- reading

  function open<T>(key: CollectionKey, doc: Doc<unknown> | undefined): Snap<T> | undefined {
    if (!doc || doc.locked || doc.data === null || typeof doc.data !== 'object') return undefined;
    const raw = doc.data as object;
    let data = migrated.get(raw);
    if (data === undefined) {
      try {
        data = migrate<object>(key, raw);
        if (data !== raw && !doc.pending) queueWriteBack(key, doc.id, doc.rev);
      } catch (err) {
        data = null;
        if (dev() && err instanceof RpgError && !logged.has(`${key}/${doc.id}`)) {
          logged.add(`${key}/${doc.id}`);
          console.warn(`[rpg-save] skipped ${key}/${doc.id}: ${err.message}`);
        }
      }
      migrated.set(raw, data);
    }
    return data ? { id: doc.id, rev: doc.rev, data: data as T, pending: doc.pending } : undefined;
  }

  const read = <T>(key: CollectionKey, id: string): Snap<T> | undefined => open<T>(key, db.get(COLLECTIONS[key], id));
  const get = <T>(key: CollectionKey, id: string): T | undefined => read<T>(key, id)?.data;
  function list<T>(key: CollectionKey): Snap<T>[] {
    const out: Snap<T>[] = [];
    for (const doc of db.list(COLLECTIONS[key])) {
      const snap = open<T>(key, doc);
      if (snap) out.push(snap);
    }
    return out;
  }
  /** The document as the SDK has it: seals need to see `locked`. */
  const raw = (key: CollectionKey, id: string): Doc<unknown> | undefined => db.get(COLLECTIONS[key], id);

  // ---- the guard

  function hasNewer(key: CollectionKey): boolean {
    const version = versions.get(key) ?? 0;
    const known = newer.get(key);
    if (known && known.version === version && stops.length) return known.value;
    const value = db.list<{ v?: unknown } | null>(COLLECTIONS[key]).some((d) => {
      const v = d.data?.v;
      return typeof v === 'number' && v > DOC_V[key];
    });
    newer.set(key, { version, value });
    return value;
  }

  function needsUpdate(): boolean {
    if (COLLECTION_KEYS.some(hasNewer)) return true;
    const camp = get<Campaign>('campaign', 'main');
    if (camp && (camp.minClientV > CLIENT_V || camp.engineV > ENGINE_V || camp.contentV > env.content.contentV)) return true;
    return list<RunDoc>('runs').some((r) => r.data.status === 'open' && (r.data.battle?.engineV ?? 0) > ENGINE_V);
  }
  function assertWritable(): void {
    if (needsUpdate()) throw new RpgError('needs-update');
  }

  // ---- migration write-backs

  function queueWriteBack(key: CollectionKey, id: string, rev: number): void {
    if (wroteBack + writeBacks.size >= WRITE_BACK_MAX) return;
    writeBacks.set(`${key}/${id}`, { key, id, rev });
  }
  /** Stores migrated documents, one every 50 ms. Called by the background sync. */
  function flushWriteBacks(): void {
    if (cancelWriteBack || !writeBacks.size || !env.online() || needsUpdate()) return;
    const [name, job] = writeBacks.entries().next().value!;
    writeBacks.delete(name);
    const snap = read<Json>(job.key, job.id);
    if (snap && snap.rev === job.rev) {
      wroteBack += 1;
      // refused or offline: the partner's phone did it, or the next session will
      db.set(COLLECTIONS[job.key], job.id, snap.data, { ifRev: job.rev }).catch((err: unknown) => {
        if (!(err instanceof ConflictError) && !(err instanceof OfflineError)) console.warn('[rpg-save] write-back refused', err);
      });
    }
    cancelWriteBack = env.after(WRITE_BACK_GAP_MS, () => { cancelWriteBack = null; flushWriteBacks(); });
  }

  // ---- writing

  /** Compare-and-set of a whole document against what was read. */
  const cas = (key: CollectionKey, id: string, data: unknown, was: Snap<unknown> | undefined): BatchOp =>
    ({ op: 'set', coll: COLLECTIONS[key], id, data: data as Json, opts: { ifRev: was?.rev ?? 0 } });
  const casDel = (key: CollectionKey, was: Snap<unknown>): BatchOp =>
    ({ op: 'del', coll: COLLECTIONS[key], id: was.id, opts: { ifRev: was.rev } });
  const set = (key: CollectionKey, id: string, data: unknown): BatchOp =>
    ({ op: 'set', coll: COLLECTIONS[key], id, data: data as Json });
  const merge = (key: CollectionKey, id: string, patch: unknown): BatchOp =>
    ({ op: 'merge', coll: COLLECTIONS[key], id, patch: patch as Json });
  const inc = (key: CollectionKey, id: string, field: string, by: number): BatchOp =>
    ({ op: 'inc', coll: COLLECTIONS[key], id, field, by });
  const del = (key: CollectionKey, id: string): BatchOp => ({ op: 'del', coll: COLLECTIONS[key], id });
  /** The ledger entry that makes a transaction happen once. */
  const receipt = (key: string, kind: ReceiptDoc['kind'], extra: Partial<ReceiptDoc> = {}): BatchOp => ({
    op: 'set', coll: COLLECTIONS.receipts, id: checkKey(key), opts: { ifRev: 0 },
    data: { v: DOC_V.receipts, key, kind, at: env.now(), by: env.crew().me?.id ?? '', ...extra } as unknown as Json,
  });

  // One shared write at a time on this phone. The SDK shows a compare-and-set at once and rolls it back when it is
  // refused, so a second transaction must never read while the first is still on its way.
  let turn: Promise<unknown> = Promise.resolve();
  function exclusive<R>(run: () => Promise<R>): Promise<R> {
    const mine = turn.then(run, run);
    turn = mine.then(() => undefined, () => undefined);
    return mine;
  }

  const revNow = (op: BatchOp): number => db.get(op.coll, op.id)?.rev ?? 0;
  const guardsMoved = (ops: readonly BatchOp[]): boolean =>
    ops.some((op) => 'opts' in op && op.opts?.ifRev !== undefined && revNow(op) !== op.opts.ifRev);

  function nextChange(ops: readonly BatchOp[]): Promise<void> {
    return new Promise((resolve) => {
      const colls = [...new Set(ops.map((op) => op.coll))];
      const done = (): void => { cancel(); for (const off of offs) off(); resolve(); };
      const cancel = env.after(CONFLICT_WAIT_MS, done);
      const offs = colls.map((coll) => db.subscribe(coll, done));
    });
  }

  /** The shared write has landed: a follow-up that fails must not look like a failed transaction. */
  async function runAfter(after: Plan<unknown>['after']): Promise<void> {
    for (const step of typeof after === 'function' ? [after] : after ?? []) {
      try {
        await step();
      } catch (err) {
        if (dev()) console.warn('[rpg-save] a follow-up failed', err);
      }
    }
  }

  /**
   * Read, derive, write all or nothing; on a conflict throw everything away and start again (up to 4 times).
   * With `key`, a receipt of that name answers at once through `hit`. `derive` is pure: it reads the store and
   * returns operations, or throws an RpgError. No operations means nothing to write.
   */
  async function tx<R>(o: { key?: string; hit?: (r: ReceiptDoc) => R; derive: () => Plan<R> }): Promise<R> {
    if (o.key) checkKey(o.key);
    try {
      await loadAll();
    } catch (err) {
      throw asRpgError(err);
    }
    const plan = await exclusive(async (): Promise<Plan<R>> => {
      for (let attempt = 1; ; attempt++) {
        assertWritable();
        const known = o.key ? get<ReceiptDoc>('receipts', o.key) : undefined;
        if (known && o.hit) return { ops: [], result: o.hit(known) };
        const next = o.derive();
        if (!next.ops.length) return next;
        if (next.ops.length > 100) throw new RpgError('invalid', 'too many changes at once');
        if (!env.online()) throw new RpgError('offline');
        try {
          await db.batch(next.ops);
          return next;
        } catch (err) {
          if (!(err instanceof ConflictError) || attempt >= ATTEMPTS) throw asRpgError(err);
          // a refusal brings the current versions with it; otherwise wait until something moves
          if (!guardsMoved(next.ops)) await nextChange(next.ops);
        }
      }
    }).catch((err: unknown) => { throw asRpgError(err); });
    void Promise.resolve().then(() => runAfter(plan.after));
    return plan.result;
  }

  /** Optimistic writes that also work offline. */
  async function plain(ops: BatchOp[]): Promise<void> {
    assertWritable();
    try {
      await db.batch(ops);
    } catch (err) {
      throw asRpgError(err);
    }
  }

  return {
    start, stop, subscribe, versionOf, loadAll, isLoading, read, get, list, raw, needsUpdate, assertWritable, flushWriteBacks,
    pendingWriteBacks: () => writeBacks.size,
    cas, casDel, set, merge, inc, del, receipt, exclusive, tx, plain,
  };
}
