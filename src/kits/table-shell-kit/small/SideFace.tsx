// Who sits on a side of the table: a member, the couple, or the Tide.
import type { ReactElement } from 'react';
import type { BotLevel, SeatInfo } from '@/kits/table-core-kit';
import type { Member } from '@/core/sdk';
import { Avatar, AvatarPair, DEFAULT_OTTER_LOOK, OtterAvatar } from '@/core/ui';
import type { OtterMood } from '@/core/ui';
import type { Mover } from '../types';
import { TideMark } from './TideMark';

export const memberOf = (seat: SeatInfo): Pick<Member, 'id' | 'name' | 'color' | 'otter'> => ({
  id: seat.who, name: seat.name, color: seat.color, otter: seat.otter ?? DEFAULT_OTTER_LOOK,
});

export function SideFace(
  { seat, size, mood, here, thinking, level }: { seat: SeatInfo; size: number; mood?: OtterMood; here?: boolean; thinking?: boolean; level?: BotLevel },
): ReactElement {
  if (seat.who === 'tide') return <TideMark size={size} thinking={thinking} level={level} />;
  if (seat.who === 'us') return <AvatarPair size={size * 0.8} moods={mood ? [mood, mood] : undefined} />;
  return <Avatar member={memberOf(seat)} size={size} mood={mood} presence={here ? 'online' : false} decorative />;
}

/** The mover's face during Catch-up and on a postcard. */
export function MoverFace({ by, size, mood = 'happy' }: { by: Mover | null; size: number; mood?: OtterMood }): ReactElement {
  return by?.tide ? <TideMark size={size} /> : <OtterAvatar look={by?.look} size={size} mood={mood} />;
}
