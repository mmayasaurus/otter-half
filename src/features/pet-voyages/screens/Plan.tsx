// One voyage, decided here: how far, what goes in the satchel, and off. With ?join= it is a seat in a boat that is
// already out.
import { useEffect, useId, useState } from 'react';
import type { ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, Card, EmptyState, Screen, Section, SegmentedControl, Spinner, formatTime } from '@/core/ui';
import { useCoveSettings, useTides, useWarmth } from '@/kits/pet-cove-kit';
import { NeighbourArt, blockerText, destinationStatus, useCoveClock } from '@/kits/pet-world-kit';
import type { Destination } from '@/kits/pet-world-kit';
import { COPY, fill, pickLine } from '../content/copy';
import { SEND_OFF_LINES } from '../content/lines';
import { useBoarding, useMyOut, usePlaceContext } from '../data/boarding';
import { speed } from '../data/dev';
import { neighbourOf, placeOf } from '../data/places';
import { useMyVoyages, useNow, useOtters, useVoyage } from '../data/store';
import { allowedLengths, defaultLength, isVoyageId, returnsAtFor } from '../logic/boarding';
import { LENGTHS, VOYAGE } from '../logic/config';
import type { VoyageDoc, VoyageId, VoyageLength } from '../types';
import type { Passenger } from '../parts/Boat';
import { passengers } from '../parts/Crew';
import { PlaceArt } from '../parts/PlaceArt';
import { SatchelGrid } from '../parts/SatchelGrid';
import { SendOff } from '../parts/SendOff';

const ABOUT: Record<VoyageLength, string> = { paddle: 'about 90 min', drift: 'about 5 h', long: 'about 10 h' };

export function Plan({ destinationId }: { destinationId: string }): ReactNode {
  const nav = useNav();
  const join = nav.query.get('join');
  const place = placeOf(destinationId).known;
  if (!place) {
    return (
      <Screen tone="cove" title="Somewhere new">
        <EmptyState icon="🗺️" title={COPY.noPlaces} action={<Button onClick={() => nav.go('/', { replace: true })}>{COPY.toLookout}</Button>} />
      </Screen>
    );
  }
  return join && isVoyageId(join) ? <JoinPlan place={place} voyageId={join} /> : <LaunchPlan place={place} />;
}

interface Leaving { id: VoyageId; crew: Passenger[]; joined: boolean; line: string }

function useLeaving(destinationId: string): { scene: ReactNode; leave: (l: Leaving) => void; gone: boolean } {
  const nav = useNav();
  const me = useMe()?.id ?? '';
  const otters = useOtters();
  const [{ quietCalls, hemisphere }] = useCoveSettings();
  const clock = useCoveClock(hemisphere);
  const [leaving, setLeaving] = useState<Leaving | null>(null);
  return {
    gone: leaving !== null,
    leave: setLeaving,
    scene: leaving && (
      <SendOff destinationId={destinationId} timeOfDay={clock.timeOfDay} tide={clock.tide.level} crew={leaving.crew} me={me} joined={leaving.joined} line={leaving.line} named={otters.named}
        quiet={quietCalls} onDone={() => nav.go(`/v/${leaving.id}`, { replace: true })} />
    ),
  };
}

function PlaceHead({ place }: { place: Destination }): ReactNode {
  const [{ hemisphere }] = useCoveSettings();
  const clock = useCoveClock(hemisphere);
  const likely = place.neighbours.map(neighbourOf).filter((n) => n !== null).filter((n) => !n.when).slice(0, 3);
  return (
    <>
      <PlaceArt id={place.id} height={200} timeOfDay={clock.timeOfDay} tide={clock.tide.level} className="-mx-4 -mt-4" />
      <p className="text-[1.0625rem] leading-relaxed text-ink">{place.blurb}</p>
      <Section title={COPY.meet}>
        <ul className="flex flex-wrap gap-x-5 gap-y-2">
          {likely.map((n) => (
            <li key={n.id} className="flex items-center gap-2 text-sm text-ink"><NeighbourArt id={n.id} size={48} label={n.alt} /><span aria-hidden="true">{n.name}</span></li>
          ))}
        </ul>
      </Section>
    </>
  );
}

