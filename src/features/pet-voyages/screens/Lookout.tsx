// Lookout Stack: what the otters are up to, and where to go next.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { BookOpen, SlidersHorizontal } from 'lucide-react';
import { useSearch } from 'wouter';
import { useNav } from '@/core/nav';
import { useConnection, useMe } from '@/core/sdk';
import { Button, Card, Chip, EmptyState, IconButton, Screen, Section, Skeleton, formatTime } from '@/core/ui';
import { useWarmth } from '@/kits/pet-cove-kit';
import { DESTINATIONS, availableDestinations, blockerText, destinationStatus, useCoveClock, useDiscoveries } from '@/kits/pet-world-kit';
import { COPY, fill } from '../content/copy';
import { devWarmUp, quietly } from '../data/actions';
import { useBoarding, useMyOut, usePlaceContext } from '../data/boarding';
import { isFast, readFastFlag } from '../data/dev';
import { placeOf } from '../data/places';
import { useMyVoyages, useNow, useOtters } from '../data/store';
import { allowedLengths, bestAffordable } from '../logic/boarding';
import { LENGTHS, VOYAGE } from '../logic/config';
import { crewIds } from '../logic/phase';
import type { Voyage } from '../types';
import { DestinationCard } from '../parts/DestinationCard';
import { PlaceArt } from '../parts/PlaceArt';
import { VoyageCard } from '../parts/VoyageCard';
import { SettingsSheet } from './Settings';

