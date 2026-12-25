// A wave between the two otters. Live when both phones are open (hearts on the other screen right away);
// otherwise it waits in the partner's inbox, at most once an hour.
import { channel, type Member } from '@/core/sdk';
import { notify } from '@/core/services';

export const WAVE_CHANNEL = 'core.shell.wave';
const WAVE_KEY = 'shell:wave';

export type WaveOutcome = 'live' | 'left' | 'resting';

export async function sendWave(me: Member, partnerOnline: boolean): Promise<WaveOutcome> {
  if (partnerOnline) {
    channel<{ wave: true }>(WAVE_CHANNEL).send({ wave: true });
    return 'live';
  }
  const id = await notify.partner({ feature: 'shell', title: `${me.name} waved at you`, link: '/', kind: 'nudge', key: WAVE_KEY });
  return id ? 'left' : 'resting';
}
