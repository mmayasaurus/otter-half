// Who the two otters are. Normally the session; the demo page and tests can put two made-up members in its place.
import { createContext, useContext } from 'react';
import { useSession, type Member } from '@/core/sdk';

export interface DuoMembers {
  me: Member | null;
  partner: Member | null;
}

export const DuoMembersContext = createContext<DuoMembers | null>(null);

export function useDuoMembers(): DuoMembers {
  const session = useSession();
  return useContext(DuoMembersContext) ?? { me: session.me, partner: session.partner };
}
