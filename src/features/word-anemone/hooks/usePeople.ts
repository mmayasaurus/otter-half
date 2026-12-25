// Who is here: names for ids, and whether the partner is on the same ring right now.
import { useCallback, useEffect } from 'react';
import { setPresence, useMe, usePartner, usePresence } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import type { MemberId } from '../types';

export interface People {
  me: Member;
  partner: Member | null;
  nameOf(id: MemberId): string;
}

export function usePeople(): People {
  const me = useMe();
  const partner = usePartner();
  const nameOf = useCallback((id: MemberId) => (id === me.id ? me.name : id === partner?.id ? partner.name : 'Someone'), [me, partner]);
  return { me, partner, nameOf };
}

/** Publishes "I am on this ring" while the screen is visible, and answers the same about the partner. */
export function useRingPresence(ringKey: string | null): boolean {
  const presence = usePresence();
  useEffect(() => {
    if (!ringKey) return;
    const tell = (): void => setPresence({ anemone: document.visibilityState === 'visible' ? ringKey : null });
    tell();
    document.addEventListener('visibilitychange', tell);
    return () => {
      document.removeEventListener('visibilitychange', tell);
      setPresence({ anemone: null });
    };
  }, [ringKey]);
  return ringKey !== null && presence.online && presence.state.anemone === ringKey;
}
