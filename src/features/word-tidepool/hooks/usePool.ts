// Clear the Pool: the shared net, claims (one winner per word), the dive clock, and closing.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ConflictError, db, now, OfflineError, useCollection, useConnection, useDoc, useMe, usePartner, usePresence } from '@/core/sdk';
import { link } from '@/core/nav';
import { notify } from '@/core/services';
import { TRACE_SCORE, useDictionary } from '@/kits/word-kit';
import { usePuzzle, wordMoment } from '@/kits/word-duo-kit';
import { useCalmMode, useWordToast } from '@/kits/word-play-kit';
import { COLL, DIP_SAVE_MS, DIVE_MS, ID, LOCAL, noticeKey, POOL_LIFE_MS } from '../config';
import { fill, TOAST } from '../data/copy';
import { makeBoard, solveBoard } from '../logic/boards';
import { coopScore, isCleared, poolFinal, spentOf, starText } from '../logic/coop';
import { dimmedCells, wordCellMask } from '../logic/trace';
import type { BoardPayload, CloseReason, DipDoc, FoundDoc, PoolDoc, RecordsDoc } from '../logic/types';
import { dipIsOver } from '../logic/views';
import { boardOpts, claimReport, extra, isReported, poolBoardKey, saveRecords } from './boards';
import { readPending, writeLocal } from './local';

const dipId = (poolId: string, member: string): string => `${poolId}.${member}`;
const BATCH = 100;

/** Closes a pool once; whoever is first writes the final tally and tidies the word documents away. */
export async function closePool(poolId: string, reason: CloseReason, by: string, to: string | null, partnerAway: boolean): Promise<void> {
  const coll = COLL.found(poolId);
  await db.load(coll);
  const found = db.list<FoundDoc>(coll).map((d) => d.data).filter(Boolean);
  let mine = false;
  const doc = await db.update<PoolDoc>(COLL.pools, poolId, (cur) => {
    mine = cur !== undefined && cur.status === 'open';
    if (!cur || !mine) return cur;
    return { ...cur, status: 'closed', closedAt: now(), closedBy: by, reason, final: poolFinal(found, cur.max, reason === 'cleared') };
  });
  if (!mine || !doc?.data.final) return;
  const { stars } = doc.data.final;
  for (const id of to ? [by, to] : [by]) await extra('clearing the invitation', () => notify.clear(noticeKey('coop', poolId, id)));
  if (to) {
    if (partnerAway) {
      await extra('the closing notice', () => notify.partner({
        feature: ID, kind: 'info', title: `Pool closed: ${starText(stars)}`, body: `${doc.data.name}: see the whole haul.`,
        link: link(ID, `/coop/${poolId}/result`), key: noticeKey('coopdone', poolId, to),
      }));
    }
  }
  await extra('tidying the net', async () => {
    for (let i = 0; i < found.length; i += BATCH) {
      await db.batch(found.slice(i, i + BATCH).map((f) => ({ op: 'del' as const, coll, id: f.w })));
    }
  });
}

