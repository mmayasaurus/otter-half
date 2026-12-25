// The people on a stage: me, my partner, or Barnacle when there is nobody else.
import { useMe, usePartner } from '@/core/sdk';
import type { Who } from '@/kits/party-stage-kit';
import type { MemberId } from '../logic/types';

export const BARNACLE: Who = {
  id: 'barnacle', name: 'Barnacle', color: '#8a6a52',
  otter: { fur: '#7a5f4b', belly: '#e6d2b5', eyes: 'wink' },
};

/** The two members in seat order. A partner who is not here yet gets a neutral stand-in. */
export function useSeats(seats: readonly [MemberId, MemberId]): [Who, Who] {
  const me = useMe();
  const partner = usePartner();
  const find = (id: MemberId): Who => (id === me.id ? me : partner?.id === id ? partner : { id, name: 'Your partner', color: '#8a6a52' });
  return [find(seats[0]), find(seats[1])];
}
