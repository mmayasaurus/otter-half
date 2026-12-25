// Tells the partner's phone where in the Tidepool I am. Used for small touches only, never for anything lasting.
import { useEffect } from 'react';
import { setPresence, usePresence } from '@/core/sdk';

export type Place = 'live' | 'coop' | 'play';

export function useHere(at: Place, id: string): void {
  useEffect(() => {
    setPresence({ tidepool: { at, id } });
    return () => setPresence({ tidepool: null });
  }, [at, id]);
}

export function usePartnerPlace(): { at: string; id: string } | null {
  const { online, state } = usePresence();
  const place = state.tidepool as { at?: unknown; id?: unknown } | null | undefined;
  return online && place && typeof place.at === 'string' && typeof place.id === 'string' ? { at: place.at, id: place.id } : null;
}