export function usePool(poolId: string) {
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const presence = usePresence();
  const toast = useWordToast();
  const { dict } = useDictionary();
  const { data: pool, loading } = useDoc<PoolDoc>(COLL.pools, poolId);
  const { docs, loading: foundLoading } = useCollection<FoundDoc>(COLL.found(poolId));
  const mineDip = useDoc<DipDoc>(COLL.dips, dipId(poolId, me.id));
  const theirDip = useDoc<DipDoc>(COLL.dips, partner ? dipId(poolId, partner.id) : null).data;
  const handle = usePuzzle<BoardPayload>(ID, poolBoardKey(poolId), (seed) => makeBoard(dict!, seed, pool!.board), {
    ...boardOpts('coop', dict), enabled: dict !== null && pool !== undefined,
  });
  const board = handle.puzzle?.payload ?? null;

  /** Words on their way to the server, and words waiting for a connection. */
  const [claiming, setClaiming] = useState<FoundDoc[]>([]);
  const [pending, setPending] = useState<string[]>([]);
  useEffect(() => {
    let live = true;
    void readPending(poolId).then((words) => live && setPending((p) => [...new Set([...p, ...words])]));
    return () => {
      live = false;
    };
  }, [poolId]);
  const keepPending = useCallback((change: (old: string[]) => string[]) => {
    setPending((old) => {
      const next = change(old);
      void writeLocal(LOCAL.pending(poolId), next);
      return next;
    });
  }, [poolId]);

  const net = useMemo<FoundDoc[]>(() => {
    const stored = docs.filter((d) => d.data).map((d) => d.data).sort((a, b) => a.at - b.at);
    const known = new Set(stored.map((f) => f.w));
    const extraWords = [...claiming, ...pending.map((w): FoundDoc => ({ w, by: me.id, at: Infinity, pts: TRACE_SCORE(w.length) }))];
    for (const f of extraWords) {
      if (known.has(f.w)) continue;
      known.add(f.w);
      stored.push(f);
    }
    return stored;
  }, [docs, claiming, pending, me.id]);
  const words = useMemo(() => new Set(net.map((f) => f.w)), [net]);

  const solution = useMemo(() => (dict && board ? solveBoard(dict, board) : null), [dict, board]);
  const masks = useMemo(() => new Map(board && solution ? solution.common.map((w) => [w, wordCellMask(board, w)] as const) : []), [board, solution]);
  const dimmed = useMemo(() => (board ? dimmedCells(board.cells.length, masks, words) : []), [board, masks, words]);

  const claim = useCallback(async (word: string): Promise<void> => {
    const doc: FoundDoc = { w: word, by: me.id, at: now(), pts: TRACE_SCORE(word.length) };
    setClaiming((c) => [...c, doc]);
    try {
      await db.set<FoundDoc>(COLL.found(poolId), word, doc, { ifRev: 0 });
      keepPending((p) => p.filter((w) => w !== word));
    } catch (err) {
      if (!(err instanceof ConflictError)) {
        // Offline, or a hiccup on the way: the catch stays on this phone until it can be netted.
        keepPending((p) => (p.includes(word) ? p : [...p, word]));
        toast.say('rule', TOAST.pendingClaim, { silent: true });
        if (!(err instanceof OfflineError)) throw err;
      } else {
        keepPending((p) => p.filter((w) => w !== word));
        // My other device, or a retry that had in fact arrived, is not somebody else's catch.
        if (db.get<FoundDoc>(COLL.found(poolId), word)?.data?.by !== me.id) toast.say('repeat', fill(TOAST.netted, { partner: partner?.name ?? 'Your partner' }));
      }
    } finally {
      setClaiming((c) => c.filter((f) => f.w !== word));
    }
  }, [poolId, me.id, partner?.name, keepPending, toast]);

  const retrying = useRef(false);
  const waiting = useRef(pending);
  useEffect(() => {
    waiting.current = pending;
  }, [pending]);
  const open = pool?.status === 'open';
  useEffect(() => {
    if (!online || !open || pending.length === 0 || retrying.current) return;
    retrying.current = true;
    void (async () => {
      // Each word once per round of trying, including the ones that join while it runs.
      const tried = new Set<string>();
      const untried = (): string | undefined => waiting.current.find((w) => !tried.has(w));
      for (let word = untried(); word !== undefined; word = untried()) {
        const next = word;
        tried.add(next);
        await extra('netting a word', () => claim(next));
      }
      retrying.current = false;
    })();
  }, [online, open, pending, claim]);

  const place = presence.state.tidepool as { at?: string; id?: string } | null | undefined;
  /** Looking at this pool at all: in the water, or reading its result. */
  const partnerWatching = presence.online && place?.id === poolId;
  const partnerHere = partnerWatching && place?.at === 'coop';
  const close = useCallback((reason: CloseReason) => closePool(poolId, reason, me.id, partner?.id ?? null, !partnerWatching), [poolId, partnerWatching, me.id, partner?.id]);

  // The pool closes by itself: at once when it is empty, or when both of us have surfaced.
  const settled = open && !foundLoading && docs.length > 0;
  const cleared = Boolean(settled && solution && isCleared(solution.common, new Set(docs.map((d) => d.id))));
  const bothDone = open && dipIsOver(mineDip.data) && dipIsOver(theirDip);
  const ending: CloseReason | null = cleared ? 'cleared' : bothDone ? 'both-done' : null;
  useEffect(() => {
    if (ending && online) void extra('closing the pool', () => close(ending));
  }, [ending, online, close]);

  const saveDip = useCallback((patch: Partial<DipDoc>) =>
    db.merge<DipDoc>(COLL.dips, dipId(poolId, me.id), { pool: poolId, member: me.id, lastAt: now(), ...patch }), [poolId, me.id]);

  return {
    me, partner, partnerHere, online, pool, board, handle, dict, solution, dimmed, net, words, score: coopScore(net), pending,
    myDip: mineDip.data, theirDip, loading: loading || mineDip.loading, claim, close, saveDip,
  };
}
export type PoolView = ReturnType<typeof usePool>;

