import { useMembers, usePartner } from '@/core/sdk';
import type { Who } from '@/kits/party-stage-kit';
import type { MemberId } from '../logic/types';

const NOBODY: Who = { id: 'nobody', name: 'your partner', color: '' };
/** The partner for the stage kit, which always wants somebody on the other side. */
export const usePartnerWho = (): Who => usePartner() ?? NOBODY;
export function useWho(): (id: MemberId | null | undefined) => Who | undefined {
  const members = useMembers();
  return (id) => members.find((m) => m.id === id);
}
