// "I am standing at the tideline": tells the partner's lobby that a live round is about to start. Nothing lasting.
import { useEffect } from 'react';
import { setPresence, usePresence } from '@/core/sdk';

export function useWaitingHere(roundId: string): void {
  useEffect(() => {
    setPresence({ flotsam: { at: 'live', id: roundId } });
    return () => setPresence({ flotsam: null });
  }, [roundId]);
}

/** The live round the partner is waiting in right now. */
export function usePartnerWaiting(): string | null {
  const { online, state } = usePresence();
  const place = state.flotsam as { at?: unknown; id?: unknown } | null | undefined;
  return online && place?.at === 'live' && typeof place.id === 'string' ? place.id : null;
}
