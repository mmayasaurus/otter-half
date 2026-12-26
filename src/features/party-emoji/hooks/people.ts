import { useEffect } from 'react';
import { setPresence, useDoc, useMembers, usePartner, usePresence } from '@/core/sdk';
import type { Who } from '@/kits/party-stage-kit';
import type { MemberId } from '../logic/types';

const NOBODY: Who = { id: 'nobody', name: 'your partner', color: '' };
/** The partner for the stage kit, which always wants somebody on the other side. */
export const usePartnerWho = (): Who => usePartner() ?? NOBODY;

export function useWho(): (id: MemberId | undefined) => Who {
  const members = useMembers();
  return (id) => members.find((m) => m.id === id) ?? NOBODY;
}

/** The partner is in the app and lets it be seen: neither unseen by choice nor on a quiet tide. */
export function usePartnerHere(): boolean {
  const partner = usePartner();
  const { online, at } = usePresence();
  const float = useDoc<{ veil?: boolean }>('meta-home.float', partner?.id ?? null);
  return partner !== null && online && at !== 'unseen' && !float.loading && float.data?.veil !== true;
}

// The shell shares which game somebody is in, never the page, so the glyph being read is said here.
const READING = 'party-emoji.reading';

/** Tells the partner's watch view that this glyph is on my screen, for as long as it is. */
export function useReading(id: string): void {
  useEffect(() => {
    const tell = (): void => setPresence({ [READING]: document.visibilityState === 'visible' ? id : null });
    tell();
    document.addEventListener('visibilitychange', tell);
    return () => {
      document.removeEventListener('visibilitychange', tell);
      setPresence({ [READING]: null });
    };
  }, [id]);
}

/** The partner has this glyph on the screen right now. */
export function usePartnerReads(id: string): boolean {
  const { state } = usePresence();
  return usePartnerHere() && state[READING] === id;
}
