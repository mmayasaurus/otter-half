// Sealed pair and private drafts: the hooks (spec 3.2, 4.1, 4.2). All rules live in pair-logic.ts.
import { useCallback, useEffect, useMemo, useRef } from 'react';
import { db, now, useCollection, useConnection, useDoc, useMe, type Json } from '@/core/sdk';
import { cancelDraft, flushDraft, scheduleDraft } from './drafts';
import { SealError } from './errors';
import { assertCollection, assertMemberId, assertSealId, draftId } from './ids';
import { pairIndex, snapshotFrom, snapshotNow } from './pair-index';
import {
  derivePair, nextBoundaryAt, planEdit, planMarkSeen, planRelease, planRemove, planSaveDraft, planSeal, planUnsend,
  runCompareAndSet, type PairCtx, type PairIO, type PairPlan, type PairSnapshot,
} from './pair-logic';
import { cacheReady, gateNow, report, useSynced, useWakeAt } from './platform';
import type { PairOptions, PairState, SealedPair } from './types';

const FLUSH_TIMEOUT_MS = 8_000;

/** db.flush() waits for as long as we are offline; an edit has to give up at some point. */
function flushSoon(): Promise<void> {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new SealError('offline')), FLUSH_TIMEOUT_MS);
    db.flush().then(
      () => { clearTimeout(timer); resolve(); },
      (e: unknown) => { clearTimeout(timer); reject(e instanceof Error ? e : new Error(String(e))); },
    );
  });
}

/** Options are usually written inline; keep one identity per content. */
function useStableOptions(opts: PairOptions | undefined): PairOptions | undefined {
  const key = JSON.stringify(opts ?? null);
  return useMemo(() => (JSON.parse(key) as PairOptions | null) ?? undefined, [key]);
}

export function useSealedPair<T extends Json>(collection: string, pairId: string, opts?: PairOptions): SealedPair<T> {
  assertCollection(collection);
  assertSealId(pairId, 'pairId');
  const me = useMe().id;
  assertMemberId(me);
  const defaults = useStableOptions(opts);
  const { docs, loading } = useCollection(collection);
  const synced = useSynced(collection);
  const { online } = useConnection();

  const snap = useMemo(() => snapshotFrom<T>(docs, pairId, me), [docs, pairId, me]);
  const tick = useWakeAt(nextBoundaryAt(snap, gateNow()));
  const state = useMemo<PairState<T>>(
    () => ({ ...derivePair(snap, { me, now: gateNow(), synced, defaults, ready: !loading }), pairId }),
    // `tick` stands for the clock: the derivation is repeated when a boundary passes
    [snap, pairId, me, synced, defaults, loading, tick],
  );

  const latest = useRef({ synced, online });
  useEffect(() => {
    latest.current = { synced, online };
  });

  const actions = useMemo<Omit<SealedPair<T>, 'state'>>(() => {
    const draftKey = `${collection}/${pairId}`;
    const ctx = (): PairCtx => ({ me, now: gateNow(), synced: latest.current.synced, defaults });
    const snapshot = (): PairSnapshot<T> => snapshotNow<T>(collection, pairId, me);
    const send = (plan: PairPlan): Promise<void> => (plan.ops.length > 0 ? db.batch(plan.ops) : Promise.resolve());
    const io: PairIO<T> = {
      snapshot, ctx, flush: flushSoon,
      // The socket may be between two connections; only refuse at once when the phone itself says it is offline.
      online: () => latest.current.online || (typeof navigator !== 'undefined' && navigator.onLine),
      // db.load() asks the server only the first time. A refused batch brings back just the document it tripped over (the
      // gate), so without a real reload the retry could take back a part whose partner has already sealed.
      load: async () => {
        if (!(await db.refresh(collection))) throw new SealError('offline');
      },
      send: (ops) => db.batch(ops),
    };
    /** Plain plans apply in this tick; compare-and-set plans go through the retry procedure. */
    const run = async (make: (s: PairSnapshot<T>, c: PairCtx) => PairPlan): Promise<void> => {
      if (db.isLoading(collection)) await cacheReady(collection);
      const plan = make(snapshot(), ctx());
      if (plan.kind === 'cas') await runCompareAndSet(io, make);
      else await send(plan);
    };
    /** A refused edit keeps the new words: they become the draft. */
    const change = async (body: T, make: (s: PairSnapshot<T>, c: PairCtx) => PairPlan): Promise<void> => {
      cancelDraft(draftKey);
      try {
        await run(make);
      } catch (e) {
        const code = e instanceof SealError ? e.code : undefined;
        if (code !== 'too-big' && code !== 'removed') await send(planSaveDraft(collection, pairId, ctx(), body));
        throw e;
      }
    };
    return {
      saveDraft(body) {
        scheduleDraft(draftKey, () => void send(planSaveDraft(collection, pairId, ctx(), body)).catch(report('saving a draft')));
      },
      clearDraft() {
        cancelDraft(draftKey);
        if (snapshot().slip?.data.draft === undefined) return;
        void send(planSaveDraft(collection, pairId, ctx(), null)).catch(report('clearing a draft'));
      },
      seal: (body, o) => change(body, (s, c) => planSeal(collection, pairId, s, c, body, o)),
      editBeforeReveal: (body, o) => change(body, (s, c) => planEdit(collection, pairId, s, c, body, o)),
      unsend: () => run((s, c) => planUnsend(collection, pairId, s, c)),
      sendMineNow: () => run((s, c) => planRelease(collection, pairId, s, c)),
      removeMine: () => run((s, c) => planRemove(collection, pairId, s, c)),
      markSeen() {
        void send(planMarkSeen(collection, pairId, snapshot(), ctx())).catch(report('marking a pair as seen'));
      },
    };
  }, [collection, pairId, me, defaults]);

  useEffect(() => () => flushDraft(`${collection}/${pairId}`), [collection, pairId]);

  return useMemo(() => ({ state, ...actions }), [state, actions]);
}

