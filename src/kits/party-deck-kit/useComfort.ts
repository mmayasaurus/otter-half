import { useMemo } from 'react';
import { useDocs, useReconciler, useRuntime } from './runtime';
import { FENCES, readMyFences, setAvoid, setFence } from './store/fenceStore';
import type { Comfort } from './types';

/** My own comfort choices, and how warm cards may get. Nothing here says anything about the partner's choices. */
export function useComfort(): Comfort {
  const rt = useRuntime();
  const { db, space, me, consent } = rt;
  useReconciler(rt);
  const docs = useDocs(db, FENCES);
  const meId = me?.id ?? '';
  const spaceId = space?.id ?? '';
  // `docs` changes identity exactly when a fences document does.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const my = useMemo(() => readMyFences(db, meId), [db, meId, docs]);
  return useMemo(() => {
    const self = { spaceId, me: meId };
    const signedIn = spaceId !== '' && meId !== '';
    return {
      myFences: my.topics,
      setFence: async (topic, on) => { if (signedIn) await setFence(db, self, topic, on); },
      myAvoids: my.avoids,
      setAvoid: async (need, on) => { if (signedIn) await setAvoid(db, self, need, on); },
      mySwitches: consent.mine,
      setSwitch: (tier, on) => consent.set(tier, on),
      heatCap: consent.heatCap,
    };
  }, [db, spaceId, meId, my, consent]);
}
