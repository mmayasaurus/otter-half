// The reef as this viewer may see it: nothing returned to the sea, nothing from a reveal still to be watched.
import { useMemo } from 'react';
import { now, useCollection } from '@/core/sdk';
import { useModuleSessions } from '@/kits/party-play-kit';
import type { ReefColors } from './components/Coral';
import { reefTotals, visibleCoral } from './reef';
import type { CoralRow, ReefTotals } from './reef';
import { COLL, MODULE_ID } from './types';
import type { KyCoral } from './types';
import { usePair } from './useRound';

/** Rounds whose bubbles popped on this phone since the app was opened, so the reef can show them growing. */
const watchedHere = new Map<string, number>();
export const justWatched: ReadonlyMap<string, number> = watchedHere;
export const noteWatched = (sessionId: string): void => { watchedHere.set(sessionId, now()); };

export function useReef(): { loading: boolean; all: CoralRow[]; rows: CoralRow[]; totals: ReefTotals; unwatched: ReadonlySet<string>; oldest?: string; colors: ReefColors } {
  const { docs, loading } = useCollection<KyCoral>(COLL.coral);
  const { toReveal } = useModuleSessions(MODULE_ID);
  const { members, mine, partner } = usePair();
  return useMemo(() => {
    const all = docs.flatMap((d) => (d.data ? [{ id: d.id, c: d.data }] : []));
    const unwatched = new Set(toReveal.map((s) => s.id));
    const rows = visibleCoral(all, unwatched);
    const colorOf = (id: string): string | undefined => (id === mine.id ? mine.color : partner?.color);
    return {
      loading, all, rows, totals: reefTotals(rows), unwatched, oldest: toReveal[0]?.id,
      colors: { left: colorOf(members[0]), right: colorOf(members[1]) },
    };
  }, [docs, loading, toReveal, members, mine, partner]);
}
