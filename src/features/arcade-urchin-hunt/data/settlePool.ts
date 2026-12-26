// The one-time ending of a shared pool: whichever phone wins the compare-and-set runs the shared effects.
// What belongs to one member (their Shells, their stats) is claimed by their own phone, once per key.
import { ConflictError, OfflineError, db, now } from '@/core/sdk';
import type { Doc, Json, Member } from '@/core/sdk';
import { activity, notify, stats } from '@/core/services';
import { link } from '@/core/nav';
import { formatDuration } from '@/core/ui';
import { recordOutcome, rewardMoment, submitCoopRecord } from '@/kits/arcade-kit';
import type { RewardGrant } from '@/kits/arcade-kit';
import { cellsOf, packBits } from '../logic/grid';
import { lastMoveAt, openedShare, tideMs, type LoggedMove, type Replayed } from '../logic/log';
import { poolName } from '../logic/names';
import { ouchCount } from '../logic/pool';
import { SIZE_NAMES } from '../logic/spec';
import { GAME, POOLS, SEEN, logOf, type PoolDoc, type PoolDone } from './docs';

export const poolOpenKey = (id: string): string => `${GAME}:pool-open:${id}`;
export const poolDoneKey = (id: string): string => `${GAME}:pool-done:${id}`;
const BATCH = 100;

async function dropLog(poolId: string, meId: string): Promise<void> {
  const coll = logOf(poolId);
  await db.load(coll);
  const ids = db.list(coll).map((d) => d.id);
  for (let i = 0; i < ids.length; i += BATCH) {
    await db.batch(ids.slice(i, i + BATCH).map((id) => ({ op: 'del' as const, coll, id })));
  }
  await db.load(SEEN);
  if (db.get(SEEN, `${meId}.${poolId}`)) await db.del(SEEN, `${meId}.${poolId}`);
}

async function finish(doc: Doc<PoolDoc>, done: PoolDone): Promise<'mine' | 'taken' | 'offline'> {
  try {
    await db.merge(POOLS, doc.id, { done: done as unknown as Json }, { ifRev: doc.rev });
    return 'mine';
  } catch (error) {
    if (error instanceof ConflictError) return 'taken';
    if (error instanceof OfflineError) return 'offline';
    throw error;
  }
}

/** Once per phone and session; the grants themselves are once per key and member for good. */
const claimed = new Map<string, Promise<RewardGrant[]>>();

/** My own share of a cleared pool we both worked on. Safe to call whenever the finished pool is on screen. */
export function claimPool(poolId: string, pool: PoolDoc, meId: string): Promise<RewardGrant[]> {
  const { done } = pool;
  if (done?.outcome !== 'cleared' || !done.both) return Promise.resolve([]);
  const key = `${meId}:${poolId}`;
  let run = claimed.get(key);
  if (!run) {
    run = (async () => {
      await stats.record(GAME, { result: 'done', vs: 'partner', mode: `pool-${pool.size}`, key: `pool:${poolId}:${meId}` });
      return rewardMoment('coop.win', { gameId: GAME, key: `${GAME}:pool:${poolId}` });
    })();
    claimed.set(key, run);
    run.catch(() => claimed.delete(key));
  }
  return run;
}

export async function settlePool(o: {
  doc: Doc<PoolDoc>;
  board: Replayed;
  moves: readonly LoggedMove[];
  outcome: 'cleared' | 'washed';
  me: Member;
  partner: Member | null;
  partnerHere: boolean;
}): Promise<'mine' | 'taken' | 'offline'> {
  const { doc, board, moves, outcome, me, partner } = o;
  const pool = doc.data;
  const [mine, theirs] = openedShare(board.state);
  const time = tideMs(moves);
  const both = mine > 0 && theirs > 0 && partner !== null;
  const done: PoolDone = {
    outcome, at: lastMoveAt(moves), tideMs: time, ouches: ouchCount(board.state), both,
    opened: { [me.id]: mine, ...(partner ? { [partner.id]: theirs } : {}) },
    open: packBits(board.state.open), ouchCells: cellsOf(board.state.ouch),
  };
  const won = await finish(doc, done);
  if (won !== 'mine') return won;

  const name = poolName(pool.seed);
  const size = SIZE_NAMES[pool.size];
  const to = link(GAME, `/pool/${doc.id}`);
  let jointBest = false;
  if (outcome === 'cleared' && both) {
    jointBest = (await submitCoopRecord(GAME, `pool-${pool.size}`, time, 'lower')).record;
    await claimPool(doc.id, { ...pool, done }, me.id);
    if (pool.size === 'l') await rewardMoment('coop.milestone', { gameId: GAME, key: 'first-clear-l' });
    await recordOutcome({ gameId: GAME, kind: 'coop', key: `${GAME}:pool:${doc.id}` });
    await activity.post({
      feature: GAME, icon: '🌊', together: true, link: to, key: `${GAME}:pool:${doc.id}`,
      text: `cleared the ${size} “${name}” together in ${formatDuration(time, 'clock')}${jointBest ? ', a new joint best' : ''}`,
    });
  } else if (outcome === 'cleared') await rewardMoment('run.first-of-day', { gameId: GAME });

  if (partner && !o.partnerHere) {
    await notify.partner({
      feature: GAME, kind: 'info', link: to, key: poolDoneKey(doc.id),
      ...(outcome === 'cleared'
        ? { title: `“${name}” is clear!`, body: `The ${size} took ${formatDuration(time, 'clock')} on the tide clock.` }
        : { title: `The tide came in on “${name}”.`, body: 'A fresh pool is one dip away.' }),
    });
  }
  await notify.clear(poolOpenKey(doc.id));
  if (jointBest) await db.merge(POOLS, doc.id, { done: { jointBest: true } });
  await dropLog(doc.id, me.id);
  return 'mine';
}

export async function drainPool(doc: Doc<PoolDoc>, meId: string): Promise<'mine' | 'taken' | 'offline'> {
  const won = await finish(doc, { outcome: 'drained', at: now(), tideMs: 0, ouches: 0, opened: {}, both: false, open: '', ouchCells: [] });
  if (won === 'mine') {
    void notify.clear(poolOpenKey(doc.id)).catch(() => undefined);
    void dropLog(doc.id, meId).catch(() => undefined);
  }
  return won;
}
