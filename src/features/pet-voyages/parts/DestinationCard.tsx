import type { ReactNode, Ref } from 'react';
import { Badge, Card, Chip, cx, formatTime } from '@/core/ui';
import { SEASON_NAMES, tideState } from '@/kits/pet-world-kit';
import type { Destination, TideLevel, TimeOfDay } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import { LENGTHS } from '../logic/config';
import type { VoyageLength } from '../types';
import { PlaceArt } from './PlaceArt';

const SHORT: Record<VoyageLength, string> = { paddle: '90 min', drift: '5 h', long: '10 h' };
const habitatName = (h: string): string => h.charAt(0).toUpperCase() + h.slice(1).replaceAll('-', ' ');

export function DestinationCard({ place, lengths, finds, at, timeOfDay, tide, lit, onOpen, ref }: {
  place: Destination; lengths: readonly VoyageLength[]; finds: number; at: number; timeOfDay: TimeOfDay; tide: TideLevel;
  /** the card a link pointed at */
  lit: boolean; onOpen: () => void; ref?: Ref<HTMLDivElement>;
}): ReactNode {
  const special = tideState(new Date(at));
  const seasons = place.unlock.season === undefined ? [] : [place.unlock.season].flat();
  return (
    <div ref={ref} data-testid={`place-${place.id}`} className="scroll-mt-4">
      <Card onClick={onOpen} className={cx('w-full overflow-hidden !p-0 text-left', lit && 'outline-3 outline-offset-2 outline-tone')} aria-label={`${place.name}. ${place.blurb}`}>
        <PlaceArt id={place.id} height={120} timeOfDay={timeOfDay} tide={tide} className="pvy-drift" />
        <div className="flex flex-col gap-2 p-4">
          <div>
            <p className="font-display text-xl leading-tight font-semibold text-ink">{place.name}</p>
            <p className="text-sm text-ink-2">{habitatName(place.habitat)}{finds > 0 && ` · ${finds === 1 ? COPY.oneFind : fill(COPY.finds, undefined, { n: finds })}`}</p>
          </div>
          <p className="line-clamp-2 text-ink">{place.blurb}</p>
          <div className="flex flex-wrap gap-1.5">
            {lengths.map((l) => <Chip key={l} size="sm">{LENGTHS[l].name} · {SHORT[l]}</Chip>)}
            {place.unlock.tide === 'low-low' && special.windowEndsAt && (
              <Badge tone="cove" icon="🌊" className="pvy-pulse">{fill(COPY.tideBadge, undefined, { clock: formatTime(special.windowEndsAt.getTime()) })}</Badge>
            )}
            {seasons.length > 0 && <Badge tone="good" icon="🍃" className="pvy-pulse">{fill(COPY.seasonBadge, undefined, { season: seasons.map((s) => SEASON_NAMES[s].name).join(' and ') })}</Badge>}
          </div>
        </div>
      </Card>
    </div>
  );
}
