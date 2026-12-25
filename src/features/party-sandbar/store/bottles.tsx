// Bottle tallies (spec 5.3): one probe per slot, and what the doors and the stash read from them.
import { useEffect, useMemo } from 'react';
import { BOTTLE_SLOTS, useCustomCards, type BottleSlot } from '@/kits/party-deck-kit';
import { useAvailableGames } from '@/kits/party-play-kit';
import type { BottleFeed } from '../model/types';
import { ProbeBoundary, useSandbarStore, useSnapshot } from './store';

/** Trivia Tides has no deck that deals its bottles yet, and nobody should write one that drifts for ever. */
export const HIDDEN_SLOTS: ReadonlySet<string> = new Set(['party-trivia.about-us']);
const SLOTS = BOTTLE_SLOTS.filter((s) => !HIDDEN_SLOTS.has(s.deckId));

function BottleProbe({ slot }: { slot: BottleSlot }) {
  const store = useSandbarStore();
  const { mine, partnerWaiting } = useCustomCards(slot.deckId);
  useEffect(() => {
    const mineFound = mine.filter((c) => c.dealtAt !== undefined).length;
    store.setBottles({ deckId: slot.deckId, moduleId: slot.moduleId, mineFound, mineWaiting: mine.length - mineFound, partnerWaiting });
  }, [store, slot, mine, partnerWaiting]);
  return null;
}

export function BottleProbes() {
  return SLOTS.map((slot) => (
    <ProbeBoundary key={slot.deckId} what={slot.deckId}><BottleProbe slot={slot} /></ProbeBoundary>
  ));
}

export function useAvailableSlots(): BottleSlot[] {
  const games = useAvailableGames();
  return useMemo(() => SLOTS.filter((s) => games.some((g) => g.id === s.moduleId)), [games]);
}

export function useBottleFeeds(): Record<string, BottleFeed> {
  return useSnapshot().bottles;
}

/** Across the slots whose game is here. The partner's side is one number, with nothing attached to it. */
export function useBottleTotals(): { mineWaiting: number; partnerWaiting: number } {
  const bottles = useBottleFeeds();
  const slots = useAvailableSlots();
  return useMemo(() => slots.reduce((sum, s) => ({
    mineWaiting: sum.mineWaiting + (bottles[s.deckId]?.mineWaiting ?? 0),
    partnerWaiting: sum.partnerWaiting + (bottles[s.deckId]?.partnerWaiting ?? 0),
  }), { mineWaiting: 0, partnerWaiting: 0 }), [slots, bottles]);
}
