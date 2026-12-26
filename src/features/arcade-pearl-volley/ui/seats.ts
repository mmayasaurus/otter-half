import { useMemo } from 'react';
import { useSession, type Member, type OtterLook } from '@/core/sdk';
import { BOT_OTTER_COLORS, otterColors } from '@/kits/arcade-board-kit';
import { copy } from '../content/copy';
import type { Seat } from '../logic/types';
import type { SeatLook } from './drawCourt';

/** The guest's and Pebble's otter outside the court: the same quiet grey as on it. */
export const GUEST_OTTER: OtterLook = { fur: '#8A8F98', belly: '#D9DCE0' };

export const memberLook = (member: Member): SeatLook => ({ name: member.name, otter: otterColors(member), color: member.color });
export const botLook = (name: string): SeatLook => ({ name, otter: BOT_OTTER_COLORS, color: '#6B7079' });

/** Who sits at which end. `bot` puts the otter bot in the other seat, whoever is around. */
export function useSeats(mySeat: Seat, bot = false): { looks: [SeatLook, SeatLook]; me: Member | null; partner: Member | null } {
  const { me, partner } = useSession();
  return useMemo(() => {
    const mine = me ? memberLook(me) : botLook('');
    const theirs = bot ? botLook(copy.pebble) : partner ? memberLook(partner) : botLook(copy.guest);
    return { looks: mySeat === 0 ? [mine, theirs] : [theirs, mine], me, partner };
  }, [me, partner, mySeat, bot]);
}
