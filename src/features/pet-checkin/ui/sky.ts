// "Take it down", from Home and from the Fluffed screen (spec 4.6).
import { confirmDialog } from '@/core/ui';
import { fullBehindSky, takeDownSky } from '../store';
import type { Who } from '../store';

export async function confirmTakeDown(who: Who): Promise<void> {
  const n = fullBehindSky(who);
  if (n > 0) {
    const ok = await confirmDialog({
      title: 'Take your sky down?',
      body: `This also takes back ${n} ${n === 1 ? 'entry' : 'entries'} you shared with ${who.partner?.name ?? 'your partner'}.`,
      confirmLabel: 'Take it down',
    });
    if (!ok) return;
  }
  await takeDownSky(who);
}
