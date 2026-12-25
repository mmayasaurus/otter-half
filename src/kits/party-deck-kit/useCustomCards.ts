import { useMemo } from 'react';
import { bottleSlot } from './bottleSlots';
import { definedMaxLen } from './defineDeck';
import { useDocs, useRuntime } from './runtime';
import { addBottle, bottleShelf, removeBottle, updateBottle } from './store/customStore';
import { CUSTOM } from './store/keys';
import { DeckLoadError } from './store/packStore';
import type { CustomCard } from './types';

/** Bottles of one deck: mine in full, the partner's as a count until they have been dealt. */
export function useCustomCards(deckId: string): {
  mine: CustomCard[]; partnerWaiting: number; shared: CustomCard[];
  add(text: string, opts?: { sealed?: boolean; extra?: Record<string, string>; tags?: CustomCard['tags'] }): Promise<void>;
  update(id: string, text: string, extra?: Record<string, string>): Promise<void>;
  remove(id: string): Promise<void>;
} {
  const { db, me, now, newId } = useRuntime();
  const docs = useDocs(db, CUSTOM);
  const meId = me?.id ?? '';
  // `docs` changes identity exactly when a bottle does.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const shelf = useMemo(() => bottleShelf(db, deckId, meId), [db, deckId, meId, docs]);
  return useMemo(() => {
    const slot = bottleSlot(deckId);
    const deckMax = definedMaxLen(deckId);
    return {
      ...shelf,
      async add(text, opts) {
        if (!meId) throw new DeckLoadError('Bottles need a signed-in member');
        await addBottle(db, { id: newId(), deckId, me: meId, now: now(), slot, deckMax, text, ...opts });
      },
      update: (id, text, extra) => updateBottle(db, { deckId, id, me: meId, slot, deckMax, text, extra }),
      remove: (id) => removeBottle(db, deckId, id, meId),
    };
  }, [db, deckId, meId, now, newId, shelf]);
}
