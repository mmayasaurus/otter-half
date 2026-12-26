// Every hook of the kit except the versus link and the launch parser. Each one is a memo over live documents.
import { useCallback, useEffect, useMemo, useReducer, useRef } from 'react';
import { db, now, useCollection, useConnection, useDoc, useSession } from '@/core/sdk';
import { useToday } from '@/core/services';
import { getVariant } from './catalog';
import { SealedPairError } from './errors';
import { heldBack, holdTarget, isFresh, shownBest } from './logic/bests';
import type { BestDoc } from './logic/bests';
import { DEFAULT_COMFORT } from './logic/comfort';
import { openChallenges } from './logic/challenge';
import type { ChallengeDoc } from './logic/challenge';
import { dailyCollection, shoreline } from './logic/daily';
import type { DayDoc } from './logic/daily';
import { isBetter } from './logic/scores';
import { docKey, pairView, sealedId } from './logic/sealed';
import type { SealedData } from './logic/sealed';
import { isRaftDay, shiftDay } from './logic/seeds';
import { rivalryView } from './logic/rope';
import type { RivalryDoc } from './logic/rope';
import { useAvailableGames } from './store/available';
import { headerOf, readChallenge, viewOf } from './store/challenges';
import { levelIn, setLevel, setPings, wantsPings } from './store/comfort';
import type { ComfortDoc } from './store/comfort';
import { readDaily } from './store/daily';
import { clearDraft, draftKey, writeDraft } from './store/drafts';
import { bestGhostId, challengeGhostId } from './store/ghosts';
import type { GhostDoc } from './store/ghosts';
import { C, background, loadLocal } from './store/io';
import { ensureKit } from './store/kit';
import { readWeek } from './store/outcomes';
import { bestId, coopRecordId } from './store/runs';
import type { CoopRecordDoc } from './store/runs';
import { putSealed, putVoid } from './store/sealed';
import { sweepSoon } from './store/signal';
import type {
  ArcadeGameId, BestEntry, ChallengeView, ComfortLevel, DailyView, GhostBlob, KelpTugWeek, Rivalry, RunContext,
  RunDraft, SealedPair, ShorelineDay,
} from './types';

let wasOnline = false;

/** Starts the settle sweep and wakes it when the connection comes back. Every hook below calls it. */
export function useKit(): { meId: string | undefined; partnerId: string | undefined } {
  const { me, partner } = useSession();
  const { online } = useConnection();
  useEffect(() => {
    ensureKit();
  }, [me?.id, partner?.id]);
  useEffect(() => {
    if (online && !wasOnline) sweepSoon();
    wasOnline = online;
  }, [online]);
  return { meId: me?.id, partnerId: partner?.id };
}

// ---------------------------------------------------------------- comfort

export function useComfort(gameId: ArcadeGameId): [ComfortLevel, (next: ComfortLevel) => void] {
  const { meId } = useKit();
  const { data } = useDoc<ComfortDoc>(C.comfort, meId);
  const set = useCallback((next: ComfortLevel) => background('save comfort level', () => setLevel(gameId, next)), [gameId]);
  return [levelIn(data, gameId), set];
}

/** 'rolling' when unset or not paired. */
export function usePartnerComfort(gameId: ArcadeGameId): ComfortLevel {
  const { partnerId } = useKit();
  const { data } = useDoc<ComfortDoc>(C.comfort, partnerId);
  return partnerId ? levelIn(data, gameId) : DEFAULT_COMFORT;
}

/** "Tell me when my partner passes my best." */
export function useBeatPings(): [boolean, (on: boolean) => void] {
  const { meId } = useKit();
  const { data } = useDoc<ComfortDoc>(C.comfort, meId);
  const set = useCallback((on: boolean) => background('save ping setting', () => setPings(on)), []);
  return [wantsPings(data), set];
}

// ---------------------------------------------------------------- bests, rivalry, records