/** Runs only while the pool is on screen and in the foreground. Saves every five seconds and on the way out. */
export function useDive(view: PoolView, active: boolean): { leftMs: number | null; calm: boolean } {
  const [calmMode] = useCalmMode();
  const calm = view.myDip?.calm === true || calmMode;
  const { saveDip } = view;
  const stored = view.myDip?.spentMs;
  const spent = useRef(spentOf(stored));
  const [, show] = useState(0);
  useEffect(() => {
    spent.current = spentOf(spent.current, stored);
    show(spent.current);
  }, [stored]);

  const running = active && !calm;
  useEffect(() => {
    if (!running) return;
    let last = now();
    let saved = spent.current;
    const count = (): void => {
      const at = now();
      spent.current = spentOf(spent.current + Math.max(0, at - last));
      last = at;
      show(spent.current);
    };
    const save = (): void => {
      if (spent.current === saved) return;
      saved = spent.current;
      void extra('saving the dive', () => saveDip({ spentMs: spent.current, ...(spent.current >= DIVE_MS ? { done: true } : {}) }));
    };
    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      count();
      if (spent.current - saved >= DIP_SAVE_MS || spent.current >= DIVE_MS) save();
    }, 500);
    const onVisibility = (): void => {
      if (document.visibilityState === 'visible') last = now();
      else {
        count();
        save();
      }
    };
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(timer);
      document.removeEventListener('visibilitychange', onVisibility);
      if (document.visibilityState === 'visible') count();
      save();
    };
  }, [running, saveDip]);
  return { leftMs: calm ? null : DIVE_MS - spent.current, calm };
}

export const isExpired = (pool: PoolDoc, at: number): boolean => pool.status === 'open' && at - pool.createdAt >= POOL_LIFE_MS;

/** My phone's own rewards, stats and records for a closed pool, once. */
export async function reportPool(poolId: string, pool: PoolDoc, meId: string, partnerId: string | null): Promise<void> {
  const { final } = pool;
  const mine = final?.by[meId];
  if (!final || !mine || mine.count === 0) return;
  if (isReported(COLL.dips, dipId(poolId, meId))) return;
  const bothSwam = partnerId !== null && (final.by[partnerId]?.count ?? 0) > 0;
  // A clear pays the pair, so stars earned by one of us alone are reported without an outcome.
  const outcome = final.stars === 0 ? 'miss' : bothSwam ? 'clear' : undefined;
  await wordMoment(ID, { type: 'finished', ref: poolId, mode: 'coop', ...(outcome ? { outcome } : {}), score: final.score });
  if (final.pct > 0) await wordMoment(ID, { type: 'best', key: `coop-pct-${pool.board}`, value: final.pct, higherIsBetter: true });
  if (final.stars === 3 || final.cleared) {
    await wordMoment(ID, { type: 'milestone', key: `coop:${poolId}`, feedText: `cleared ${pool.name} together ${starText(final.stars)}`, link: link(ID, `/coop/${poolId}/result`), icon: '🌊', together: true });
  }
  if (!(await claimReport(COLL.dips, dipId(poolId, meId)))) return;
  const seat = final.members.indexOf(meId);
  const words = final.words.filter(([, who]) => who === seat).map(([w]) => w);
  const old = db.get<RecordsDoc>(COLL.records, meId)?.data?.coopPct?.[pool.board] ?? 0;
  await extra('saving records', () => saveRecords(meId, pool.board, words, null, final.pct > old ? { coopPct: { [pool.board]: final.pct } } : {}));
}
