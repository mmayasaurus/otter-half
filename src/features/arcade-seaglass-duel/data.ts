// What this device remembers, and the documents this module owns (spec 5).
import { useCallback, useEffect } from 'react';
import { getPref, setPref, usePref } from '@/core/prefs';
import { db, now, useCollection, useMe } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { useMatches } from '@/core/match';
import type { MatchDoc } from '@/core/match/game';
import { recordOutcome, useOpenChallenges, type ChallengeView } from '@/kits/arcade-kit';
import { GAME_ID } from './rules/constants';
import { passGame } from './rules/game';
import { ropeOutcome } from './rules/opener';
import { logsToPublish, rememberRun, type LocalRun, type TideLogDoc } from './rules/tideLog';

const PREFS = {
  /** [match id, last turn watched here], newest first. */
  seen: `${GAME_ID}.seen`,
  dealt: `${GAME_ID}.dealt`,
  roped: `${GAME_ID}.roped`,
  runs: `${GAME_ID}.runs`,
} as const;
const MATCHES_KEPT = 12;
const ROPED_KEPT = 30;
const NONE: never[] = [];

export const TIDES = `${GAME_ID}.tides`;

const listOf = <T,>(key: string): T[] => {
  const value = getPref<T[]>(key, NONE);
  return Array.isArray(value) ? value : [];
};
const remember = (key: string, id: string, keep: number): void => {
  const list = listOf<string>(key);
  if (!list.includes(id)) setPref(key, [id, ...list].slice(0, keep));
};

export const seenTurn = (matchId: string): number => listOf<[string, number]>(PREFS.seen).find(([id]) => id === matchId)?.[1] ?? 0;
export function markSeen(matchId: string, turn: number): void {
  if (seenTurn(matchId) >= turn) return;
  setPref(PREFS.seen, [[matchId, turn], ...listOf<[string, number]>(PREFS.seen).filter(([id]) => id !== matchId)].slice(0, MATCHES_KEPT));
}

export const wasDealt = (matchId: string): boolean => listOf<string>(PREFS.dealt).includes(matchId);
export const markDealt = (matchId: string): void => remember(PREFS.dealt, matchId, MATCHES_KEPT);

export const saveRun = (run: LocalRun): void => setPref(PREFS.runs, rememberRun(listOf<LocalRun>(PREFS.runs), run));

/** The member setting "Replay partner's turn". */
export const useReplays = (): [boolean, (on: boolean) => Promise<void>] => useMySetting<boolean>(`${GAME_ID}.replays`, true);

// ---------------------------------------------------------------- the weekly rope

const busy = new Set<string>();

/** Ties this board's knot, once per device; arcade-kit makes it once per couple. */
export function tieKnot(matchId: string, match: MatchDoc): void {
  if (busy.has(matchId) || listOf<string>(PREFS.roped).includes(matchId)) return;
  const outcome = ropeOutcome(matchId, match, now());
  if (!outcome) return;
  busy.add(matchId);
  recordOutcome(outcome).then(
    () => remember(PREFS.roped, matchId, ROPED_KEPT),
    (err: unknown) => console.warn('[tug of tides] the rope will hear about this board next time', err),
  ).finally(() => busy.delete(matchId));
}

/** So the rope moves even when only one of the two ever opens the finished board. */
export function useRopeSweep(): void {
  const { finished } = useMatches(passGame);
  useEffect(() => { for (const view of finished) tieKnot(view.id, view.data); }, [finished]);
}

// ---------------------------------------------------------------- Same Tide move logs

export function useTides(): ReadonlyArray<{ id: string; data: TideLogDoc }> {
  return useCollection<TideLogDoc>(TIDES).docs;
}

/** Stores the logs of my dips as soon as they belong to a challenge. `extra`: challenges the open list may no longer hold. */
export function usePublishLogs(extra: ReadonlyArray<ChallengeView | undefined>): void {
  const me = useMe();
  const open = useOpenChallenges({ gameId: GAME_ID });
  const { docs, loading } = useCollection<TideLogDoc>(TIDES);
  const [runs] = usePref<LocalRun[]>(PREFS.runs, NONE);
  const more = extra.filter((view): view is ChallengeView => view?.gameId === GAME_ID);
  const signature = more.map((view) => `${view.id}:${view.mine?.score ?? ''}`).join();
  const publish = useCallback(() => {
    for (const { id, data } of logsToPublish([...open, ...more], Array.isArray(runs) ? runs : NONE, docs, me.id)) {
      db.set(TIDES, id, data).catch((err: unknown) => console.warn('[tug of tides] a move log is still waiting', err));
    }
    // `signature` stands for `more`, which is a new array every time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, signature, runs, docs, me.id]);
  useEffect(() => { if (!loading) publish(); }, [loading, publish]);
}