/** Is the partner's best the result of a dip I have not seen yet, sealed or waiting to be opened? Reading counts as sealed. */
function useHeld(best: Partial<BestDoc> | null | undefined): boolean {
  const { meId, partnerId } = useKit();
  const today = useToday();
  const hold = best?.hold;
  const target = useMemo(() => (hold ? holdTarget(hold) : undefined), [hold]);
  const key = hold ? docKey(hold) : '';
  const mine = useDoc<SealedData<unknown>>(C.sealed, hold && meId ? sealedId(key, meId) : null);
  const theirs = useDoc<SealedData<unknown>>(C.sealed, hold && partnerId ? sealedId(key, partnerId) : null);
  const header = useDoc<ChallengeDoc>(C.challenges, target?.kind === 'challenge' ? target.id : null);
  const raftDay = target?.kind === 'daily' ? target.raftDay : undefined;
  const pin = useDoc<DayDoc>(dailyCollection(raftDay ?? today), raftDay ?? null);
  if (!hold) return false;
  if (mine.loading || theirs.loading || header.loading || pin.loading) return true;
  return heldBack(hold, {
    pair: pairView(mine.doc, theirs.doc), reader: meId, today, now: now(), day: pin.data, duel: header.data,
  });
}

/**
 * Has this best only just been set, with its player still on the results screen? Looks again when `until` passes, so
 * it shows up after a few minutes even when that phone never says another word.
 */
function useIsFresh(best: Partial<BestDoc> | null | undefined): boolean {
  const [, look] = useReducer((n: number) => n + 1, 0);
  const until = best?.until ?? 0;
  useEffect(() => {
    const left = until - now();
    if (left <= 0) return undefined;
    const timer = setTimeout(look, left + 50);
    return () => clearTimeout(timer);
  }, [until]);
  return isFresh(best, now());
}

/** Mine is always my true best. The partner's waits with me until a sealed dip opens (`arcade-kit.bests`, `hold`). */
export function useBests(gameId: ArcadeGameId, variantId: string): { mine?: BestEntry; partner?: BestEntry; raft?: BestEntry } {
  const { meId, partnerId } = useKit();
  const mineDoc = useDoc<BestDoc>(C.bests, meId ? bestId(gameId, variantId, meId) : null).data;
  const theirDoc = useDoc<BestDoc>(C.bests, partnerId ? bestId(gameId, variantId, partnerId) : null).data;
  const held = useHeld(theirDoc);
  const fresh = useIsFresh(theirDoc);
  return useMemo(() => {
    const mine = meId ? shownBest(mineDoc, meId, false) : undefined;
    const partner = partnerId ? shownBest(theirDoc, partnerId, held, fresh ? 0 : Infinity) : undefined;
    const spec = getVariant(gameId, variantId).score;
    // An equal score belongs to whoever set it first.
    const mineLeads = !!mine && (!partner || isBetter(spec, mine.score, partner.score)
      || (mine.score === partner.score && mine.at <= partner.at));
    return { mine, partner, raft: mineLeads ? mine : partner };
  }, [mineDoc, theirDoc, held, fresh, meId, partnerId, gameId, variantId]);
}

export function useRivalry(gameId: ArcadeGameId): Rivalry {
  const { meId, partnerId } = useKit();
  const { docs } = useCollection<RivalryDoc>(C.rivalry);
  return useMemo(
    () => rivalryView((docId) => docs.find((d) => d.id === docId)?.data, gameId, meId ?? '', partnerId),
    [docs, gameId, meId, partnerId],
  );
}

export function useCoopRecord(gameId: ArcadeGameId, key: string): number | undefined {
  useKit();
  const { data } = useDoc<CoopRecordDoc>(C.coopRecords, coopRecordId(gameId, key));
  return typeof data?.value === 'number' ? data.value : undefined;
}

export function useKelpTug(): KelpTugWeek {
  const { meId, partnerId } = useKit();
  const today = useToday();
  const { docs } = useCollection(C.weeks);
  // eslint-disable-next-line react-hooks/exhaustive-deps -- docs and ids are what readWeek reads from the cache
  return useMemo(() => readWeek(today), [docs, today, meId, partnerId]);
}

// ---------------------------------------------------------------- sealed pairs

export function useSealedPair<T>(scope: string): SealedPair<T> {
  const { meId, partnerId } = useKit();
  const key = docKey(scope);
  const mine = useDoc<SealedData<T>>(C.sealed, meId ? sealedId(key, meId) : null).doc;
  const theirs = useDoc<SealedData<T>>(C.sealed, partnerId ? sealedId(key, partnerId) : null).doc;
  const put = useCallback(async (value: T): Promise<void> => {
    if (!partnerId) throw new SealedPairError('not-paired', 'A sealed pair needs a partner on the Raft');
    await loadLocal(C.sealed);
    await putSealed(scope, value);
  }, [scope, partnerId]);
  const forceOpen = useCallback(async (): Promise<void> => {
    await loadLocal(C.sealed);
    await putVoid(scope);
  }, [scope]);
  return useMemo(() => {
    const view = pairView<T>(mine, theirs);
    return { mine: view.mine, theirs: view.theirs, theirsIn: view.theirsIn, open: view.open, put, forceOpen };
  }, [mine, theirs, put, forceOpen]);
}

