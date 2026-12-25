import type { ReactNode } from 'react';
import { Card, Countdown, formatTime } from '@/core/ui';
import { COPY, fill } from '../content/copy';
import { placeOf } from '../data/places';
import type { Otters } from '../data/store';
import type { Voyage } from '../types';
import { CrewChips, crewLine } from './Crew';
import { PlaceArt } from './PlaceArt';
import { RouteStrip } from './RouteStrip';

/** A trip that is still out. The whole card opens it, unless it carries buttons of its own. */
export function VoyageCard({ voyage, at, otters, onOpen, children }: {
  voyage: Voyage; at: number; otters: Otters; onOpen: () => void; children?: ReactNode;
}): ReactNode {
  const v = voyage.data;
  const place = placeOf(v.destinationId);
  const clock = formatTime(v.returnsAt);
  const line = crewLine(v, otters.named, place.inText);
  const top = (
    <>
      <div className="flex items-center gap-3">
        <PlaceArt id={v.destinationId} height={64} thumb className="w-16 shrink-0 rounded-card" />
        <span className="min-w-0 flex-1">
          <span className="block font-display text-lg leading-snug font-semibold text-ink">{line}</span>
          <span className="block text-sm text-ink-2">{fill(COPY.backAround, undefined, { clock })} · <Countdown to={v.returnsAt} format="short" /></span>
        </span>
      </div>
      <RouteStrip voyage={v} at={at} otter={otters.named(v.launchedBy).name} clock={clock} />
    </>
  );
  return (
    <Card tone="cove" className="flex w-full flex-col gap-2 text-left" data-testid={`voyage-card-${voyage.id}`}>
      <button type="button" onClick={onOpen} className="flex w-full flex-col gap-2 rounded-card text-left focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-tone">{top}</button>
      <CrewChips voyage={v} named={otters.named} />
      {children}
    </Card>
  );
}
