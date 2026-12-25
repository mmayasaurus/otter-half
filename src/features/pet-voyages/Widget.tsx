// One line on the home screen, or nothing. While it is there it also does the voyage's housekeeping.
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useMe } from '@/core/sdk';
import { Button, Card, formatTime } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { COPY, fill } from './content/copy';
import { useMyOut } from './data/boarding';
import { roomLine } from './data/notices';
import { placeOf } from './data/places';
import { useMyVoyages, useNow, useOtters } from './data/store';
import { useVoyageUpkeep } from './data/upkeep';
import { bestAffordable } from './logic/boarding';
import { FEATURE, LENGTHS } from './logic/config';
import type { VoyageLength } from './types';
import { crewLine } from './parts/Crew';
import { PlaceArt } from './parts/PlaceArt';

export default function Widget(): ReactNode {
  useVoyageUpkeep();
  const nav = useNav();
  const at = useNow(30_000);
  const mine = useMyVoyages(at);
  const otters = useOtters();
  const me = useMe()?.id;
  const out = useMyOut(at);
  const warmth = useWarmth().now;
  if (mine.loading || !me) return null;

  const line = (() => {
    const back = mine.toUnpack[0];
    if (back) return { text: fill(COPY.unpackTitle, undefined, { place: placeOf(back.data.destinationId).inText }), to: `/v/${back.id}`, place: back.data.destinationId, button: COPY.unpack };
    const ask = mine.toAnswer[0];
    if (ask) return { text: fill(COPY.widgetQuestion, undefined, { place: placeOf(ask.data.destinationId).inText }), to: `/v/${ask.id}?answer=1`, place: ask.data.destinationId };
    if (mine.away) {
      const v = mine.away.data;
      return { text: `${crewLine(v, otters.named, placeOf(v.destinationId).inText)} · back around ${formatTime(v.returnsAt)}`, to: `/v/${mine.away.id}`, place: v.destinationId };
    }
    if (out) return null;
    if (mine.partnerAway) {
      const v = mine.partnerAway.data;
      return { text: roomLine(otters.named(v.launchedBy).name, v.returnsAt), to: `/v/${mine.partnerAway.id}`, place: v.destinationId };
    }
    const best: VoyageLength | null = bestAffordable(warmth, (otters.mine?.stage ?? 'fluff') === 'fluff' ? ['paddle'] : undefined);
    return best ? { text: fill(COPY.widgetWarm, undefined, { length: LENGTHS[best].name }), to: '/', place: 'cove-edge' } : null;
  })();
  if (!line) return null;

  const open = (): void => nav.open(FEATURE, line.to);
  return (
    <Card tone="cove" className="flex w-full items-center gap-3 text-left" data-testid="voyages-widget" {...(line.button ? {} : { onClick: open })}>
      <PlaceArt id={line.place} height={48} thumb className="w-12 shrink-0 rounded-card" />
      <span className="min-w-0 flex-1 font-bold text-ink">{line.text}</span>
      {line.button && <Button size="sm" onClick={open}>{line.button}</Button>}
    </Card>
  );
}