// ---------------------------------------------------------------- challenges

/** Loading is true only until the local cache has been read. */
export function useChallengeState(id: string | undefined): { view: ChallengeView | undefined; loading: boolean } {
  const { meId, partnerId } = useKit();
  const header = useDoc<ChallengeDoc>(C.challenges, id);
  const blind = header.data?.style === 'blind';
  const key = id ? docKey(`c.${id}`) : '';
  const sealed = useDoc(C.sealed, id && blind && meId ? sealedId(key, meId) : null);
  const sealedTheirs = useDoc(C.sealed, id && blind && partnerId ? sealedId(key, partnerId) : null);
  const entry = useDoc(C.entries, id && !blind && meId ? `${id}.${meId}` : null);
  const entryTheirs = useDoc(C.entries, id && !blind && partnerId ? `${id}.${partnerId}` : null);
  const loading = header.loading || sealed.loading || sealedTheirs.loading || entry.loading || entryTheirs.loading;
  const view = useMemo(
    () => (id && !loading ? readChallenge(id) : undefined),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the documents are what readChallenge reads from the cache
    [id, loading, header.doc, sealed.doc, sealedTheirs.doc, entry.doc, entryTheirs.doc, meId, partnerId],
  );
  return { view, loading };
}

export function useChallenge(id: string | undefined): ChallengeView | undefined {
  return useChallengeState(id).view;
}

/** Open ones plus closed ones I have not watched: unopened first, then my move, then the rest. */
export function useOpenChallenges(filter?: { gameId?: ArcadeGameId }): ChallengeView[] {
  const { meId, partnerId } = useKit();
  const headers = useCollection<ChallengeDoc>(C.challenges);
  const entries = useCollection(C.entries);
  const sealed = useCollection(C.sealed);
  const loading = headers.loading || entries.loading || sealed.loading;
  const gameId = filter?.gameId;
  return useMemo(() => {
    if (loading) return [];
    return openChallenges(headers.docs.flatMap((doc) => {
      const header = headerOf(doc);
      return header && (!gameId || header.data.gameId === gameId) ? [viewOf(header)] : [];
    }));
    // eslint-disable-next-line react-hooks/exhaustive-deps -- entries and sealed are read through viewOf
  }, [loading, headers.docs, entries.docs, sealed.docs, gameId, meId, partnerId]);
}

// ---------------------------------------------------------------- daily

export function useDailyState(raftDay?: string): { view: DailyView | undefined; loading: boolean } {
  const { meId, partnerId } = useKit();
  const today = useToday();
  const target = raftDay ?? today;
  const valid = isRaftDay(target);
  const wanted = valid ? target : today;
  const pin = useDoc<DayDoc>(dailyCollection(wanted), wanted);
  const before = useDoc<DayDoc>(dailyCollection(shiftDay(wanted, -1)), shiftDay(wanted, -1));
  const key = docKey(`d.${wanted}`);
  const mine = useDoc(C.sealed, meId ? sealedId(key, meId) : null);
  const theirs = useDoc(C.sealed, partnerId ? sealedId(key, partnerId) : null);
  const { games, loading: listing } = useAvailableGames();
  const loading = pin.loading || before.loading || mine.loading || theirs.loading || listing;
  const view = useMemo(
    () => (loading || !valid ? undefined : readDaily(wanted)),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- the documents are what readDaily reads from the cache
    [loading, valid, wanted, today, pin.doc, before.doc, mine.doc, theirs.doc, games, meId, partnerId],
  );
  return { view, loading };
}

/** Today's dip by default. Undefined while the cache is being read and when no daily-capable game is installed. */
export function useDaily(raftDay?: string): DailyView | undefined {
  return useDailyState(raftDay).view;
}

