// Dev builds only: the home card at the width it gets there, because a new Raft's Home shows too few cards to look at
// it, and the boat in every pose it is used with.
import type { ReactNode } from 'react';
import { useSession } from '@/core/sdk';
import { Screen } from '@/core/ui';
import Widget from '../Widget';
import { Boat } from '../parts/Boat';
import { PlaceArt } from '../parts/PlaceArt';
import type { Passenger } from '../parts/Boat';
import { useOtters } from './store';

const POSES = [undefined, 'wave', 'slide', 'cheer'] as const;

export function WidgetPreview(): ReactNode {
  const { space } = useSession();
  const { named } = useOtters();
  const crew: Passenger[] = (space?.members ?? []).map((m) => ({ id: m.id, role: 'paddling' }));
  return (
    <Screen tone="cove" title="Home card">
      <div className="w-[290px] rounded-card border border-line bg-surface p-4" data-testid="widget-frame"><Widget /></div>
      <PlaceArt id="cove-edge" height={300} timeOfDay="night" className="-mx-4 mt-4">
        <div className="absolute inset-x-0 bottom-[100px] flex justify-center"><Boat crew={crew} named={named} size={168} still /></div>
      </PlaceArt>
      <div className="mt-6 flex flex-wrap gap-3">
        {POSES.flatMap((pose) => [crew.slice(0, 1), crew].map((c, i) => (
          <Boat key={`${pose}${i}`} crew={c} named={named} size={150} still {...(pose ? { pose } : {})} />
        )))}
      </div>
    </Screen>
  );
}
