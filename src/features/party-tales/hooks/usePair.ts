// Who is reading. Before the second partner has joined, a stand-in keeps every screen whole.
import { useMemo } from 'react';
import { useMe, usePartner } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { MEMBER_COLORS } from '@/core/ui';
import type { Who } from '@/kits/party-stage-kit';

export const BARNACLE: Who = {
  id: 'barnacle', name: 'Barnacle', color: '#7C8F95', otter: { fur: '#7a5f4b', belly: '#e6d2b5', eyes: 'wink' },
};

const STAND_IN: Who = { id: '-', name: 'Your partner', color: MEMBER_COLORS[1]?.color ?? BARNACLE.color };

export interface PairView {
  me: Member;
  partner: Member | null;
  /** The partner, or a neutral stand-in. */
  other: Who;
  /** Somebody by member id. */
  who: (id: string) => Who;
}

export function usePair(): PairView {
  const me = useMe();
  const partner = usePartner();
  return useMemo(() => {
    const other = partner ?? STAND_IN;
    return { me, partner, other, who: (id) => (id === me.id ? me : other) };
  }, [me, partner]);
}
