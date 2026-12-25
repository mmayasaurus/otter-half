// A wave across the water (spec 4.6): one a clock hour, no reply needed, nothing kept but the time I sent it.
import { useState } from 'react';
import type { ReactNode } from 'react';
import { haptics } from '@/core/fx';
import { link } from '@/core/nav';
import { now } from '@/core/sdk';
import { notify } from '@/core/services';
import { Button, toast } from '@/core/ui';
import { OtterReaction } from '@/kits/pet-otter-kit';
import { useCove } from './state';
import { S } from './strings';

const HOUR = 3_600_000;
export const waveBucket = (at: number): number => Math.floor(at / HOUR);

export function WaveButton({ size = 'md', block = false }: { size?: 'sm' | 'md'; block?: boolean }): ReactNode {
  const { me, partner, myName, my, clock, settings, patchMe } = useCove();
  const [waving, setWaving] = useState(false);
  if (!partner) return null;
  const waved = my?.lastWaveAt !== undefined && waveBucket(my.lastWaveAt) === waveBucket(clock.at);
  const send = (): void => {
    const at = now();
    haptics.tap();
    setWaving(true);
    patchMe({ lastWaveAt: at });
    notify.partner({
      feature: 'pet-cove', kind: 'nudge', title: S.waveTitle(myName), link: link('pet-cove'),
      key: `pet-cove:wave:${me.id}:${waveBucket(at)}`,
    }).catch((error: unknown) => {
      console.warn('[pet-cove] the wave did not go through', error);
      toast(S.kitError);
    });
  };
  return (
    <span className="relative inline-flex flex-col items-stretch" style={block ? { width: '100%' } : undefined}>
      {waving && (
        <span className="pointer-events-none absolute bottom-full left-1/2 -translate-x-1/2">
          <OtterReaction memberId={me.id} call="chirp" size={84} silent={settings.quietCalls} onDone={() => setWaving(false)} />
        </span>
      )}
      <Button variant="secondary" size={size} block={block} icon="👋" disabled={waved} onClick={send}>{waved ? S.waved : S.wave}</Button>
    </span>
  );
}
