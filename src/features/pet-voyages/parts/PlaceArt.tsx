import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { DestinationArt, backdropTide } from '@/kits/pet-world-kit';
import type { TideLevel, TimeOfDay } from '@/kits/pet-world-kit';
import { placeOf } from '../data/places';
import './voyages.css';

/** A place as a full-width banner. A place this build does not know is drawn as plain water. */
export function PlaceArt({ id, height, timeOfDay, tide, dimmed, thumb, className, children }: {
  id: string; height: number; timeOfDay?: TimeOfDay; tide?: TideLevel; dimmed?: boolean; thumb?: boolean; className?: string;
  /** laid over the art */
  children?: ReactNode;
}): ReactNode {
  const place = placeOf(id);
  return (
    <div className={cx('pvy-place relative overflow-hidden bg-tone-soft', className)} style={{ height }}>
      {place.known && (
        <DestinationArt id={id} width={thumb ? height : 400} height={height} {...(thumb ? { variant: 'thumb' as const } : {})}
          {...(timeOfDay ? { timeOfDay } : {})} {...(tide ? { tide: backdropTide(tide) } : {})} {...(dimmed ? { dimmed: true } : {})} />
      )}
      {children}
    </div>
  );
}