export function Lookout(): ReactNode {
  const nav = useNav();
  const search = useSearch();
  const { online } = useConnection();
  const me = useMe()?.id;
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [wake, setWake] = useState<number>();
  const at = useNow(30_000, wake);
  const mine = useMyVoyages(at);
  const otters = useOtters();
  const warmth = useWarmth().now;
  const out = useMyOut(at);
  const ctx = usePlaceContext(at);
  const clock = useCoveClock(ctx.hemisphere);
  const found = useDiscoveries();
  const { busy, ride } = useBoarding();
  useState(() => readFastFlag(search)); // before the first render reads it

  const soonest = Math.min(mine.away?.data.returnsAt ?? Infinity, mine.partnerAway?.data.returnsAt ?? Infinity, out?.until ?? Infinity);
  useEffect(() => { setWake(Number.isFinite(soonest) ? soonest : undefined); }, [soonest]);

  const stage = otters.mine?.stage ?? 'fluff';
  const open = useMemo(() => {
    const all = availableDestinations(ctx);
    if (stage !== 'fluff') return all;
    const first = all.find((d) => d.id === VOYAGE.fluffDestinationId) ?? all[0];
    return first ? [first] : [];
  }, [ctx, stage]);
  const closed = useMemo(() => DESTINATIONS.map((d) => destinationStatus(d, ctx)).filter((s) => !s.open), [ctx]);
  const finds = (ids: readonly string[]): number => found.filter((f) => ids.includes(f.id)).length;

  const wanted = new URLSearchParams(search).get('dest');
  const target = useRef<HTMLDivElement>(null);
  const loaded = !mine.loading;
  useEffect(() => { if (wanted && loaded) target.current?.scrollIntoView({ block: 'center' }); }, [wanted, loaded]);

  const otter = otters.named(me);
  const best = bestAffordable(warmth, stage === 'fluff' ? ['paddle'] : undefined);
  const openVoyage = (v: Voyage): void => nav.go(`/v/${v.id}`);

  return (
    <Screen tone="cove" title={COPY.title} subtitle={COPY.subtitle}
      actions={<>
        <IconButton label={COPY.log} icon={BookOpen} onClick={() => nav.go('/log')} />
        <IconButton label={COPY.settings} icon={SlidersHorizontal} onClick={() => setSettingsOpen(true)} />
      </>}>
      <div className="flex flex-col gap-4 pb-6">
        {mine.toUnpack.map((v) => {
          const place = placeOf(v.data.destinationId);
          return (
            <Card key={v.id} tone="cove" className="flex items-center gap-3" data-testid="unpack-card">
              <PlaceArt id={v.data.destinationId} height={72} thumb className="w-[72px] shrink-0 rounded-card" />
              <div className="flex min-w-0 flex-1 flex-col items-start gap-2">
                <p className="font-display text-lg leading-snug font-semibold text-ink">{fill(COPY.unpackTitle, undefined, { place: place.inText })}</p>
                <Button size="sm" onClick={() => openVoyage(v)}>{COPY.unpack}</Button>
              </div>
            </Card>
          );
        })}
        {mine.toAnswer.map((v) => {
          const theirs = mine.replies.get(v.id)?.some((r) => r.memberId !== me && crewIds(v.data).includes(r.memberId));
          return (
            <Card key={v.id} className="flex items-center justify-between gap-3" data-testid="question-card">
              <div className="min-w-0">
                <p className="font-bold text-ink">{fill(COPY.questionTitle, undefined, { place: placeOf(v.data.destinationId).inText })}</p>
                {theirs && <p className="text-sm text-ink-2">{COPY.sealedNextToYours}</p>}
              </div>
              <Button variant="secondary" size="sm" onClick={() => nav.go(`/v/${v.id}?answer=1`)}>{COPY.answer}</Button>
            </Card>
          );
        })}
        {mine.away && <VoyageCard voyage={mine.away} at={at} otters={otters} onOpen={() => mine.away && openVoyage(mine.away)} />}
        {out && out.voyageId === null && (
          <Card tone="cove" className="text-ink">{fill(COPY.ringOut, otter, { place: out.label, clock: formatTime(out.until) })}</Card>
        )}
        {mine.partnerAway && (
          <VoyageCard voyage={mine.partnerAway} at={at} otters={otters} onOpen={() => mine.partnerAway && openVoyage(mine.partnerAway)}>
            {!out && <HopButtons voyage={mine.partnerAway} warmth={warmth} online={online} busy={busy}
              onHop={(v) => nav.go(`/plan/${v.data.destinationId}?join=${v.id}`)}
              onRide={(v) => void ride(v.id).then((r) => { if (r?.ok) nav.go(`/v/${r.id}`); })} />}
          </VoyageCard>
        )}

        <div className="flex flex-wrap items-center gap-x-3 gap-y-1" data-testid="warmth-line">
          <Chip icon="🔥">{fill(COPY.warmth, undefined, { n: warmth })}</Chip>
          <span className="text-sm text-ink-2">
            {best ? fill(COPY.enoughFor, undefined, { length: LENGTHS[best].name }) : fill(COPY.moreWarmth, undefined, { n: LENGTHS.paddle.cost - warmth })}
          </span>
          <Button variant="ghost" size="sm" onClick={() => nav.open('pet-cove')}>{COPY.todaysCare}</Button>
          {isFast() && <Button variant="secondary" size="sm" onClick={() => quietly(devWarmUp())}>Dev: warm up</Button>}
        </div>
        {!online && <p className="text-sm text-ink-2">{COPY.needsConnection}</p>}

        {out ? (
          <p className="rounded-card bg-surface-2 px-4 py-3 text-ink-2">{fill(COPY.oneTrip, otter)}</p>
        ) : (
          <Section title={COPY.places}>
            {mine.loading && open.length === 0 ? <Skeleton variant="card" height={240} /> : open.length === 0 ? <EmptyState icon="🌊" title={COPY.noPlaces} /> : (
              <div className="flex flex-col gap-4">
                {open.map((d) => (
                  <DestinationCard key={d.id} place={d} lengths={allowedLengths(d.lengths, stage)} finds={finds(d.discoveries)} at={at}
                    timeOfDay={clock.timeOfDay} tide={clock.tide.level} lit={wanted === d.id} onOpen={() => nav.go(`/plan/${d.id}`)}
                    {...(wanted === d.id ? { ref: target } : {})} />
                ))}
              </div>
            )}
          </Section>
        )}

        {closed.length > 0 && (
          <Section title={COPY.further}>
            <ul className="flex flex-col gap-2.5" data-testid="further-out">
              {closed.map(({ destination: d, known, blockers }) => (
                <li key={d.id} className="flex items-center gap-3">
                  <PlaceArt id={d.id} height={52} thumb dimmed className="w-[52px] shrink-0 rounded-card" />
                  <div className="min-w-0">
                    <p className="leading-snug text-ink">{known ? d.name : d.rumour}</p>
                    {blockers[0] && <p className="text-sm text-ink-2">{blockerText(blockers[0], new Date(at))}</p>}
                  </div>
                </li>
              ))}
            </ul>
          </Section>
        )}
      </div>
      <SettingsSheet open={settingsOpen} onClose={() => setSettingsOpen(false)} />
    </Screen>
  );
}

/** Into the partner's boat: with a paddle, or asleep in the bow. */
export function HopButtons({ voyage, warmth, online, busy, onHop, onRide }: {
  voyage: Voyage; warmth: number; online: boolean; busy: boolean; onHop: (v: Voyage) => void; onRide: (v: Voyage) => void;
}): ReactNode {
  const cost = LENGTHS[voyage.data.length].cost;
  const short = cost - warmth;
  return (
    <div className="flex flex-col gap-2">
      <Button block disabled={short > 0 || !online || busy} onClick={() => onHop(voyage)}>{fill(COPY.hop, undefined, { cost })}</Button>
      {short > 0 && <p className="text-center text-sm text-ink-2">{fill(COPY.hopHint, undefined, { n: short })}</p>}
      <Button block variant="secondary" disabled={!online} loading={busy} onClick={() => onRide(voyage)}>{COPY.ride}</Button>
      {!online && <p className="text-center text-sm text-ink-2">{COPY.needsConnection}</p>}
    </div>
  );
}
