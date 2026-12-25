// Who is who, for the kit's own components. They render without a session (demo page, tests): names and looks then
// come from the context, or fall back to neutral ones.
import { createContext, useContext, useMemo } from 'react';
import { useSession, type Member } from '@/core/sdk';
import { DEFAULT_OTTER_LOOK, MEMBER_COLORS } from '@/core/ui';

export type Person = Pick<Member, 'id' | 'name' | 'color' | 'otter'>;
export interface People {
  me: Person;
  partner: Person;
  /** false before the second partner has joined */
  paired: boolean;
}

const NOBODY_ME: Person = { id: 'me', name: 'You', color: MEMBER_COLORS[0]?.color ?? '#1c8a84', otter: DEFAULT_OTTER_LOOK };
const NOBODY_PARTNER: Person = { id: 'partner', name: 'Your partner', color: MEMBER_COLORS[1]?.color ?? '#e2664d', otter: DEFAULT_OTTER_LOOK };

export const PeopleContext = createContext<People | null>(null);

export function usePeople(): People {
  const given = useContext(PeopleContext);
  const { me, partner } = useSession();
  return useMemo(
    () => given ?? { me: me ?? NOBODY_ME, partner: partner ?? NOBODY_PARTNER, paired: partner !== null },
    [given, me, partner],
  );
}