function Satchel({ value, onChange }: { value: string | null; onChange: (id: string | null) => void }): ReactNode {
  const heading = useId();
  const tides = useTides().together;
  return (
    <section>
      <h2 id={heading} className="font-display text-xl font-semibold text-ink">{COPY.satchel}</h2>
      <p className="mb-3 text-sm text-ink-2">{COPY.satchelNote}</p>
      <SatchelGrid value={value} onChange={onChange} tides={tides} labelledBy={heading} />
    </section>
  );
}

function LaunchPlan({ place }: { place: Destination }): ReactNode {
  const nav = useNav();
  const at = useNow(10_000);
  const { online } = useConnection();
  const me = useMe()?.id;
  const partner = usePartner();
  const warmth = useWarmth().now;
  const otters = useOtters();
  const otter = otters.named(me);
  const stage = otters.mine?.stage ?? 'fluff';
  const out = useMyOut(at);
  const ctx = usePlaceContext(at);
  const { partnerAway } = useMyVoyages(at);
  const { busy, run } = useBoarding();
  const { scene, leave, gone } = useLeaving(place.id);
  const [packed, setPacked] = useState<string | null>(null);
  const [wish, setWish] = useState<VoyageLength | null>(null);

  const status = destinationStatus(place, ctx);
  const allowed = status.open && (stage !== 'fluff' || place.id === VOYAGE.fluffDestinationId) ? allowedLengths(place.lengths, stage) : [];
  const length = wish ?? defaultLength(allowed, warmth);
  const cost = LENGTHS[length].cost;
  const short = cost - warmth;
  const locks = place.lengths.filter((l) => !allowedLengths(place.lengths, stage).includes(l));
  const backAt = formatTime(returnsAtFor(length, at, speed()));
  const there = partner && partnerAway?.data.destinationId === place.id ? partnerAway : null;

  const why = gone ? null : out ? fill(COPY.oneTrip, otter) : status.blockers[0] ? blockerText(status.blockers[0], ctx.at)
    : allowed.length === 0 ? fill(COPY.fluffOnly, otter)
    : !online ? COPY.needsConnection : short > 0 ? fill(COPY.moreWarmth, undefined, { n: short }) : null;

  const send = async (): Promise<void> => {
    const r = await run({ kind: 'launch', destinationId: place.id, length, ...(packed ? { packed } : {}) });
    if (!r?.ok || !me) return;
    const line = fill(pickLine(SEND_OFF_LINES, r.id), otter, { place: place.inText, clock: formatTime(returnsAtFor(length, now(), speed())) });
    const crew: Passenger[] = [{ id: me, role: 'paddling' }];
    if (r.how === 'merge' && partner) crew.unshift({ id: partner.id, role: 'paddling' });
    leave({ id: r.id, crew, joined: r.how === 'merge', line });
  };

  return (
    <Screen tone="cove" title={place.name}
      footer={
        <div className="flex flex-col gap-1.5">
          <Button block size="lg" loading={busy} disabled={why !== null || gone} onClick={() => void send()}>{fill(COPY.send, otter, { cost })}</Button>
          {why && <p className="text-center text-sm text-ink-2" data-testid="why-not">{why}</p>}
        </div>
      }>
      <div className="flex flex-col gap-6 pb-4">
        <PlaceHead place={place} />
        {there && (
          <Card tone="cove" className="flex flex-col gap-3">
            <p className="text-ink">{fill(COPY.alreadyThere, otters.named(there.data.launchedBy))}</p>
            <Button variant="secondary" onClick={() => nav.go(`/plan/${place.id}?join=${there.id}`)}>{COPY.seeBoat}</Button>
          </Card>
        )}
        <section className="flex flex-col gap-2">
          <h2 className="font-display text-xl font-semibold text-ink">{COPY.length}</h2>
          <SegmentedControl<VoyageLength> label={COPY.length} value={length} onChange={setWish}
            options={(['paddle', 'drift', 'long'] as const).filter((l) => place.lengths.includes(l)).map((l) => ({
              value: l, disabled: !allowed.includes(l), ariaLabel: `${LENGTHS[l].name}, ${ABOUT[l]}, ${LENGTHS[l].cost} Warmth`,
              label: (
                <span className="flex flex-col py-1 leading-tight">
                  <span>{LENGTHS[l].name}</span><span className="text-xs font-semibold opacity-80">{ABOUT[l]}</span><span className="text-xs font-semibold opacity-80">{LENGTHS[l].cost} Warmth</span>
                </span>
              ),
            }))} />
          {locks.includes('drift') && <p className="text-sm text-ink-2">🔒 {fill(COPY.lockDrift, otter)}</p>}
          {locks.includes('long') && <p className="text-sm text-ink-2">🔒 {fill(COPY.lockLong, otter)}</p>}
          <p className="font-bold text-ink">{fill(COPY.backAround, undefined, { clock: backAt })}</p>
        </section>
        <Satchel value={packed} onChange={setPacked} />
      </div>
      {scene}
    </Screen>
  );
}

