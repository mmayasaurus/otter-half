// The Float (spec 3.1): the living scene, the evening dock, the panel, and the sheets that open over them.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { IconButton, Screen, Stack, Skeleton } from '@/core/ui';
import { useConnection } from '@/core/sdk';
import { usePartnerInCove, usePearlHalf, useRaftUp } from '@/kits/pet-cove-kit';
import type { RaftUpResult, Whereabouts } from '@/kits/pet-cove-kit';
import { closeSheet } from './closeSheet';
import { BackSheet } from './first/Back';
import { LowTideSheet } from './LowTideSheet';
import { dockMode, isEvening, lastNight, morningCard } from './night';
import type { MorningKind } from './night';
import { MeSheet, PartnerSheet } from './OtterSheets';
import { found, landPaddle, settleFirsts } from './paddle';
import { PocketSheet, useWaiting } from './PocketTray';
import { PawButton, RaftDock } from './RaftDock';
import { Scene } from './scene/Scene';
import { useScene } from './scene/useScene';
import { aside, useCove } from './state';
import type { Trip } from './state';
import { S } from './strings';
import { TodayPanel } from './TodayPanel';

export type FloatSheet = { kind: 'none' | 'me' | 'partner' | 'low-tide' | 'back' } | { kind: 'pocket'; giftId: string };

const WAVE_EVERY_MS = 10 * 60_000;
let lastWave = -Infinity; // this session, this phone

/** True for 1.6 s when we are both looking at the Cove; at most once in ten minutes. */
function useBothHere(): boolean {
  const here = usePartnerInCove();
  const [waving, setWaving] = useState(false);
  useEffect(() => {
    if (!here || performance.now() - lastWave < WAVE_EVERY_MS) return;
    lastWave = performance.now();
    setWaving(true);
    const t = setTimeout(() => setWaving(false), 1600);
    return () => { clearTimeout(t); setWaving(false); };
  }, [here]);
  return waving;
}

/** True for a moment when a waiting Pearl half is completed while I am looking. */
function usePearlJoin(): boolean {
  const { waiting } = usePearlHalf();
  const before = useRef(waiting);
  const [joining, setJoining] = useState(false);
  useEffect(() => {
    const was = before.current;
    before.current = waiting;
    if (was === null || waiting !== null) return;
    sfx.play('pearl');
    setJoining(true);
    const t = setTimeout(() => setJoining(false), 1800);
    return () => clearTimeout(t);
  }, [waiting]);
  return joining;
}

const isOut = (trip: Trip): boolean => trip === 'first-out' || trip === 'out';
const isBack = (trip: Trip): boolean => trip === 'first-back' || trip === 'back';

/** True for a moment when my otter comes home while I am looking. */
function useSurfacing(trip: Trip, onHome: () => void): boolean {
  const before = useRef(trip);
  const home = useRef(onHome);
  home.current = onHome;
  const [surfacing, setSurfacing] = useState(false);
  useEffect(() => {
    const was = before.current;
    before.current = trip;
    if (!isOut(was) || !isBack(trip)) return;
    home.current();
    setSurfacing(true);
    const t = setTimeout(() => setSurfacing(false), 1400);
    return () => clearTimeout(t);
  }, [trip]);
  return surfacing;
}

/** One line for screen readers when an otter comes home while the Float is open (spec 9). */
function useArrivals(otters: readonly { name: string; where: Whereabouts }[], at: number): string {
  const out = useRef(new Map<number, string>());
  const [line, setLine] = useState('');
  useEffect(() => {
    otters.forEach(({ name, where }, i) => {
      const label = where.state === 'voyage' && where.until > at ? where.label : undefined;
      const was = out.current.get(i);
      if (label !== undefined) out.current.set(i, label);
      else if (was !== undefined) {
        out.current.delete(i);
        setLine(S.arrived(name, was));
      }
    });
  }, [otters, at]);
  return line;
}

let settled = false; // once a session is enough

/**
 * Last night's card, held still once it has appeared. It is noted as seen by the card itself, so a morning on which
 * something else comes first does not use it up.
 */
function useMorning(): [MorningKind | null, (kind: MorningKind) => void, () => void] {
  const { clock, my, ready, patchMe } = useCove();
  const night = lastNight(clock.day, clock.hour);
  const last = useRaftUp(night);
  const [held, setHeld] = useState<{ night: string; kind: MorningKind | null } | null>(null);
  const kind = ready ? morningCard({ hour: clock.hour, lastNightKey: night, seenNight: my?.morningSeenNight, state: last.state, mine: last.mine }) : null;
  const seen = useCallback((shown: MorningKind) => {
    setHeld({ night, kind: shown });
    patchMe({ morningSeenNight: night });
  }, [night, patchMe]);
  return [held?.night === night ? held.kind : kind, seen, () => setHeld({ night, kind: null })];
}

