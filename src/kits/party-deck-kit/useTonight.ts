import { useMemo } from 'react';
import { UNSET_TONIGHT, effectiveTonight, type TonightDoc } from './logic/tonight';
import { useDocs, useRuntime, useTonightLapse } from './runtime';
import { FACTS_ID, RAFT, TONIGHT_ID } from './store/keys';
import { clearTonight, factsOf, setFacts, setTonight, type FactsDoc } from './store/raftStore';
import type { RaftFacts, Tonight } from './types';

/** Together or apart, and in what mood. Shared by both, and forgotten after eight hours. */
export function useTonight(): { tonight: Tonight; isSet: boolean;
  set(patch: Partial<Omit<Tonight, 'setAt'>>): Promise<void>; clear(): Promise<void> } {
  const { db, now } = useRuntime();
  const doc = useDocs<TonightDoc>(db, RAFT).find((d) => d.id === TONIGHT_ID)?.data;
  const lapse = useTonightLapse(db, now);
  return useMemo(() => {
    const tonight = effectiveTonight(doc, now());
    return {
      tonight: tonight ?? UNSET_TONIGHT, isSet: tonight !== null,
      set: (patch) => setTonight(db, patch, now()), clear: () => clearTonight(db),
    };
    // `lapse` ticks when the stored value runs out.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [db, now, doc, lapse]);
}

/** Two shared facts that only widen which cards can be dealt. */
export function useRaftFacts(): { facts: RaftFacts; set(patch: Partial<RaftFacts>): Promise<void> } {
  const { db } = useRuntime();
  const doc = useDocs<FactsDoc>(db, RAFT).find((d) => d.id === FACTS_ID)?.data;
  return useMemo(() => ({ facts: factsOf(doc), set: (patch) => setFacts(db, patch) }), [db, doc]);
}
