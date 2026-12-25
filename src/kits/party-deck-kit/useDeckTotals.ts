import { useMemo } from 'react';
import { useDocs, useRuntime } from './runtime';
import { bottleCounts } from './store/customStore';
import { CUSTOM, CYCLES, MARKS } from './store/keys';
import { countOurs } from './store/marksStore';
import { countFinished } from './store/seenStore';

/** The figures the Sandbar shows, over every deck of the Raft. */
export function useDeckTotals(): { decksCompleted: number; ours: number; bottlesWritten: number; bottlesForMe: number } {
  const { db, me, partner } = useRuntime();
  const cycles = useDocs(db, CYCLES);
  const marks = useDocs(db, MARKS);
  const custom = useDocs(db, CUSTOM);
  const meId = me?.id;
  const partnerId = partner?.id;
  return useMemo(() => {
    const { written, forMe } = bottleCounts(db, meId ?? '');
    return {
      decksCompleted: countFinished(db), ours: meId && partnerId ? countOurs(db, [meId, partnerId]) : 0,
      bottlesWritten: written, bottlesForMe: forMe,
    };
    // The three lists change identity exactly when one of their documents does.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, meId, partnerId, cycles, marks, custom]);
}
