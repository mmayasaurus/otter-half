// Start-up: load the collections, finish or undo an interrupted purchase, hand out the starter kit, tidy wishes.
import type { BatchOp, Json } from '@/core/sdk';
import { STARTER_KIT } from '../catalog';
import { COLL, HOLD_TTL, PENDING_KEY } from '../logic/docs';
import type { FlagDoc, OwnedDoc, PendingMarker } from '../logic/docs';
import { grantDocId, starterFlagId } from '../logic/ids';
import { wishHousekeeping } from '../logic/wishRules';
import type { Cache } from './cache';
import type { GoodsDeps } from './deps';
import { isConflict, isOffline } from './errors';

export interface Marker extends PendingMarker { by: string }

export function readMarker(d: GoodsDeps): Marker | null {
  const raw = d.storage.get(PENDING_KEY);
  if (!raw) return null;
  try {
    const m = JSON.parse(raw) as Partial<Marker> | null;
    if (m && Array.isArray(m.ids) && m.ids.every((id) => typeof id === 'string') && (m.phase === 'intent' || m.phase === 'spent')) {
      return { ids: m.ids, phase: m.phase, at: Number(m.at) || 0, by: String(m.by ?? '') };
    }
  } catch (error) {
    d.report('purchase marker', error);
  }
  d.storage.remove(PENDING_KEY);
  return null;
}
export const writeMarker = (d: GoodsDeps, m: Marker): void => d.storage.set(PENDING_KEY, JSON.stringify(m));
export const clearMarker = (d: GoodsDeps): void => d.storage.remove(PENDING_KEY);

export const releaseHolds = (ids: readonly string[]): BatchOp[] => ids.map((id) => ({ op: 'merge', coll: COLL.owned, id, patch: { hold: null } }));
export const dropDocs = (ids: readonly string[]): BatchOp[] => ids.map((id) => ({ op: 'del', coll: COLL.owned, id }));

export interface Boot {
  ready(): Promise<void>;
  isReady(): boolean;
  subscribe(cb: () => void): () => void;
  ensureStarterKit(): Promise<void>;
  recover(): Promise<void>;
}

export function makeBoot(d: GoodsDeps, cache: Cache, isBuying: () => boolean): Boot {
  let started: { me: string; promise: Promise<void> } | null = null;
  let readyFor: string | null = null;
  const subs = new Set<() => void>();
  let waitingForSignal = false;

  async function recover(): Promise<void> {
    const me = d.me()?.id;
    if (!me || isBuying()) return;
    const ops: BatchOp[] = [];
    const marker = readMarker(d);
    const mine = marker && (marker.by === me || marker.by === '') ? marker : null;
    const held = cache.owned().filter((r) => r.data.hold?.by === me);
    if (mine) {
      const ids = held.map((r) => r.id).filter((id) => mine.ids.includes(id));
      ops.push(...(mine.phase === 'spent' ? releaseHolds(ids) : dropDocs(ids)));
    }
    const stale = held.filter((r) => !mine?.ids.includes(r.id) && d.now() - (r.data.hold?.at ?? 0) > HOLD_TTL);
    ops.push(...dropDocs(stale.map((r) => r.id)));
    if (ops.length) await d.db.batch(ops);
    if (mine) clearMarker(d);
  }

  /**
   * One batch per receiver. The flag is written with "must not exist yet", so the server decides: a second device,
   * or a phone whose cache is behind, can never hand the things out again or take back one that was given away.
   */
  async function starterFor(owner: string, via: readonly string[]): Promise<'done' | 'offline'> {
    const flagId = starterFlagId(owner);
    if (d.db.get(COLL.flags, flagId)) return 'done';
    const at = d.now();
    const flag: FlagDoc = { at };
    const ops: BatchOp[] = [{ op: 'set', coll: COLL.flags, id: flagId, data: flag as unknown as Json, opts: { ifRev: 0 } }];
    for (const itemId of via) {
      if (!d.catalog[itemId]) continue;
      const id = grantDocId(owner, itemId);
      if (d.db.get(COLL.owned, id)) continue;
      const doc: OwnedDoc = { itemId, owner, acquiredAt: at, via: 'starter' };
      ops.push({ op: 'set', coll: COLL.owned, id, data: doc as unknown as Json });
    }
    try {
      await d.db.batch(ops);
    } catch (error) {
      if (isConflict(error)) return 'done';
      if (isOffline(error)) return 'offline';
      throw error;
    }
    return 'done';
  }

  async function ensureStarterKit(): Promise<void> {
    const me = d.me()?.id;
    if (!me) return;
    const results = await Promise.all([starterFor(me, STARTER_KIT.member), starterFor('raft', STARTER_KIT.raft)]);
    if (results.includes('offline') && !waitingForSignal) {
      waitingForSignal = true;
      const stop = d.onOnline(() => {
        stop();
        waitingForSignal = false;
        ensureStarterKit().catch((e: unknown) => d.report('starter kit', e));
      });
    }
  }

  async function run(me: string): Promise<void> {
    await Promise.all(Object.values(COLL).map((coll) => d.db.load(coll)));
    await recover();
    await ensureStarterKit();
    const old = wishHousekeeping(cache.wishes(), me, d.now());
    if (old.length) await d.db.batch(old.map((id) => ({ op: 'del', coll: COLL.wishes, id })));
    readyFor = me;
    for (const cb of [...subs]) cb();
  }

  return {
    ready() {
      const me = d.me()?.id;
      if (!me) return Promise.reject(new Error('The goods kit needs a signed-in member'));
      if (started?.me !== me) {
        const promise = run(me).catch((error: unknown) => {
          if (started?.promise === promise) started = null; // the next call tries again
          throw error;
        });
        started = { me, promise };
      }
      return started.promise;
    },
    isReady: () => readyFor !== null && readyFor === d.me()?.id,
    subscribe(cb) {
      subs.add(cb);
      return () => { subs.delete(cb); };
    },
    ensureStarterKit,
    recover,
  };
}
