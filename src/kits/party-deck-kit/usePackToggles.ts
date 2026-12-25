import { useMemo } from 'react';
import { packsOnFrom } from './logic/eligible';
import { useDocs, useRuntime } from './runtime';
import { RAFT, packsId } from './store/keys';
import { setPackToggle, type PackToggleDoc } from './store/raftStore';
import type { Deck } from './types';

/** Which packs of a deck are switched on, defaults included. Whether one is in play also depends on its unlock
 *  and on the heat cap. */
export function usePackToggles(deck: Deck<unknown>): {
  on: ReadonlySet<string>; toggle(packId: string, on: boolean): Promise<void> } {
  const { db } = useRuntime();
  const { id, packs } = deck.def;
  const stored = useDocs<PackToggleDoc>(db, RAFT).find((d) => d.id === packsId(id))?.data?.on;
  return useMemo(() => ({
    on: packsOnFrom(packs, stored),
    toggle: (packId, on) => setPackToggle(db, id, packId, on),
  }), [db, id, packs, stored]);
}
