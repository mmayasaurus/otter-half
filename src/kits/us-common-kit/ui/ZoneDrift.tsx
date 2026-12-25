// The one-line question after a trip (spec 4.2). Only ever shown to the traveller.
import type { ReactElement } from 'react';
import { useZoneDrift } from '../profile';

export function ZoneDriftChip(): ReactElement | null {
  const drift = useZoneDrift();
  if (!drift) return null;
  const act = 'min-h-11 px-3 font-bold text-primary';
  return (
    <div role="group" aria-label="Time zone" className="flex flex-wrap items-center justify-between gap-x-2 rounded-card bg-primary-soft py-1 pl-4 pr-1 text-sm text-ink">
      <p className="min-w-0 flex-1 basis-48 py-1.5">Your phone is on {drift.city} time. Update your sky?</p>
      <span className="ml-auto flex">
        <button type="button" className={act} onClick={drift.keep}>Keep</button>
        <button type="button" className={act} onClick={drift.update}>Update</button>
      </span>
    </div>
  );
}