function JoinPlan({ place, voyageId }: { place: Destination; voyageId: VoyageId }): ReactNode {
  const nav = useNav();
  const { voyage, loading } = useVoyage(voyageId);
  const at = useNow(10_000, voyage?.returnsAt);
  const { online } = useConnection();
  const me = useMe()?.id;
  const warmth = useWarmth().now;
  const otters = useOtters();
  const otter = otters.named(me);
  const out = useMyOut(at);
  const { busy, run, ride } = useBoarding();
  const { scene, leave, gone } = useLeaving(place.id);
  const [packed, setPacked] = useState<string | null>(null);

  const late = !loading && (!voyage || at >= voyage.returnsAt || (me !== undefined && voyage.crew[me] !== undefined));
  useEffect(() => { if (late && !gone && !busy) nav.go(`/v/${voyageId}`, { replace: true }); }, [late, gone, busy, nav, voyageId]);
  if (!voyage) return <Screen tone="cove" title={place.name}><div className="grid place-items-center py-20"><Spinner /></div></Screen>;

  const cost = LENGTHS[voyage.length].cost;
  const short = cost - warmth;
  const leaving = (v: VoyageDoc, line: string, role: Passenger['role'], id: VoyageId): void => {
    if (me) leave({ id, crew: [...passengers(v).filter((p) => p.id !== me), { id: me, role }], joined: true, line });
  };
  const hop = async (): Promise<void> => {
    const r = await run({ kind: 'hop', voyageId, ...(packed ? { packed } : {}) });
    if (r?.ok) leaving(voyage, fill(COPY.caughtUp, otter), 'paddling', r.id);
  };
  const nap = async (): Promise<void> => {
    const r = await ride(voyageId);
    if (r?.ok) leaving(voyage, fill(COPY.curledUp, otter), 'riding', r.id);
  };
  const why = gone ? null : out ? fill(COPY.oneTrip, otter) : !online ? COPY.needsConnection : short > 0 ? fill(COPY.hopHint, undefined, { n: short }) : null;
  return (
    <Screen tone="cove" title={place.name}
      footer={
        <div className="flex flex-col gap-1.5">
          <Button block size="lg" loading={busy} disabled={why !== null || gone} onClick={() => void hop()}>{fill(COPY.hop, undefined, { cost })}</Button>
          {why && <p className="text-center text-sm text-ink-2" data-testid="why-not">{why}</p>}
          <Button block variant="ghost" disabled={busy || gone || !online || out !== null} onClick={() => void nap()}>{COPY.rideFree}</Button>
        </div>
      }>
      <div className="flex flex-col gap-6 pb-4">
        <PlaceHead place={place} />
        <Card variant="flat" className="flex items-center justify-between gap-3 text-ink">
          <span className="font-bold">{LENGTHS[voyage.length].name}</span><span className="text-ink-2">{fill(COPY.backAround, undefined, { clock: formatTime(voyage.returnsAt) })}</span>
        </Card>
        <Satchel value={packed} onChange={setPacked} />
      </div>
      {scene}
    </Screen>
  );
}
