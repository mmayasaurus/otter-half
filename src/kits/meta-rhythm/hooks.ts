// React hooks over the store. Every hook returns usable values while loading, solo and signed out.
import { useCallback, useEffect, useMemo, useSyncExternalStore } from 'react';
import { useUnlock } from '@/core/rewards';
import { awayNow, setAshore } from './ashore';
import { dayLabel, localDay, subscribeDay } from './clock';
import { RHYTHM } from './config';
import { addDays, dayKeyAt } from './daykey';
import { daysOfIsoWeek, isoWeekOf } from './isoweek';
import { ashoreLength, chartDays, nextMilestone, nextTideMark, tierFor, weekPoints } from './marks';
import { padView } from './paw';
import { isLive, isPartnerHolding, subscribePawLive } from './pawlive';
import { pendingHolds, pressPaw } from './pawhold';
import { currentPace, setPace } from './pace';
import { crew } from './platform';
import { dayRecords, marksFor } from './records';
import { dayDoc, getVersion, isLoading, loadTallies, pawState, raftState, subscribe, weekDoc, zoneOf, zonesDiffer } from './store';
import { bumpTally, readTally } from './tally';
import type { TallyWho } from './tally';
import { isTucked, tuckIn } from './tuck';
import type {
  AshoreView, DayKey, DayMark, DayRecord, GentleTally, MemberId, Pace, PawHoldView, TideChartView, TideGoalView, TuckedInView,
} from './types';

/** Re-render when any document of the kit changes. */
export const useVersion = (): number => useSyncExternalStore(subscribe, getVersion, getVersion);

/** My day label; re-renders at 04:00 and when my zone changes. */
export function useLocalDay(): DayKey {
  return useSyncExternalStore(subscribeDay, dayLabel, dayLabel);
}

export function useTideChart(): TideChartView {
  const version = useVersion();
  const today = useLocalDay();
  return useMemo(() => {
    void version;
    const c = crew();
    const first = c ? dayKeyAt(c.createdAt, zoneOf()) : null;
    const { togetherDays } = raftState();
    return {
      days: chartDays(today, dayDoc, c?.members ?? [], first),
      togetherDays,
      nextMilestone: nextMilestone(togetherDays),
      loading: isLoading(),
    };
  }, [version, today]);
}
export const useTogetherDays = (): number => {
  useVersion();
  return raftState().togetherDays;
};
export function useDayRecords(from: DayKey, to: DayKey): DayRecord[] {
  const version = useVersion();
  return useMemo(() => (void version, dayRecords(from, to)), [version, from, to]);
}
export function useMarksFor(days: readonly DayKey[]): DayMark[] {
  const version = useVersion();
  const key = days.join(' ');
  return useMemo(() => (void version, marksFor(key ? key.split(' ') : [])), [version, key]);
}
export function useZonesDiffer(): boolean {
  useVersion();
  return zonesDiffer();
}

/** The pad's full view; the public hook leaves out what only the pad itself draws. */
export function usePadView() {
  const version = useVersion();
  const today = useLocalDay();
  return useMemo(() => {
    void version;
    const c = crew();
    const state = pawState();
    const pendingDays = pendingHolds().map((p) => p.day);
    return {
      ...padView(state, {
        me: c?.me ?? '', partner: c?.partner ?? null, today, pendingDays,
        lastMetDay: state.last ? dayKeyAt(state.last.at, zoneOf()) : null,
      }),
      pending: pendingDays.length > 0,
    };
  }, [version, today]);
}
export function usePawHold(): PawHoldView {
  const view = usePadView();
  const partnerHolding = useSyncExternalStore(subscribePawLive, isPartnerHolding, () => false);
  const live = useSyncExternalStore(subscribePawLive, isLive, () => false);
  return useMemo(
    () => ({
      mine: view.mine, theirs: view.theirs, complete: view.complete, state: view.state, canPress: view.canPress,
      metToday: view.metToday, pending: view.pending, holds: view.holds, live, partnerHolding, press: pressPaw,
    }),
    [view, live, partnerHolding],
  );
}

export function useTideGoal(week?: string): TideGoalView {
  const version = useVersion();
  const today = useLocalDay();
  const { open } = useUnlock(RHYTHM.tide.unlockId);
  const id = week ?? isoWeekOf(today);
  return useMemo(() => {
    void version;
    const days = daysOfIsoWeek(id);
    const stored = weekDoc(id);
    const points = Math.max(weekPoints(id, dayDoc, crew()?.members ?? []), stored?.points ?? 0);
    return {
      week: id, points, tiers: RHYTHM.tide.tiers, open, next: nextTideMark(points),
      reached: Math.max(tierFor(points), open ? (stored?.reached ?? 0) : 0) as 0 | 1 | 2 | 3,
      range: { from: days[0]!, to: days[6]! },
    };
  }, [version, id, open]);
}

const nobody = async (): Promise<void> => {};
export function useAshore(memberId?: MemberId): AshoreView {
  const version = useVersion();
  const today = useLocalDay();
  return useMemo(() => {
    void version;
    const me = crew()?.me;
    const id = memberId ?? me;
    const away = id ? awayNow(id) : null;
    const set = id !== undefined && id === me ? setAshore : nobody;
    if (!away) return { ashore: false, set };
    return {
      ashore: true, from: away.from, until: away.until, backOn: addDays(away.until, 1),
      length: ashoreLength(away.until, id === me ? today : localDay(id)), set,
    };
  }, [version, today, memberId]);
}

export function usePace(): [Pace, (p: Pace) => void] {
  useVersion();
  return [currentPace(), setPace];
}

export function useTuckedIn(): TuckedInView {
  const version = useVersion();
  const today = useLocalDay();
  return useMemo(() => {
    void version;
    void today;
    const c = crew();
    const mine = c ? isTucked(c.me) : false;
    const theirs = c?.partner ? isTucked(c.partner) : false;
    return { tuckedIn: mine, partnerTuckedIn: theirs, bothTuckedIn: mine && theirs, tuckIn };
  }, [version, today]);
}

export function useTally(scope: string, who: TallyWho = 'raft'): GentleTally {
  const version = useVersion();
  const today = useLocalDay();
  useEffect(() => void loadTallies(), [scope, version]);
  const bump = useCallback((n?: number) => bumpTally(scope, who, n), [scope, who]);
  return useMemo(() => {
    void version;
    void today;
    return { ...readTally(scope, who), bump };
  }, [version, today, scope, who, bump]);
}
