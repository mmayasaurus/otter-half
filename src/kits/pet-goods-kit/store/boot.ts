// Start-up: load the collections, finish or undo an interrupted purchase, hand out the starter kit, tidy wishes.
import type { BatchOp, Json } from '@/core/sdk';
import { STARTER_KIT } from '../catalog';
import { COLL, HOLD_TTL, PENDING_KEY } from '../logic/docs';
import type { FlagDoc, OwnedDoc, PendingMarker, Row } from '../logic/docs';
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
      return { ids: m.ids, phase: m.phase, at: Number(m.at) || 0, by: String(m.by ?? ''), ...(typeof m.payKey === 'string' ? { payKey: m.payKey } : {}) };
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
  /** settle(), unless a purchase is under way on this phone */
  recover(): Promise<void>;
  /**
   * Finishes a paid purchase that was cut short and undoes an unpaid one, money included. True when nothing is left
   * over; false when that has to wait for a signal, which it then does by itself.
   */
  settle(): Promise<boolean>;
}

/** How often something that got no answer is tried again while there seems to be a signal. */
export const RETRY_MS = 5_000;

/** Thrown inside a compare-and-set to leave the document alone: it is no longer held by me. */
class NotHeld extends Error {}

export function makeBoot(d: GoodsDeps, cache: Cache, isBuying: () => boolean): Boot {
  let started: { me: string; promise: Promise<void> } | null = null;
  let readyFor: string | null = null;
  const subs = new Set<() => void>();
  const waiting = new Set<string>();
  let settling: Promise<boolean> | null = null;

  /**
   * Runs `job` once when the signal is back; asking twice for the same thing waits once. The signal may have returned
   * while the failing request was still running out of time, or never have looked gone at all, so listening for the
   * change is not enough: a slow tick looks as well.
   */
  function whenBack(what: string, job: () => Promise<unknown>): void {
    if (waiting.has(what)) return;
    waiting.add(what);
    const go = (): void => {
      stop();
      clearInterval(tick);
      waiting.delete(what);
      job().catch((e: unknown) => d.report(what, e));
    };
    const stop = d.onOnline(go);
    const tick = setInterval(() => { if (d.online()) go(); }, RETRY_MS);
  }

  /** Lifts my hold for good. Compare-and-set, because a late merge would bring back a claim that was undone elsewhere. */
  async function finish(id: string, me: string): Promise<void> {
    try {
      await d.db.update<OwnedDoc>(COLL.owned, id, (cur) => {
        if (cur?.hold?.by !== me) throw new NotHeld();
        const { hold: _lifted, ...home } = cur;
        return home;
      });
    } catch (error) {
      if (!(error instanceof NotHeld)) throw error;
    }
  }

  /**
   * Gives back whatever a claim cost and removes it. The hold is renewed on the server first: another device of mine
   * may have finished this purchase since, and a thing that is home already is never touched.
   */
  async function undo(rows: readonly Row<OwnedDoc>[], payKey: string | undefined, me: string): Promise<void> {
    try {
      for (const row of rows) {
        await d.db.update<OwnedDoc>(COLL.owned, row.id, (cur) => {
          if (cur?.hold?.by !== me) throw new NotHeld();
          return { ...cur, hold: { by: me, at: d.now() } };
        });
      }
    } catch (error) {
      if (error instanceof NotHeld) return;
      throw error;
    }
    if (payKey) await d.refund(payKey);
    await d.db.batch(dropDocs(rows.map((r) => r.id)));
  }

  async function settleNow(): Promise<boolean> {
    const me = d.me()?.id;
    if (!me) return true;
    const marker = readMarker(d);
    const mine = marker && (marker.by === me || marker.by === '') ? marker : null;
    const mineHeld = (): Row<OwnedDoc>[] => cache.owned().filter((r) => r.data.hold?.by === me);
    try {
      if (mine?.phase === 'spent') {
        // a claim this phone has not heard about yet is on the server: it was confirmed before the wallet paid
        if (mine.ids.some((id) => !cache.ownedRow(id)) && !await d.db.refresh(COLL.owned)) {
          whenBack('unfinished purchase', recover);
          return false;
        }
        for (const id of mine.ids) await finish(id, me);
      } else if (mine) {
        const rows = mineHeld().filter((r) => mine.ids.includes(r.id));
        if (rows.length) await undo(rows, mine.payKey, me);
      }
      if (mine) clearMarker(d);

      const stale = new Map<string, Row<OwnedDoc>[]>();
      for (const row of mineHeld()) {
        if (mine?.ids.includes(row.id) || d.now() - (row.data.hold?.at ?? 0) <= HOLD_TTL) continue;
        const key = row.data.payKey ?? row.id;
        stale.set(key, [...(stale.get(key) ?? []), row]);
      }
      for (const rows of stale.values()) await undo(rows, rows[0]?.data.payKey, me);
      return true;
    } catch (error) {
      if (!isOffline(error)) throw error;
      whenBack('unfinished purchase', recover);
      return false;
    }
  }

  function settle(): Promise<boolean> {
    settling ??= settleNow().finally(() => { settling = null; });
    return settling;
  }

  async function recover(): Promise<void> {
    if (!isBuying()) await settle();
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
    if (results.includes('offline')) whenBack('starter kit', ensureStarterKit);
  }

  async function run(me: string): Promise<void> {
    await Promise.all(Object.values(COLL).map((coll) => d.db.load(coll)));
    // whatever is left over from last time must not keep the rest of the kit shut
    await recover().catch((e: unknown) => d.report('unfinished purchase', e));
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
    settle,
  };
}
