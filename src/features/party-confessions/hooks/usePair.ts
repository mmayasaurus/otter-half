// Who is playing. Before the second partner has joined, a stand-in keeps every screen whole.
import { useMemo } from 'react';
import { useMe, usePartner, usePresence } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { MEMBER_COLORS } from '@/core/ui';
import type { Who } from '@/kits/party-stage-kit';
import { MODULE_ID } from '../config';
import { seatsOf } from '../logic/types';
import type { Seats } from '../logic/types';

export interface Pair { me: Member; partner: Member | null; other: Who; seats: Seats | null; seat: 0 | 1 }

const STAND_IN: Who = { id: '-', name: 'Your partner', color: MEMBER_COLORS[1]!.color };

export function usePair(): Pair {
  const me = useMe();
  const partner = usePartner();
  return useMemo(() => {
    const seats = partner ? seatsOf(me.id, partner.id) : null;
    return { me, partner, other: partner ?? STAND_IN, seats, seat: seats && seats[1] === me.id ? 1 : 0 };
  }, [me, partner]);
}

/** Mid-sentence form of the partner's name. */
export function nameOf(who: Who): string { return who.id === STAND_IN.id ? 'your partner' : who.name; }

const under = (at: string | null, id: string): boolean => at === `/f/${id}` || Boolean(at?.startsWith(`/f/${id}/`));

/** Is the partner's app open here right now (or, with `nearby`, also on the Sandbar)? */
export function usePartnerHere(nearby = false): boolean {
  const { online, at } = usePresence();
  return online && (under(at, MODULE_ID) || (nearby && under(at, 'party-sandbar')));
}