/** Every pair with at least one sealed part, newest pairId first. A pair that is only a draft is not listed. */
export function useSealedPairs<T extends Json>(collection: string, opts?: PairOptions): { pairId: string; state: PairState<T> }[] {
  assertCollection(collection);
  const me = useMe().id;
  const defaults = useStableOptions(opts);
  const { docs, loading } = useCollection(collection);
  const synced = useSynced(collection);
  const pairs = useMemo(() => {
    const ids = [...pairIndex(docs)].filter(([, rows]) => rows.parts.size > 0).map(([id]) => id);
    return ids.sort((a, b) => (a < b ? 1 : a > b ? -1 : 0)).map((pairId) => ({ pairId, snap: snapshotFrom<T>(docs, pairId, me) }));
  }, [docs, me]);
  let next: number | undefined;
  for (const p of pairs) {
    const at = nextBoundaryAt(p.snap, gateNow());
    if (at !== undefined && (next === undefined || at < next)) next = at;
  }
  const tick = useWakeAt(next);
  return useMemo(
    () => pairs.map(({ pairId, snap }) => ({ pairId, state: { ...derivePair(snap, { me, now: gateNow(), synced, defaults, ready: !loading }), pairId } })),
    [pairs, me, synced, defaults, loading, tick],
  );
}

interface DraftDoc<T> { v: 1; kind: 'draft'; draft: T; draftAt: number }

/** A strict-private draft on its own, for envelope composers and anything else worth not losing. */
export function usePrivateDraft<T extends Json>(collection: string, key: string): { draft: T | undefined; save(body: T): void; clear(): void } {
  assertCollection(collection);
  assertSealId(key, 'draft key');
  const me = useMe().id;
  const id = draftId(key, me);
  const { data } = useDoc<DraftDoc<T>>(collection, id);
  const timerKey = `${collection}/${id}`;
  useEffect(() => () => flushDraft(timerKey), [timerKey]);
  const save = useCallback((body: T) => {
    scheduleDraft(timerKey, () => {
      const doc: DraftDoc<T> = { v: 1, kind: 'draft', draft: body, draftAt: now() };
      void db.set(collection, id, doc, { private: true }).catch(report('saving a draft'));
    });
  }, [collection, id, timerKey]);
  const clear = useCallback(() => {
    cancelDraft(timerKey);
    if (db.get(collection, id)) void db.del(collection, id).catch(report('clearing a draft'));
  }, [collection, id, timerKey]);
  const draft = data?.draft;
  return useMemo(() => ({ draft, save, clear }), [draft, save, clear]);
}
