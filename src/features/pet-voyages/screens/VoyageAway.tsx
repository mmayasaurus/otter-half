// While they are out: where the boat is, when it is back, and what your care adds along the way.
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { useConnection, useMe } from '@/core/sdk';
import { Card, Countdown, Screen, cx, formatTime, toast } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { COPY, fill, pickLine } from '../content/copy';
import { AWAY_LINES, RIDER_LINES } from '../content/lines';
import { useBoarding, useMyOut } from '../data/boarding';
import { placeOf, satchelItemOf } from '../data/places';
import { useOtters } from '../data/store';
import { VOYAGE } from '../logic/config';
import { sideEarned } from '../logic/loot';
import { crewIds, legOf, progressOf } from '../logic/phase';
import type { SeatHow, Voyage } from '../types';
import { Boat } from '../parts/Boat';
import { CrewChips, crewLine, passengers } from '../parts/Crew';
import { PlaceArt } from '../parts/PlaceArt';
import { RouteStrip } from '../parts/RouteStrip';
import { HopButtons } from './Lookout';

const JOINED: Partial<Record<SeatHow, string>> = { merge: COPY.jumpedIn, hop: COPY.caughtUp, ride: COPY.curledUp };
/** Somebody who boarded this recently is still news when the screen opens. */
const NEWS_MS = 15_000;

export function VoyageAway({ voyage, at }: { voyage: Voyage; at: number }): ReactNode {
  const { id, data: v } = voyage;
  const nav = useNav();
  const me = useMe()?.id;
  const otters = useOtters();
  const reduced = useReducedMotion();
  const { online } = useConnection();
  const warmth = useWarmth().now;
  const out = useMyOut(at);
  const { busy, ride } = useBoarding();
  const place = placeOf(v.destinationId);
  const clock = formatTime(v.returnsAt);
  const crew = crewIds(v);
  const mine = me ? v.crew[me] : undefined;
  const rider = crew.find((m) => v.crew[m]?.role === 'riding');
  const packed = satchelItemOf(mine?.packed);

  // One friendly line when the other otter climbs in while I am watching.
  const told = useRef(new Set<string>());
  useEffect(() => {
    if (!mine) return;
    for (const m of crewIds(v)) {
      const seat = v.crew[m];
      if (m === me || !seat || told.current.has(m)) continue;
      told.current.add(m);
      const line = JOINED[seat.how];
      if (line && seat.joinedAt > mine.joinedAt && at - seat.joinedAt < NEWS_MS) toast(fill(line, otters.named(m)), { icon: '🛶', key: `pet-voyages:joined:${id}` });
    }
  }, [v, me, mine, at, otters, id]);

  const speaker = otters.named(mine ? me : v.launchedBy);
  const leg = legOf(progressOf(v, at));
  const line = mine?.role === 'riding'
    ? fill(pickLine(RIDER_LINES, id), speaker)
    : fill(pickLine(AWAY_LINES[leg], id + leg), speaker, { place: place.inText });
  const earned = sideEarned(v);

  return (
    <Screen tone="cove" title={place.name} back={() => nav.go('/', { replace: true })}>
      <div className={cx('flex flex-col gap-5 pb-6', reduced && 'pvy-still')} data-testid="away">
        <PlaceArt id={v.destinationId} height={300} timeOfDay={v.sky.timeOfDay} tide={v.sky.tide} className="-mx-4 -mt-4">
          <div className="absolute inset-x-0 bottom-[100px] flex justify-center"><Boat crew={passengers(v)} named={otters.named} size={168} still={reduced} /></div>
          <div className="absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/45 to-transparent px-3 pt-5 pb-1">
            <RouteStrip voyage={v} at={at} otter={otters.named(v.launchedBy).name} clock={clock} onArt />
          </div>
        </PlaceArt>
        <div className="flex flex-col items-center gap-1 text-center">
          <h2 className="font-display text-2xl leading-snug font-semibold text-balance text-ink">{crewLine(v, otters.named, place.inText)}</h2>
          {rider && <p className="text-ink-2">{fill(COPY.asleepInBow, otters.named(rider))}</p>}
          <p className="mt-2 font-display text-4xl font-semibold text-tone tabular-nums" data-testid="countdown"><Countdown to={v.returnsAt} /></p>
          <p className="font-bold text-ink" data-testid="back-around">{fill(COPY.backAround, undefined, { clock })}</p>
        </div>
        <p key={leg} className="pvy-fade text-center text-[1.0625rem] text-balance text-ink-2 italic">{line}</p>
        <CrewChips voyage={v} named={otters.named} className="justify-center" />
        {mine?.role === 'paddling' && packed && <p className="text-center text-sm text-ink-2">{fill(COPY.mySatchel, undefined, { item: `${packed.icon} ${packed.name}` })}</p>}
        {mine && (
          <Card variant="flat" className="flex flex-col gap-1.5">
            <p className="flex items-center justify-between gap-3 font-bold text-ink">
              {COPY.sideFinds}
              <span className="flex gap-1.5" role="img" aria-label={`${earned} of ${VOYAGE.sideFindMax}`} data-testid="side-dots" data-count={earned}>
                {Array.from({ length: VOYAGE.sideFindMax }, (_, i) => (
                  <span key={i} className={cx('size-3.5 rounded-full border-2 border-tone', i < earned && 'pvy-pop bg-tone')} />
                ))}
              </span>
            </p>
            <p className="text-sm text-ink-2">{COPY.sideFindsNote}</p>
          </Card>
        )}
        {!mine && !out && crew.length === 1 && (
          <HopButtons voyage={voyage} warmth={warmth} online={online} busy={busy}
            onHop={() => nav.go(`/plan/${v.destinationId}?join=${id}`)} onRide={() => void ride(id)} />
        )}
      </div>
    </Screen>
  );
}
