// The finish sequence (spec 4.10): count the game once, get paid once, remember that I have seen the result.
import { useEffect, useMemo, useState } from 'react';
import { ConflictError, OfflineError, db, now, useCollection, useConnection, useDoc, useMe } from '@/core/sdk';
import { finishPlay, useFinishReceipt, type FinishResult, type PartyLaunch } from '@/kits/party-play-kit';
import { MODULE_ID } from '../config';
import { COLL, TALLY_ID, countOps, talliesOf, type FinishPlan, type HistoryRow } from '../logic/plan';
import type { Counted, HistoryDoc, Tallies, ViewDoc } from '../logic/types';
import { later } from './quiet';

export const viewId = (gameId: string, memberId: string): string => `${gameId}.${memberId}`;

async function loadAll(): Promise<void> {
  await Promise.all([COLL.counted, COLL.tallies, COLL.history, COLL.views].map((coll) => db.load(coll)));
}

/** Resolves with the Climb height there was to beat. Safe to call any number of times, from either phone. */
export async function countGame(gameId: string, row: HistoryRow, me: string): Promise<number> {
  const best = talliesOf(db.get<Partial<Tallies>>(COLL.tallies, TALLY_ID)?.data).climbBest;
  const stored = (): number | undefined => db.get<HistoryDoc>(COLL.history, gameId)?.data?.climb?.prevBest;
  if (db.get<Counted>(COLL.counted, gameId)) return stored() ?? best;
  try {
    await db.batch(countOps(gameId, row, me, now(), best));
  } catch (error) {
    // Counted by the other phone a moment ago (expected), or no connection (the lobby tries again later).
    if (!(error instanceof ConflictError) && !(error instanceof OfflineError)) throw error;
  }
  return stored() ?? best;
}

const running = new Map<string, Promise<void>>();

/** I have seen this result and its payout is still on its way: the lobby need not offer it again. */
export const isFinishing = (gameId: string, memberId: string): boolean => running.has(viewId(gameId, memberId));

async function finishOnce(plan: FinishPlan, me: string, launch: PartyLaunch | undefined): Promise<void> {
  await loadAll();
  const prevBest = await countGame(plan.id, plan.row, me);
  await finishPlay({ id: plan.id, moduleId: MODULE_ID, ...(launch ? { launch } : {}) }, plan.input(prevBest));
  const mine = viewId(plan.id, me);
  if (!db.get<ViewDoc>(COLL.views, mine)?.data?.finishedAt) await db.merge<ViewDoc>(COLL.views, mine, { finishedAt: now() });
}

export interface Finish {
  /** My payout, also after a reload. Undefined until it is known. */
  receipt?: FinishResult;
  /** The Climb height before this game; undefined until it is known. */
  prevBest?: number;
  view: ViewDoc | undefined;
  /** My own "seen it" note is still being read from the cache. */
  loading: boolean;
  /** Remember that this result's follow-up is in my story queue. */
  saveLater(): void;
}

/** Runs the finish sequence once a result is on screen. Pass null while there is no result yet. */
export function useFinish(plan: FinishPlan | null, launch?: PartyLaunch): Finish {
  const me = useMe();
  const { online } = useConnection();
  const [, retried] = useState(0);
  const id = plan?.id ?? null;
  const receipt = useFinishReceipt(id);
  const { data: view, loading } = useDoc<ViewDoc>(COLL.views, id ? viewId(id, me.id) : null);
  const { data: history } = useDoc<HistoryDoc>(COLL.history, id);
  const done = view?.finishedAt !== undefined;

  useEffect(() => {
    if (!plan || loading || done) return;
    const key = viewId(plan.id, me.id);
    if (running.has(key)) return;
    const job = finishOnce(plan, me.id, launch)
      .catch((error: unknown) => {
        // Nothing is lost: every part is idempotent and this runs again when the phone is back or the screen reopens.
        if (!(error instanceof OfflineError)) later('finishing a game')(error);
      })
      .finally(() => { running.delete(key); retried((n) => n + 1); });
    running.set(key, job);
    // `plan` is rebuilt on every render from the same documents; its id is what identifies it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, loading, done, online, me.id]);

  return {
    ...(receipt ? { receipt } : {}),
    ...(history?.climb ? { prevBest: history.climb.prevBest } : {}),
    view,
    loading: id !== null && loading,
    saveLater: () => { if (id) void db.merge<ViewDoc>(COLL.views, viewId(id, me.id), { later: true }); },
  };
}

export function useTallies(): Tallies {
  const { data } = useDoc<Partial<Tallies>>(COLL.tallies, TALLY_ID);
  return useMemo(() => talliesOf(data), [data]);
}

/** Games already finished on this phone whose shared count could not reach the server at the time. */
export function useCountRetry(due: readonly FinishPlan[]): void {
  const me = useMe();
  const { online } = useConnection();
  const { docs: counted, loading } = useCollection<Counted>(COLL.counted);
  const missing = useMemo(() => {
    const have = new Set(counted.map((d) => d.id));
    return due.filter((plan) => !have.has(plan.id)).slice(0, 5);
  }, [due, counted]);
  const key = missing.map((plan) => plan.id).join(' ');
  useEffect(() => {
    if (!online || loading || !key) return;
    let alive = true;
    void (async () => {
      await loadAll();
      for (const plan of missing) if (alive) await countGame(plan.id, plan.row, me.id);
    })().catch(later('counting a finished game'));
    return () => { alive = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, online, loading, me.id]);
}