/** Days the two of you both dipped, newest first, back to the Raft's first year. No streaks and no gaps. */
export function useShoreline(limit = 30): ShorelineDay[] {
  useKit();
  const today = useToday();
  const { space } = useSession();
  const last = Number(today.slice(0, 4));
  const first = Math.min(last, space?.createdAt ? new Date(space.createdAt).getFullYear() : last);
  // One collection per year of the Raft's life, newest first.
  const years = useMemo(() => Array.from({ length: last - first + 1 }, (_, i) => dailyCollection(`${last - i}-01-01`)), [first, last]);
  const [version, bump] = useReducer((n: number) => n + 1, 0);
  useEffect(() => {
    const offs = years.map((coll) => db.subscribe(coll, bump));
    for (const coll of years) background(`load ${coll}`, () => loadLocal(coll).then(bump));
    return () => offs.forEach((off) => off());
  }, [years]);
  return useMemo(
    () => shoreline(years.map((coll) => db.list<DayDoc>(coll)), limit),
    // eslint-disable-next-line react-hooks/exhaustive-deps -- `version` stands for the documents read from the cache
    [years, limit, version],
  );
}

// ---------------------------------------------------------------- ghosts and drafts

export function useGhost(
  gameId: ArcadeGameId, variantId: string, whose: 'partner-best' | 'my-best' | { challengeId: string }, rulesVersion?: number,
): GhostBlob | undefined {
  const { meId, partnerId } = useKit();
  const challengeId = typeof whose === 'object' ? whose.challengeId : undefined;
  const challenge = useChallenge(challengeId);
  let docId: string | null = null;
  if (challengeId) {
    // Their challenge ghost is part of the pace a chaser may see; in a blind duel it stays hidden until the close.
    const visible = !!challenge && (challenge.status !== 'open' || (challenge.style === 'chase' && challenge.role === 'answerer'));
    if (visible && partnerId) docId = challengeGhostId(challengeId, partnerId);
  } else {
    const owner = whose === 'my-best' ? meId : partnerId;
    if (owner) docId = bestGhostId(gameId, variantId, owner);
  }
  const { data } = useDoc<GhostDoc>(C.ghosts, docId);
  // Their best ghost swims out the score of a sealed dip, so it waits for the pair to open as well.
  const theirBest = useDoc<BestDoc>(C.bests, whose === 'partner-best' && partnerId ? bestId(gameId, variantId, partnerId) : null);
  const fresh = useIsFresh(theirBest.data);
  const held = useHeld(theirBest.data) || fresh || theirBest.loading;
  return useMemo(() => {
    if (held || !data || data.v !== 1 || (rulesVersion !== undefined && data.rulesVersion !== rulesVersion)) return undefined;
    return { v: 1, seed: data.seed, rulesVersion: data.rulesVersion, score: data.score, inputs: data.inputs };
  }, [data, held, rulesVersion]);
}

const DRAFT_EVERY_MS = 1500;

/**
 * Keeps an unfinished sealed run (daily or challenge) so it can be picked up again. Saves are coalesced to one every
 * 1.5 s and flushed when the screen goes away; submitRun clears the draft. Free runs have no draft.
 */
export function useRunDraft(context: RunContext): {
  draft?: RunDraft; save(d: { elapsedMs: number; blob: string }): void; clear(): void;
} {
  const { meId } = useKit();
  const key = draftKey(context);
  const { data } = useDoc<RunDraft>(C.drafts, key && meId ? `${key}.${meId}` : null);
  const latest = useRef(context);
  useEffect(() => {
    latest.current = context;
  });
  const state = useRef<{ waiting?: { elapsedMs: number; blob: string }; timer?: ReturnType<typeof setTimeout>; at: number }>({ at: 0 });

  const flush = useCallback(() => {
    const s = state.current;
    if (s.timer) clearTimeout(s.timer);
    s.timer = undefined;
    const next = s.waiting;
    s.waiting = undefined;
    if (!next) return;
    s.at = Date.now();
    const target = latest.current;
    background('save run draft', () => writeDraft(target, next));
  }, []);
  const save = useCallback((d: { elapsedMs: number; blob: string }) => {
    const s = state.current;
    s.waiting = d;
    s.timer ??= setTimeout(flush, Math.max(0, DRAFT_EVERY_MS - (Date.now() - s.at)));
  }, [flush]);
  const clear = useCallback(() => {
    const s = state.current;
    if (s.timer) clearTimeout(s.timer);
    s.timer = undefined;
    s.waiting = undefined;
    const target = latest.current;
    background('clear run draft', async () => {
      await loadLocal(C.drafts);
      await clearDraft(target);
    });
  }, []);
  useEffect(() => {
    const hide = (): void => {
      if (document.visibilityState === 'hidden') flush();
    };
    document.addEventListener('visibilitychange', hide);
    return () => {
      document.removeEventListener('visibilitychange', hide);
      flush();
    };
  }, [key, flush]);
  return useMemo(() => ({ draft: data, save, clear }), [data, save, clear]);
}
