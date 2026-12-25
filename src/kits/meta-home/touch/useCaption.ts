// The one line under the touch buttons: what just arrived, else what became of my last touch (spec 4.4).
import { t, tv } from '../logic';
import { port } from '../port';
import { useTouchStatus } from './sendTouch';
import { arrival } from './stage';

export function useTouchCaption(): string | null {
  const status = useTouchStatus();
  const heard = arrival.use();
  const partner = port().usePartner()?.name;
  if (heard !== null) return heard;
  const seed = status.id ?? '';
  switch (status.phase) {
    case 'sending': return t('sent.sending');
    case 'landed': return tv('sent.landed.', seed, { partner });
    case 'bottled': return status.stocked ? t('sent.stocked', { partner }) : tv('sent.bottled.', seed, { partner });
    case 'queued': return t('sent.queued');
    case 'resting': return t('sent.resting');
    case 'practice': return tv('sent.practice.', seed);
    case 'idle': return null;
  }
}
