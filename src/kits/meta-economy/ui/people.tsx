// One member's otter: the pet domain's drawing when it is wired in, else the shared avatar.
import { type ReactElement } from 'react';
import { OtterAvatar, type OtterMood } from '@/core/ui';
import type { Member } from '@/core/sdk';
import { useRenderOtter } from '../ports';

export function MemberOtter({ member, size, mood = 'happy' }: { member: Member | null | undefined; size: number; mood?: OtterMood }): ReactElement | null {
  const render = useRenderOtter();
  if (!member) return null;
  return render ? render(member.id, size) : <OtterAvatar look={member.otter} size={size} mood={mood} />;
}
