// /controls: every steering option, with a well that has no tide and no score to feel them in.

import { useMemo, useState } from 'react';
import { Card, Screen } from '@/core/ui';
import { useMe } from '@/core/sdk';
import { otterColors } from '@/kits/arcade-board-kit';
import { newSeed, useComfort } from '@/kits/arcade-kit';
import { COPY } from '../content';
import { simDriver } from '../driver';
import { COMFORT, GAME_ID } from '../rules';
import { ControlRows } from '../settings';
import { createSim } from '../sim';
import { PlaySurface } from '../surface';

export function Controls() {
  const me = useMe();
  const [comfort] = useComfort(GAME_ID);
  const [seed] = useState(newSeed);
  const driver = useMemo(() => simDriver(createSim({ mode: 'sandbox', seed, comfort })), [seed, comfort]);
  const otters = useMemo(() => [otterColors(me)], [me]);
  return (
    <Screen title={COPY.controls.title} tone="play">
      <div className="flex flex-col gap-4">
        <Card><ControlRows /></Card>
        <Card padded={false}>
          <div className="px-4 pt-4">
            <h2 className="font-display text-xl">{COPY.controls.tryOut}</h2>
            <p className="text-sm text-ink-2">{COPY.controls.tryOutHint}</p>
          </div>
          <div className="h-[560px] px-1 pb-1">
            <PlaySurface driver={driver} running previews={COMFORT[comfort].previews} otters={otters} />
          </div>
        </Card>
      </div>
    </Screen>
  );
}
