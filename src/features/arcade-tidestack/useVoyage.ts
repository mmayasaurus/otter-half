// The current voyage as a hook: the newest well, my draft for this very turn, and what can be done with them.

import { useCallback, useEffect, useMemo } from 'react';
import { ConflictError, db, useCollection, useDoc, type Doc } from '@/core/sdk';
import { newSeed } from '@/kits/arcade-kit';
import { DRAFTS, WELLS, firstDoc, readWell, type CoopAction, type CoopState, type WellDoc } from './coop';
import { passTurn, watchDeparture } from './departure';
import { RULES_VERSION } from './rules';
import {
  claimStages, draftFor, draftIdOf, newestVoyages, quiet, voyageNumber, type PassOutcome, type StoredDraft,
} from './voyage';

export interface Voyage {
  loading: boolean;
  doc: Doc<WellDoc> | undefined;
  /** Null when the document is from other rules or cannot be read. */
  state: CoopState | null;
  /** My saved actions for this very turn. */
  draft: readonly CoopAction[];
  /** The turn was passed while offline and waits for a connection. */
  leaving: boolean;
  setSail(): Promise<void>;
  save(actions: readonly CoopAction[]): void;
  pass(actions: readonly CoopAction[]): Promise<PassOutcome>;
}

const NONE: readonly CoopAction[] = [];

export function useVoyage(me: { id: string; name: string }, partnerId: string): Voyage {
  const { docs, loading } = useCollection<WellDoc>(WELLS);
  const recent = useMemo(() => newestVoyages(docs, 2), [docs]);
  const doc = recent.length > 0 ? recent[0] : undefined;
  useEffect(() => {
    // A pass that is still on its way may yet be refused; only a confirmed one is worth Shells.
    for (const d of recent) if (!d.pending && d.data.rulesVersion === RULES_VERSION) void claimStages(d.id, d.data);
  }, [recent]);
  const draftId = draftIdOf(me.id);
  const { data: stored, loading: draftLoading } = useDoc<StoredDraft>(DRAFTS, draftId);
  const state = useMemo(() => readWell(doc?.data), [doc?.data]);
  const mine = doc?.data.status === 'sailing' && doc.data.turn === me.id;

  const kept = useMemo(
    () => (doc && state && mine ? draftFor(stored, doc.id, doc.rev, state) : null), [doc, state, mine, stored],
  );
  const waiting = stored?.leaving === true;
  useEffect(() => {
    if (waiting) watchDeparture();
  }, [waiting]);
  // A draft for another turn has nothing to give back. One that is leaving is settled by the watch.
  const stale = !!stored && !waiting && !!doc && !loading && !draftLoading && mine && state !== null && kept === null && !doc.pending;
  useEffect(() => {
    if (stale) void db.del(DRAFTS, draftId).catch(quiet('clearing an old draft'));
  }, [stale, draftId]);

  const setSail = useCallback(async () => {
    const n = voyageNumber(doc?.id ?? '') + 1;
    try {
      await db.set<WellDoc>(WELLS, `voyage-${n}`, firstDoc(newSeed(), me.id), { ifRev: 0 });
    } catch (error) {
      // The partner set sail at the same moment: theirs is the voyage, and it is already on its way here.
      if (!(error instanceof ConflictError)) throw error;
    }
  }, [doc?.id, me.id]);

  const save = useCallback((actions: readonly CoopAction[]) => {
    if (!doc) return;
    void db.set<StoredDraft>(DRAFTS, draftId, { wellId: doc.id, baseRev: doc.rev, actions: [...actions] }, { private: true })
      .catch(quiet('saving the draft'));
  }, [doc, draftId]);

  const { id: myId, name: myName } = me;
  const pass = useCallback((actions: readonly CoopAction[]): Promise<PassOutcome> => {
    if (!doc) return Promise.resolve({ kind: 'busy' });
    return passTurn({ doc, actions, me: { id: myId, name: myName }, partnerId });
  }, [doc, myId, myName, partnerId]);

  return {
    loading: loading || (mine && draftLoading), doc, state, draft: kept ?? NONE, leaving: kept !== null && waiting, setSail, save, pass,
  };
}
