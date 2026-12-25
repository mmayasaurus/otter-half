// A shared pool: its document, its log, the board replayed from both, and what happens when it ends.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { db, newId, now, useCollection, useConnection, useDoc, useMe, usePartner, usePresence } from '@/core/sdk';
import type { Doc, Json, Member } from '@/core/sdk';
import { notify } from '@/core/services';
import { link } from '@/core/nav';
import type { RewardGrant } from '@/kits/arcade-kit';
import { boardFor, generatePoolSliced } from '../logic/layout';
import { unpackBits } from '../logic/grid';
import { isPoolMove, openedShare, replayStored, sinceSeen, tideMs, type LoggedMove, type PoolMove, type Replayed } from '../logic/log';
import { poolName } from '../logic/names';
import { newPool, ouchCount, poolStatus, type PoolState, type PoolStatus } from '../logic/pool';
import { OUCH_LIMIT, RULES_VERSION, SIZE_NAMES, SPECS, cellCount, isPoolSize, type PoolSize } from '../logic/spec';
import { GAME, POOLS, SEEN, logOf, type PoolDoc, type SeenDoc } from './docs';
import { claimPool, drainPool, poolOpenKey, settlePool } from './settlePool';

const NO_MOVES: LoggedMove[] = [];

export function isPoolDoc(d: unknown): d is PoolDoc {
  const p = d as Partial<PoolDoc> | null;
  return !!p && isPoolSize(p.size) && typeof p.seed === 'number' && typeof p.first === 'number' && typeof p.gen === 'number';
}

/** The final board from the snapshot a finished pool keeps. */
function finalState(pool: PoolDoc): PoolState {
  const spec = SPECS[pool.size];
  const { layout, counts } = boardFor(spec, pool.seed, pool.first, pool.gen);
  const state = newPool(spec, layout, counts);
  state.open = unpackBits(pool.done?.open, cellCount(spec));
  for (const c of pool.done?.ouchCells ?? []) if (c >= 0 && c < state.ouch.length) state.ouch[c] = 1;
  return state;
}

export interface PoolBoardData {
  state: PoolState;
  status: PoolStatus;
  board: Replayed | null;
  moves: readonly LoggedMove[];
  loading: boolean;
}

/** The board of one pool, live. Finished pools are drawn from their snapshot and ignore late moves. */
export function usePoolBoard(id: string, pool: PoolDoc): PoolBoardData {
  const me = useMe();
  const { docs, loading } = useCollection<PoolMove>(logOf(id));
  const { size, seed, first, gen } = pool;
  const { done } = pool;
  const moves = useMemo(
    () => (done ? NO_MOVES : docs.flatMap((d): LoggedMove[] => (isPoolMove(d.data) ? [{ id: d.id, by: d.createdBy === me.id ? 1 : 2, move: d.data }] : []))),
    [docs, done, me.id],
  );
  return useMemo(() => {
    if (done) {
      const state = finalState({ v: 1, rulesVersion: RULES_VERSION, size, seed, first, gen, startedAt: 0, done });
      return { state, status: done.outcome === 'cleared' ? 'cleared' as const : 'washed' as const, board: null, moves, loading: false };
    }
    const board = replayStored(SPECS[size], { seed, first, gen }, moves);
    return { state: board.state, status: poolStatus(board.state, OUCH_LIMIT), board, moves, loading };
  }, [moves, loading, done, size, seed, first, gen]);
}

/** Fills a new pool: finds a fair layout, then writes the pool and its first dip. Works offline. */
export async function fillPool(size: PoolSize, seed: number, first: number, me: Member, partnerHere: boolean, hasPartner: boolean): Promise<string> {
  const { gen } = await generatePoolSliced(SPECS[size], seed, first, {
    clock: () => performance.now(),
    pause: () => new Promise((done) => requestAnimationFrame(() => done())),
  });
  const id = newId();
  const at = now();
  const pool: PoolDoc = { v: 1, rulesVersion: RULES_VERSION, size, seed, first, gen, startedAt: at };
  const move: PoolMove = { t: 'd', c: [first], at };
  await db.set(POOLS, id, pool as unknown as Json);
  await db.add(logOf(id), move as unknown as Json);
  if (hasPartner && !partnerHere) {
    void notify.partner({
      feature: GAME, kind: 'info', title: `${me.name} filled a tide pool`, body: `${SIZE_NAMES[size]} “${poolName(seed)}” is open. Hop in whenever.`,
      link: link(GAME, `/pool/${id}`), key: poolOpenKey(id),
    }).catch(() => undefined);
  }
  return id;
}

/** Where my partner is, as far as this game cares. */
export function usePoolPresence(): { inPool: string | null; inGame: boolean } {
  const { online, at, state } = usePresence();
  const pool = online && state && typeof state === 'object' ? (state as Record<string, unknown>).uhPool : null;
  return { inPool: typeof pool === 'string' ? pool : null, inGame: online && !!at?.startsWith(link(GAME, '/').replace(/\/$/, '')) };
}

export interface SharedPool extends PoolBoardData {
  doc: Doc<PoolDoc>;
  pool: PoolDoc;
  name: string;
  /** What my partner did since my last visit; null until it is known, and after it has been shown once. */
  away: { cells: number[]; kelp: number } | null;
  /** What this phone was just granted for the pool. */
  granted: RewardGrant[];
  share: { mine: number; theirs: number };
  tide: number;
  ouches: number;
  append(move: { t: 'd'; c: number[] } | { t: 'k'; c: number; on: boolean }): void;
  drain(): Promise<'mine' | 'taken' | 'offline'>;
}

