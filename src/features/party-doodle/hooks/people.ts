import { link } from '@/core/nav';
import { usePartner, usePresence, useMembers } from '@/core/sdk';
import type { Who } from '@/kits/party-stage-kit';
import { ID } from '../config';
import type { MemberId } from '../logic/types';

const NOBODY: Who = { id: 'nobody', name: 'your partner', color: '' };
/** The partner for the stage kit, which always wants somebody on the other side. */
export const usePartnerWho = (): Who => usePartner() ?? NOBODY;

export function useWho(): (id: MemberId | undefined) => Who {
  const members = useMembers();
  return (id) => members.find((m) => m.id === id) ?? NOBODY;
}

/** The partner is online and in this game or on the Sandbar right now. */
export function usePartnerNearby(): boolean {
  const { online, at } = usePresence();
  return online && Boolean(at && (at.startsWith(link(ID)) || at.startsWith(link('party-sandbar'))));
}
