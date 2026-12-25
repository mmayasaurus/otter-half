// Who is looking, and who the two of them are. Components read the session through here, so that the demo gallery and
// DOM tests can show a card to anyone without signing in.
import { createContext, useContext, useMemo } from 'react';
import type { ReactElement, ReactNode } from 'react';
import type { Member } from '@/core/sdk';
import { useSession } from '@/core/sdk';
import type { MemberId } from '../types';

export interface People { me: Member | null; partner: Member | null }

const Override = createContext<People | null>(null);

export function PeopleProvider({ value, children }: { value: People; children: ReactNode }): ReactElement {
  return <Override.Provider value={value}>{children}</Override.Provider>;
}

export function usePeople(): People & { nameOf(id: MemberId): string; memberOf(id: MemberId): Member | null; myName: string; partnerName: string } {
  const session = useSession();
  const override = useContext(Override);
  const me = override ? override.me : session.me;
  const partner = override ? override.partner : session.partner;
  return useMemo(() => {
    const memberOf = (id: MemberId): Member | null => (id === me?.id ? me : id === partner?.id ? partner : null);
    return {
      me, partner, memberOf,
      nameOf: (id: MemberId) => memberOf(id)?.name ?? 'your partner',
      myName: me?.name ?? 'me', partnerName: partner?.name ?? 'your partner',
    };
  }, [me, partner]);
}
