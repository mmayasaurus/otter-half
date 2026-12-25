// Tide days, tides together and the "we" totals (spec 4.3). Nothing here says what a partner did today.
import { useMemo } from 'react';
import { useSession } from '@/core/sdk';
import { useToday as useDayKey } from '@/core/services';
import { COLL } from './constants';
import { useEngine, useLists } from './hooks';
import { marks, nights, pearlDoc } from './store';
import type { CoveTotals, DayMark, LocalDay, MemberId, TidesView } from './types';

/** Pure: my tide days, the distinct days either of us showed up, and whether I did today. */
export function tidesFrom(all: readonly DayMark[], me: MemberId, today: LocalDay): TidesView {
  const live = all.filter((m) => m.n >= 1);
  const mine = live.filter((m) => m.by === me);
  return { mine: mine.length, together: new Set(live.map((m) => m.day)).size, todayMine: mine.some((m) => m.day === today) };
}
export const tideDaysOf = (me: MemberId): number => marks().reduce((n, m) => n + (m.by === me && m.n >= 1 ? 1 : 0), 0);

export function useTides(): TidesView {
  useEngine();
  const today = useDayKey();
  const lists = useLists([COLL.days]);
  const meId = useSession().me?.id ?? '';
  return useMemo(() => tidesFrom(marks(), meId, today), [meId, today, lists]);
}

export function useCoveTotals(): CoveTotals {
  useEngine();
  const today = useDayKey();
  const lists = useLists([COLL.days, COLL.raft, COLL.nights]);
  const meId = useSession().me?.id ?? '';
  return useMemo(() => ({
    tidesTogether: tidesFrom(marks(), meId, today).together,
    pearlsFromHalves: pearlDoc()?.made ?? 0,
    nightsRafted: nights().filter((n) => Object.keys(n.holds).length >= 2).length,
  }), [meId, today, lists]);
}