export function FloatScreen({ sheet }: { sheet: FloatSheet }): ReactNode {
  const nav = useNav();
  const reduced = useReducedMotion();
  const c = useCove();
  const { me, partner, my, myName, partnerName, cove, firstRun, clock, settings, ready, step, patchMe, trip, releaseCare } = c;
  const waiting = useWaiting();
  const surfacing = useSurfacing(trip, () => { sfx.play('splash'); c.call('chuckle'); });
  const scene = useScene({ pocketCount: waiting.length, waving: useBothHere(), surfacing });
  const joining = usePearlJoin();
  const [morning, morningSeen, morningDone] = useMorning();
  const [forced, setForced] = useState(false);

  // A First Paddle that is due comes home, whichever screen it left from.
  const { mine, raft } = scene;
  useEffect(() => { if (ready && trip === 'first-back') landPaddle(firstRun, mine, step); }, [ready, trip, firstRun, mine, step]);
  // What first run earned is told here, where the toast covers no step's buttons.
  useEffect(() => releaseCare(), [releaseCare]);
  // Founding that had no signal the first time is asked again on every visit.
  const pending = ready && firstRun.foundPending === true;
  useEffect(() => {
    if (!pending) return;
    let live = true;
    aside('founding the Cove', found(me.id).then((r) => { if (live && r !== 'pending') step({ type: 'found-pending', value: false }); }));
    return () => { live = false; };
  }, [pending, me.id, step]);

  const { online } = useConnection();
  useEffect(() => {
    if (!ready || !online || settled) return;
    settled = true;
    aside('an unfinished hand-over', settleFirsts(me.id, firstRun, cove));
  }, [ready, online, me.id, firstRun, cove]);
  const otters = useMemo(() => [{ name: myName, where: mine }, ...(partner ? [{ name: partnerName, where: scene.theirs }] : [])], [myName, mine, partner, partnerName, scene.theirs]);
  const arrival = useArrivals(otters, clock.at);

  const evening = isEvening(clock.hour, settings.eveningHour);
  const dock = ready ? dockMode({ evening, mine: raft.mine, state: raft.state, dismissedNight: my?.dockDismissedNight, tonight: raft.night, forced }) : 'hidden';
  const onRafted = (r: RaftUpResult, tapped: boolean): void => {
    setForced(false);
    if (r.pearl) celebrate('pearls');
    if (tapped) {
      sfx.play('success');
      haptics.success();
      c.call(r.state === 'rafted' ? 'purr' : 'hum');
    }
  };
  const tucked = ready && raft.mine && (evening || mine.state === 'asleep');

  const body = useRef<HTMLDivElement>(null);
  // "Raft Up now" shows the dock. The shell first puts back the scroll position from before the sheet, hence the wait.
  const showDock = forced && sheet.kind === 'none';
  useEffect(() => {
    if (!showDock) return;
    const t = setTimeout(() => body.current?.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' }), 250);
    return () => clearTimeout(t);
  }, [showDock, reduced]);
  const giftId = useRef('');
  if (sheet.kind === 'pocket') giftId.current = sheet.giftId;
  const tapMe = (): void => { haptics.tap(); c.call('chirp'); nav.go('/me'); };

  return (
    <Screen title={S.title} tone="cove" padded={false} bodyRef={body} actions={(
      <>
        <IconButton label={S.mapLabel} icon="🗺️" onClick={() => nav.go('/map')} />
        <IconButton label={S.settingsLabel} icon="⚙️" onClick={() => nav.go('/settings')} />
      </>
    )}>
      <Scene model={scene.model} backdrop={scene.backdrop} members={{ me, partner }} sky={scene.sky} flavour={scene.flavour} ready={ready}
        onMe={tapMe} onReturn={() => { haptics.tap(); if (trip === 'back') c.openVoyage(); else nav.go('/back'); }} onPartner={() => { haptics.tap(); nav.go('/partner'); }} onSpare={() => nav.go('/partner')}
        joining={joining} corner={dock === 'collapsed' ? <PawButton onOpen={() => setForced(true)} /> : undefined} />
      <p role="status" className="sr-only">{arrival}</p>
      {dock === 'open' && (
        <RaftDock onRafted={onRafted} onNotYet={() => { setForced(false); patchMe({ dockDismissedNight: raft.night }); }} />
      )}
      {ready
        ? <TodayPanel waiting={waiting} morning={morning} onMorningSeen={morningSeen} onMorningDone={morningDone} tucked={tucked} />
        : <Stack gap={3} className="relative z-10 -mt-5 rounded-t-[1.75rem] bg-bg px-4 pt-6 pb-10" aria-hidden="true"><Skeleton height={88} /><Skeleton height={140} /></Stack>}
      <MeSheet open={sheet.kind === 'me'} onClose={closeSheet} onRaftUp={() => { setForced(true); closeSheet(); }} />
      <PartnerSheet open={sheet.kind === 'partner'} onClose={closeSheet} />
      <LowTideSheet open={sheet.kind === 'low-tide'} onClose={closeSheet} />
      <BackSheet open={sheet.kind === 'back' && ready} onClose={closeSheet} />
      <PocketSheet open={sheet.kind === 'pocket' && ready} giftId={ready ? giftId.current : ''} onClose={closeSheet} />
    </Screen>
  );
}
