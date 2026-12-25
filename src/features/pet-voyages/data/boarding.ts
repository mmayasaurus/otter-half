// The four ways into a boat as one hook: it gathers what `board` needs and says kindly what went wrong.
import { useCallback, useMemo, useState } from 'react';
import { haptics } from '@/core/fx';
import { now, useMe } from '@/core/sdk';
import { confirmDialog, toast } from '@/core/ui';
import { useCoveSettings, useTides, useWhereabouts } from '@/kits/pet-cove-kit';
import type { PlaceContext } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import type { BoardChoice } from '../logic/boarding';
import type { VoyageId } from '../types';
import { board } from './actions';
import type { BoardResult } from './actions';
import { speed } from './dev';
import { useBerths, useOtters, useTellPartner } from './store';

const WHY = { gone: COPY.toastGone, offline: COPY.toastOffline, warmth: COPY.toastWarmth, busy: COPY.toastBusy };

export function useBoarding(): { busy: boolean; run: (choice: BoardChoice) => Promise<BoardResult | null>; ride: (id: VoyageId) => Promise<BoardResult | null> } {
  const [busy, setBusy] = useState(false);
  const [{ hemisphere }] = useCoveSettings();
  const [tellPartner] = useTellPartner();
  const otters = useOtters();
  const me = useMe()?.id;
  const otter = otters.named(me);
  const run = useCallback(async (choice: BoardChoice) => {
    setBusy(true);
    try {
      const result = await board(choice, { hemisphere, speed: speed(), tellPartner, otterName: otter.name });
      if (!result.ok) {
        haptics.error();
        toast(result.why === 'away' ? fill(COPY.toastAway, otter) : WHY[result.why], { icon: '⛵', key: 'pet-voyages:board' });
      } else if (result.how === 'merge') toast(COPY.sameTide, { icon: '🛶', key: 'pet-voyages:board' });
      return result;
    } catch (e) {
      console.warn('[pet-voyages] boarding failed', e);
      toast(COPY.toastSnag, { icon: '⛵', key: 'pet-voyages:board' });
      return null;
    } finally {
      setBusy(false);
    }
  }, [hemisphere, tellPartner, otter]);
  const ride = useCallback(async (id: VoyageId) => {
    const yes = await confirmDialog({ title: COPY.rideTitle, body: fill(COPY.rideBody, otter), confirmLabel: COPY.ride, cancelLabel: COPY.later });
    return yes ? run({ kind: 'ride', voyageId: id }) : null;
  }, [run, otter]);
  return { busy, run, ride };
}

/** The unlock context of the places, for my otter. */
export function usePlaceContext(at: number): PlaceContext {
  const [{ hemisphere, seasonsOn }] = useCoveSettings();
  const tides = useTides().together;
  const stage = useOtters().mine?.stage ?? 'fluff';
  return useMemo(() => ({ stages: [stage], coupleTides: tides, at: new Date(at), hemisphere, seasonsOn }), [stage, tides, at, hemisphere, seasonsOn]);
}

/** My otter is out: on a voyage of ours, or on the Cove's own short first paddle. */
export function useMyOut(at: number): { voyageId: VoyageId | null; until: number; label: string } | null {
  const { mine } = useBerths(at);
  const where = useWhereabouts(useMe()?.id ?? '');
  if (mine) return { voyageId: mine.voyageId, until: mine.returnsAt, label: '' };
  return where.state === 'voyage' && where.until > now() ? { voyageId: null, until: where.until, label: where.label } : null;
}
