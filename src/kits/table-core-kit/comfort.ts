// Comfort settings as hooks (spec 4.17); the pure part is comfort.logic.ts.
import { useCallback, useMemo } from 'react';
import { useStats } from '@/core/services';
import { resolveComfort } from './comfort.logic';
import { getPort, useMyId, usePortCollection } from './port';
import type { TablePort } from './port';
import type { Comfort, MemberId, ModuleId } from './types';

export const COMFORT = 'table-core-kit.comfort';
const LEARNING_PLAYS = 3;

/** A member's comfort as stored, or the defaults. Shared, so either phone can read both. */
export const comfortOf = (port: TablePort, member: MemberId | undefined): Comfort =>
  resolveComfort(member ? port.get(COMFORT, member)?.data : undefined);

/** My comfort settings and a setter that shows the change at once, offline too. */
export function useComfort(): [Comfort, (patch: Partial<Comfort>) => void] {
  const port = getPort();
  const me = useMyId();
  const { docs } = usePortCollection<unknown>(COMFORT);
  const raw = me ? docs.find((d) => d.id === me)?.data : undefined;
  const comfort = useMemo(() => resolveComfort(raw), [raw]);
  const update = useCallback(
    (patch: Partial<Comfort>) => {
      const id = port.me()?.id;
      if (!id) return;
      port.merge(COMFORT, id, patch).catch((err: unknown) => console.error('[table] could not save comfort settings', err));
    },
    [port],
  );
  return [comfort, update];
}

/** Should this game show learner hints to me? 'auto' means during my first three plays. */
export function useLearnerHints(game: ModuleId): boolean {
  const [{ learnerHints }] = useComfort();
  const plays = useStats(game).me.plays;
  return learnerHints === 'on' || (learnerHints === 'auto' && plays < LEARNING_PLAYS);
}
