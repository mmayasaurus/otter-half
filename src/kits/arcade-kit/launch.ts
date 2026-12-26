// Deep links (spec 3.4, 4.14): the only place in the arcade that reads the query string.
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useSearch } from 'wouter';
import { go, link } from '@/core/nav';
import { useToday } from '@/core/services';
import { useChallengeState, useDailyState } from './hooks';
import { isRaftDay } from './logic/seeds';
import { noteRules } from './store/signal';
import type { ArcadeGameId, ArcadeLaunch, ChallengeView, DailyView } from './types';

const LOADING_LIMIT_MS = 3000;

export type LaunchTarget =
  | { kind: 'lobby' }
  | { kind: 'mode' | 'match' | 'daily' | 'challenge'; value: string };

/** Pure. Priority when several are present: challenge, daily, match, mode. */
export function parseLaunch(search: string, today: string): LaunchTarget {
  const params = new URLSearchParams(search);
  for (const kind of ['challenge', 'daily', 'match', 'mode'] as const) {
    const value = params.get(kind)?.trim();
    if (!value) continue;
    if (kind === 'daily' && !(isRaftDay(value) && value <= today)) continue; // no such day, or not yet
    return { kind, value };
  }
  return { kind: 'lobby' };
}

type ChallengeState = Extract<ArcadeLaunch, { kind: 'challenge' }>['state'];
type DailyState = Extract<ArcadeLaunch, { kind: 'daily' }>['state'];

/** Pure. The view may be replaced: a stale open challenge reads as drifted before the server has confirmed it. */
export function challengeLaunch(
  view: ChallengeView | undefined, gameId: string, rulesVersion: number, stillLoading: boolean,
): { state: ChallengeState; challenge?: ChallengeView } {
  if (!view) return { state: stillLoading ? 'loading' : 'not-found' };
  if (view.gameId !== gameId) return { state: 'not-found' };
  if (view.status !== 'open') return { state: 'closed', challenge: view };
  if (view.rulesVersion > rulesVersion) return { state: 'update-needed', challenge: view };
  if (view.rulesVersion < rulesVersion) {
    return {
      state: 'closed',
      challenge: { ...view, status: 'drifted', closeReason: 'version', attemptsLeft: 0, canPlay: false },
    };
  }
  if (view.canPlay) return { state: 'play', challenge: view };
  if (view.style === 'chase' && view.role === 'answerer' && !view.theirsIn) return { state: 'waiting-for-pace', challenge: view };
  return { state: 'done', challenge: view };
}

export function dailyLaunch(daily: DailyView, gameId: string): DailyState {
  if (daily.mine) return 'done';
  if (daily.closed) return 'past';
  if (daily.gameId !== gameId) return 'other-game';
  return daily.canPlay ? 'play' : 'past';
}

/** Parses ?challenge= ?daily= ?match= ?mode= once, in one place, and applies the rules-version check. */
export function useArcadeLaunch(gameId: ArcadeGameId, rulesVersion: number): ArcadeLaunch {
  const search = useSearch();
  const today = useToday();
  const target = useMemo(() => parseLaunch(search, today), [search, today]);
  const challengeId = target.kind === 'challenge' ? target.value : undefined;
  const raftDay = target.kind === 'daily' ? target.value : undefined;
  const challenge = useChallengeState(challengeId);
  const daily = useDailyState(raftDay);

  useEffect(() => {
    noteRules(gameId, rulesVersion);
  }, [gameId, rulesVersion]);

  // A brand-new device shows an empty cache for a moment: give the header three seconds to arrive.
  const [gaveUpOn, setGaveUpOn] = useState<string>();
  useEffect(() => {
    if (!challengeId || challenge.view) return undefined;
    const timer = setTimeout(() => setGaveUpOn(challengeId), LOADING_LIMIT_MS);
    return () => clearTimeout(timer);
  }, [challengeId, challenge.view]);

  const clear = useCallback(() => go(link(gameId, '/'), { replace: true }), [gameId]);

  return useMemo<ArcadeLaunch>(() => {
    switch (target.kind) {
      case 'mode': return { kind: 'mode', modeId: target.value, clear };
      case 'match': return { kind: 'match', matchId: target.value, clear };
      case 'daily': return daily.view
        ? { kind: 'daily', daily: daily.view, state: dailyLaunch(daily.view, gameId), clear }
        : { kind: 'lobby', clear };
      case 'challenge': return {
        kind: 'challenge', clear,
        ...challengeLaunch(challenge.view, gameId, rulesVersion, gaveUpOn !== challengeId),
      };
      default: return { kind: 'lobby', clear };
    }
  }, [target, daily.view, challenge.view, gameId, rulesVersion, gaveUpOn, challengeId, clear]);
}
