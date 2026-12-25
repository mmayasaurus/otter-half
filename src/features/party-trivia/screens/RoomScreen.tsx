// /r/:id — a live Duel, or the short climb of an evening.
import { useEffect, useMemo, useRef } from 'react';
import { useRoom, type Room } from '@/core/live';
import { useNav } from '@/core/nav';
import { newId, now, useConnection, useMe } from '@/core/sdk';
import { EmptyState, Menu, Skeleton, confirmDialog } from '@/core/ui';
import { leaveTo } from '@/kits/party-play-kit';
import { SessionShell } from '@/kits/party-stage-kit';
import { DRIVER_LAG_MS, MODULE_ID } from '../config';
import { useBank } from '../hooks/useBank';
import { useRoomAct } from '../hooks/useClimb';
import { useFinish } from '../hooks/useFinish';
import { useLiveLink } from '../hooks/useLiveLink';
import { later } from '../hooks/quiet';
import { climbStart, climbTurn, shortCfg } from '../logic/climb';
import { planClimb } from '../logic/plan';
import { roomActive } from '../logic/rooms';
import type { ClimbRoom, ClimbState, RoomState, Seat } from '../logic/types';
import { useSeats } from '../ui/who';
import { ClimbResult, useClimbBoard } from './ClimbBoard';
import { DuelLive } from './DuelLive';
import { Drifted, Loading } from './SessionScreen';

export function RoomScreen({ id }: { id: string }) {
  const room = useRoom<RoomState | null>(MODULE_ID, id, null);
  const { state } = room;
  if (room.loading) return <Loading title="Trivia Tides" />;
  if (!state) return <Drifted title="Trivia Tides" line="This room has emptied out." />;
  if (state.kind === 'duel') return <DuelLive id={id} room={room} state={state} />;
  if (state.climb) return <ShortClimb id={id} room={room} state={state} climb={state.climb} />;
  return <Setup id={id} room={room} state={state} />;
}

/** Seat 0's phone deals; the other steps in only if nothing has happened for a while. */
function Setup({ id, room, state }: { id: string; room: Room<RoomState | null>; state: ClimbRoom }) {
  const nav = useNav();
  const me = useMe();
  const bank = useBank();
  const { online } = useConnection();
  const people = useSeats(state.seats);
  const seat = state.seats[0] === me.id ? 0 : 1;
  const latest = useRef(room);
  latest.current = room;
  useEffect(() => {
    if (bank.status !== 'ready' || !online) return;
    const timer = setTimeout(() => {
      const cfg = shortCfg(state.launch.rounds);
      void bank.draw({ tier: cfg.tiers[0]!, seed: `${id}:${newId()}` }).then((first) => latest.current.update((s) => (
        s?.kind === 'climb' && s.phase === 'setup' ? { ...s, phase: 'play', touchedAt: now(), climb: climbStart(cfg, first) } : s
      ))).catch(later('starting the short climb'));
    }, seat === 0 ? 0 : DRIVER_LAG_MS);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bank.status, online, id, seat]);
  return (
    <SessionShell title="Short climb" me={me} partner={people[seat === 0 ? 1 : 0]} onExit={() => leaveTo(state.launch.returnTo)}>
      {online ? <div className="flex flex-col gap-4" aria-busy="true"><Skeleton height={150} /><Skeleton height={56} /><Skeleton height={56} /></div>
        : <EmptyState icon="🧗" title="The climb starts once you are back online." action={undefined} />}
      <button type="button" className="sr-only" onClick={() => nav.go('/')}>Back to the tides</button>
    </SessionShell>
  );
}

function ShortClimb({ id, room, state, climb }: { id: string; room: Room<RoomState | null>; state: ClimbRoom; climb: ClimbState }) {
  const nav = useNav();
  const me = useMe();
  const bank = useBank();
  const people = useSeats(state.seats);
  const mySeat: Seat = state.seats[0] === me.id ? 0 : 1;
  const act = useRoomAct(id, room, mySeat);
  const link = useLiveLink(id, 'question', false);
  const { body, footer, play } = useClimbBoard({ id, state: climb, mySeat, act }, people, bank);
  const over = climb.phase === 'over';
  const plan = useMemo(() => (over ? planClimb(id, state.seats, climb, true) : null), [over, id, state.seats, climb]);
  const finish = useFinish(plan, state.launch);
  const showing = over && !play.outcome;
  if (!over && !roomActive(state, now())) return <Drifted title="Short climb" line="This room has emptied out." />;
  const callIt = async (): Promise<void> => {
    if (await confirmDialog({ title: 'Call this climb here?', body: `It ends at step ${climb.best} for both of you, and that height counts.`, confirmLabel: 'Call it here', cancelLabel: 'Keep climbing' })) {
      await play.move({ t: 'stop' });
    }
  };
  const mine = climbTurn(climb) === mySeat;
  return (
    <SessionShell title="Short climb" me={me} partner={people[mySeat === 0 ? 1 : 0]} partnerState={link.partnerState}
      onExit={() => (over ? leaveTo(state.launch.returnTo) : nav.go('/'))} footer={over || !(mine || play.outcome) || !mine ? undefined : footer}
      {...(mine ? { menu: <Menu label="More" items={[{ label: 'Call it here', onSelect: () => void callIt() }]} /> } : {})}>
      {showing ? <ClimbResult short state={climb} finish={finish} primary={{ label: 'Back to Moonpath', onPress: () => leaveTo(finish.receipt?.returnTo ?? state.launch.returnTo) }} /> : body}
    </SessionShell>
  );
}