const settling = new Set<string>();

export function useSharedPool(doc: Doc<PoolDoc>): SharedPool {
  const { id, data: pool } = doc;
  const me = useMe();
  const partner = usePartner();
  const { online, syncing, pendingWrites } = useConnection();
  const { inPool } = usePoolPresence();
  const data = usePoolBoard(id, pool);
  const { board, moves, status, loading } = data;
  const old = pool.rulesVersion !== RULES_VERSION;

  const latest = useRef({ doc, status, inPool });
  useEffect(() => {
    latest.current = { doc, status, inPool };
  });
  const append = useCallback<SharedPool['append']>((move) => {
    const { doc: d, status: s } = latest.current;
    if (d.data.done || s !== 'open' || d.data.rulesVersion !== RULES_VERSION) return;
    void db.add(logOf(d.id), { ...move, at: now() } as unknown as Json).catch(() => undefined);
  }, []);

  // ---- while you were away ----
  const seenId = `${me.id}.${id}`;
  const seen = useDoc<SeenDoc>(SEEN, seenId);
  const [away, setAway] = useState<SharedPool['away']>(null);
  const greeted = useRef<string | null>(null);
  const settledIn = !loading && !seen.loading && !syncing;
  useEffect(() => {
    if (!board || !settledIn || greeted.current === id || moves.length === 0) return;
    greeted.current = id;
    const news = sinceSeen(board, moves, seen.data?.last ?? '', 2);
    if (news.cells.length + news.kelp > 0) setAway(news);
  }, [board, moves, settledIn, id, seen.data]);

  const shown = useRef('');
  useEffect(() => {
    if (board && greeted.current === id && board.last > shown.current) shown.current = board.last;
  }, [board, id, away]);
  useEffect(() => {
    shown.current = '';
    const remember = (): void => {
      const last = shown.current;
      if (!last || latest.current.doc.data.done || db.get<SeenDoc>(SEEN, seenId)?.data.last === last) return;
      void db.set(SEEN, seenId, { last }, { private: true }).catch(() => undefined);
    };
    const timer = setInterval(remember, 10_000);
    return () => {
      clearInterval(timer);
      remember();
    };
  }, [seenId]);

  // ---- the ending ----
  const [granted, setGranted] = useState<RewardGrant[]>([]);
  useEffect(() => {
    if (old || pool.done || status === 'open' || !board || loading) return;
    // Only a phone that has everything may call the ending: an offline merge can still change it.
    if (!online || syncing || pendingWrites > 0 || doc.pending || settling.has(id)) return;
    settling.add(id);
    void settlePool({ doc, board, moves, outcome: status, me, partner, partnerHere: latest.current.inPool === id })
      .catch((error: unknown) => console.warn('urchin hunt: settling a pool failed', error))
      .finally(() => settling.delete(id));
  }, [old, pool.done, status, board, loading, online, syncing, pendingWrites, doc, id, moves, me, partner]);
  useEffect(() => {
    if (!pool.done || !online) return undefined;
    let live = true;
    claimPool(id, pool, me.id).then((g) => live && setGranted(g), () => undefined);
    return () => {
      live = false;
    };
  }, [pool, online, id, me.id]);

  const drain = useCallback(() => drainPool(latest.current.doc, me.id), [me.id]);
  const share = useMemo(() => {
    if (pool.done) return { mine: pool.done.opened[me.id] ?? 0, theirs: Object.entries(pool.done.opened).reduce((n, [who, k]) => (who === me.id ? n : n + k), 0) };
    const [mine, theirs] = openedShare(data.state);
    return { mine, theirs };
  }, [pool.done, data.state, me.id]);

  return {
    ...data, doc, pool, name: poolName(pool.seed), away, granted, share,
    tide: pool.done?.tideMs ?? tideMs(moves), ouches: pool.done?.ouches ?? ouchCount(data.state), append, drain,
  };
}

export interface PoolList {
  loading: boolean;
  open: Doc<PoolDoc>[];
  finished: Doc<PoolDoc>[];
}

/** How far back the list looks for a finished pool whose Shells I have not picked up yet. */
const CLAIM_LOOKBACK = 12;

export function usePools(): PoolList {
  const me = useMe();
  const { online } = useConnection();
  const { docs, loading } = useCollection<PoolDoc>(POOLS);
  // A pool my partner finished without me still owes me my share, even if I never open it again.
  useEffect(() => {
    if (loading || !online) return;
    const ended = docs.filter((d) => isPoolDoc(d.data) && d.data.done?.outcome === 'cleared').sort((a, b) => b.data.done!.at - a.data.done!.at);
    for (const d of ended.slice(0, CLAIM_LOOKBACK)) {
      claimPool(d.id, d.data, me.id).catch((error: unknown) => console.warn('urchin hunt: picking up a share failed', error));
    }
  }, [docs, loading, online, me.id]);
  return useMemo(() => {
    const good = docs.filter((d) => isPoolDoc(d.data));
    return {
      loading,
      open: good.filter((d) => !d.data.done),
      finished: good.filter((d) => d.data.done && d.data.done.outcome !== 'drained').sort((a, b) => b.data.done!.at - a.data.done!.at).slice(0, 5),
    };
  }, [docs, loading]);
}
