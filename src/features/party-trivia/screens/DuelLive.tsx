// The live Duel, one phase at a time. The room document decides what is on screen.
import { useEffect, useMemo, useRef, useState } from 'react';
import { Check } from 'lucide-react';
import { floatText, haptics, sfx } from '@/core/fx';
import { useSyncedClock, useSyncedCountdown, type Room } from '@/core/live';
import { useNav } from '@/core/nav';
import { now, useMe } from '@/core/sdk';
import { Button, Chip, Menu, confirmDialog, cx, toast } from '@/core/ui';
import { CountdownRing, HostLine, PartnerOtter, SessionShell, WaitingPanel, partySfx, type OtterMood, type Who } from '@/kits/party-stage-kit';
import { DUEL_ROUNDS, DWELL_MS, LOBBY_PATIENCE_MS, PICK_MS, TIEBREAK_ROUND } from '../config';
import { categoryOf } from '../content';
import { useBank } from '../hooks/useBank';
import { tierWord, useDuelRoom, type DuelPlay } from '../hooks/useDuelRoom';
import { useFinish } from '../hooks/useFinish';
import { useLiveLink } from '../hooks/useLiveLink';
import { createLeg, createLiveRoom } from '../hooks/useStart';
import { useRooms } from '../hooks/useTriviaSessions';
import { windowOf } from '../logic/duel';
import { planDuel } from '../logic/plan';
import { roomActive } from '../logic/rooms';
import { livePick, summaryOfRoom } from '../logic/score';
import type { DuelRoom, DuelSummary, RoomState } from '../logic/types';
import { CategoryTiles } from '../ui/CategoryTiles';
import { LockBar } from '../ui/LockBar';
import { NumberPad } from '../ui/NumberPad';
import { OptionList } from '../ui/OptionList';
import { PayoffPanel, withUnit } from '../ui/PayoffPanel';
import { QuestionCard } from '../ui/QuestionCard';
import { ScoreStrip } from '../ui/ScoreStrip';
import { useSeats } from '../ui/who';
import { DuelResult } from './DuelResult';
import { Drifted } from './SessionScreen';
import { PACE_WORDS } from './sheets';

/** Drives its own frames, so the rest of the screen does not have to. */
function Ring({ openAt, total, calm }: { openAt: number; total: number; calm: boolean }) {
  useSyncedClock('frame', true);
  const left = Math.max(0, Math.min(total, openAt + total - now()));
  const second = Math.ceil(left / 1000);
  const last = useRef(second);
  useEffect(() => {
    if (second < last.current && second <= 3 && second > 0) sfx.play('tick', { volume: 0.6 });
    last.current = second;
  }, [second]);
  return <CountdownRing ms={left} total={total} calm={calm} size={52} />;
}
function PickBar({ until }: { until: number }) {
  useSyncedClock('frame', true);
  const share = Math.max(0, Math.min(1, (until - now()) / PICK_MS));
  return <div aria-hidden="true" className="h-1.5 overflow-hidden rounded-full bg-line"><div className="h-full origin-left rounded-full bg-tone" style={{ transform: `scaleX(${share})` }} /></div>;
}

export function DuelLive({ id, room, state }: { id: string; room: Room<RoomState | null>; state: DuelRoom }) {
  const nav = useNav();
  const me = useMe();
  const bank = useBank();
  const people = useSeats(state.seats);
  const play = useDuelRoom(id, room, state, bank);
  const other = people[play.seat === 0 ? 1 : 0];
  const asking = state.phase === 'question' && !play.iAnswered;
  const link = useLiveLink(id, asking ? 'question' : 'other', state.phase === 'question' && play.theyAnswered);
  const summary = useMemo(() => summaryOfRoom(state), [state]);

  if (summary) return <LiveOver id={id} state={state} summary={summary} other={other} partnerState={link.partnerState} />;
  if (play.closed) return <Drifted title="Live Duel" line="This room has emptied out." />;

  const callIt = async (): Promise<void> => {
    const sure = await confirmDialog({ title: 'Call this Duel here?', body: 'It closes for both of you, with no result and no record.', confirmLabel: 'Call it here', cancelLabel: 'Keep playing' });
    if (sure) { await play.close(); nav.go('/'); }
  };
  const shell = {
    title: 'Live Duel', me, partner: other, partnerState: link.partnerState, onExit: () => nav.go('/'),
    menu: <Menu label="More" items={[{ label: 'Call it here', onSelect: () => void callIt() }]} />,
  };
  if (state.phase === 'lobby') return <SessionShell {...shell}><Ready id={id} room={room} state={state} play={play} people={people} other={other} /></SessionShell>;

  const steps = { step: Math.min(state.roundNo, DUEL_ROUNDS) - 1, steps: DUEL_ROUNDS };
  if (state.startAt && play.at < state.startAt) return <SessionShell {...shell}><Countdown startAt={state.startAt} /></SessionShell>;
  if (state.phase === 'pick') {
    const mine = state.picker === play.seat;
    return (
      <SessionShell {...shell} {...steps}>
        <ScoreStrip people={people} scores={state.scores} picker={state.picker!} note={`${state.roundNo} of ${DUEL_ROUNDS}`} />
        <div data-phase="pick" data-picker={mine ? 'me' : 'them'} className="flex flex-col gap-3">
          <h2 className="px-1 font-display text-2xl font-semibold leading-tight text-ink">{mine ? 'Your pick' : `${other.name} is choosing`}</h2>
          {state.roundNo === DUEL_ROUNDS ? <p className="px-1 text-base font-bold text-ink-2">Spring tide: double points.</p> : null}
          {state.pickBy ? <PickBar until={state.pickBy} /> : null}
          <CategoryTiles offer={state.offer ?? []} tier={tierWord(state.roundNo)} busy={play.picking} {...(mine && bank.status === 'ready' ? { onPick: play.pickCategory } : {})} />
        </div>
      </SessionShell>
    );
  }
  return <Round key={room.roundKey} state={state} play={play} people={people} other={other} shell={{ ...shell, ...steps }} onCall={callIt} />;
}

function Ready({ id, room, state, play, people, other }: { id: string; room: Room<RoomState | null>; state: DuelRoom; play: DuelPlay; people: readonly [Who, Who]; other: Who }) {
  const nav = useNav();
  const bank = useBank();
  const link = useLiveLink(id, 'other', false);
  const [since, setSince] = useState(() => now());
  const [dealing, setDealing] = useState(false);
  const here = link.present();
  useEffect(() => { if (here) setSince(now()); }, [here, play.at]);
  const flags = play.seat === 0 ? [room.ready.mine, room.ready.theirs] : [room.ready.theirs, room.ready.mine];
  const asLeg = async (): Promise<void> => {
    if (dealing) return;
    setDealing(true);
    try {
      const leg = await createLeg(bank);
      await play.close();
      nav.go(`/s/${leg}`, { replace: true });
    } catch (error) {
      console.error('[party-trivia] could not turn the room into a leg', error);
      toast('That did not start. Give it another try.');
      setDealing(false);
    }
  };
  const ready = room.ready.mine;
  return (
    <div data-phase="lobby" className="flex flex-col gap-4">
      <HostLine text="Seven rounds. The last one counts double." />
      <div className="flex justify-center"><Chip>{PACE_WORDS[state.pace].label}</Chip></div>
      <p className="text-center text-base text-ink-2">{PACE_WORDS[state.pace].line}</p>
      <ul className="grid grid-cols-2 gap-3">
        {people.map((who, i) => (
          <li key={who.id} data-ready={flags[i]} className={cx('flex flex-col items-center gap-2 rounded-card border-2 bg-surface p-4 text-center', flags[i] ? 'border-good' : 'border-line')}>
            <PartnerOtter who={who} size={64} mood={flags[i] ? 'delighted' : 'idle'} silent />
            <span className="max-w-full truncate font-bold text-ink">{who.name}</span>
            <span className={cx('flex items-center gap-1 text-sm font-bold', flags[i] ? 'text-ink' : 'text-ink-2')}>{flags[i] ? <><Check size={16} className="text-good" aria-hidden="true" /> Ready</> : 'Not just yet'}</span>
          </li>
        ))}
      </ul>
      <Button size="lg" block variant={ready ? 'secondary' : 'primary'} aria-pressed={ready} onClick={() => { haptics.light(); partySfx.seal(); void room.setReady(!ready).catch(() => toast('No connection just now.')); }}>
        {ready ? "You're ready" : 'Ready'}
      </Button>
      {!here && play.at - since > LOBBY_PATIENCE_MS ? (
        <WaitingPanel headline="The water is calm in here. Another way to play it?" actions={[
          { label: 'Play it as a leg instead', hint: 'You now, the other half whenever', onPress: () => void asLeg() },
          { label: 'Keep waiting', onPress: () => setSince(now()) },
          { label: 'Close the room', onPress: () => void play.close().then(() => nav.go('/')) },
        ]} />
      ) : null}
      <span className="sr-only" role="status">{room.ready.theirs ? `${other.name} is ready.` : ''}</span>
    </div>
  );
}

function Countdown({ startAt }: { startAt: number }) {
  const count = useSyncedCountdown(startAt);
  const label = count?.label ?? '';
  useEffect(() => { if (label) { sfx.play('tick'); haptics.light(); } }, [label]);
  return (
    <div data-phase="countdown" role="status" aria-live="assertive" className="flex min-h-[50vh] flex-col items-center justify-center gap-3">
      <p className="text-lg font-bold text-ink-2">Seven rounds coming up</p>
      <p key={label} className="tt-fade nums font-display text-[7rem] font-semibold leading-none text-tone">{label || '3'}</p>
    </div>
  );
}

function Round({ state, play, people, other, shell, onCall }: {
  state: DuelRoom; play: DuelPlay; people: readonly [Who, Who]; other: Who;
  shell: Omit<Parameters<typeof SessionShell>[0], 'children' | 'footer'>; onCall: () => void;
}) {
  const step = state.item!;
  const [pick, setPick] = useState<number | null>(null);
  const [guess, setGuess] = useState('');
  const [patient, setPatient] = useState(false);
  const spots = [useRef<HTMLSpanElement>(null), useRef<HTMLSpanElement>(null)] as const;
  const tb = state.roundNo === TIEBREAK_ROUND;
  const double = state.roundNo === DUEL_ROUNDS;
  const window = windowOf(state.pace, state.roundNo);
  const open = state.openAt !== undefined && play.at >= state.openAt;
  const { answers, washed } = play;
  const [p0, p1] = play.points;
  const scores: [number, number] = [state.scores[0] + p0, state.scores[1] + p1];

  useEffect(() => { if (double && !open) sfx.play('whoosh'); }, [double, open]);
  const told = useRef(false);
  useEffect(() => {
    if (!answers || washed || told.current || tb) return;
    told.current = true;
    [p0, p1].forEach((n, seat) => { const el = spots[seat]?.current; if (el) floatText(`+${n}`, el); });
    // Fires once, when this round is revealed.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answers, washed]);

  const moods = ([0, 1] as const).map((seat): OtterMood => (!answers || washed || tb ? 'idle' : livePick(answers[seat]) === step.a ? 'delighted' : 'curious')) as [OtterMood, OtterMood];
  const strip = <ScoreStrip people={people} scores={scores} moods={moods} refs={spots} {...(state.picker !== undefined && !tb ? { picker: state.picker } : {})} note={tb ? 'level' : `${state.roundNo} of ${DUEL_ROUNDS}`} />;

  if (!open && !play.iAnswered) {
    const category = categoryOf(step.cat);
    return (
      <SessionShell {...shell}>
        {strip}
        <div data-phase="card" className="tt-rise flex min-h-[40vh] flex-col items-center justify-center gap-3 rounded-card bg-tone-soft p-6 text-center">
          <span aria-hidden="true" className="text-6xl">{tb ? '⚖️' : category.glyph}</span>
          <h2 className="font-display text-3xl font-semibold leading-tight text-ink">{tb ? 'The tide-breaker' : category.title}</h2>
          <p className="text-base font-bold text-ink-2">{tb ? 'You are level. Nearer guess takes it.' : double ? 'Spring tide: double points' : `Round ${state.roundNo} of ${DUEL_ROUNDS}`}</p>
        </div>
      </SessionShell>
    );
  }
  if (washed || (play.hiddenForMe && !answers)) {
    return (
      <SessionShell {...shell}>{strip}
        <div data-phase="washed" role="status" className="tt-fade flex min-h-[30vh] flex-col items-center justify-center gap-2 rounded-card bg-surface-2 p-6 text-center">
          <span aria-hidden="true" className="text-5xl">🌊</span>
          <p className="font-display text-xl font-semibold leading-snug text-ink">{washed ? 'That one washed out. Fresh question coming.' : 'Sitting this one out.'}</p>
        </div>
      </SessionShell>
    );
  }

  if (answers) {
    const mine = answers[play.seat];
    const theirs = answers[play.seat === 0 ? 1 : 0];
    const canNext = play.revealedAt !== null && play.at - play.revealedAt >= DWELL_MS;
    const right = livePick(mine) === step.a;
    const myPts = play.points[play.seat];
    const theirPts = play.points[play.seat === 0 ? 1 : 0];
    return (
      <SessionShell {...shell} footer={<Button size="lg" block disabled={!canNext} loading={play.moving} onClick={play.next}>{tb || (double && scores[0] !== scores[1]) ? 'See how it went' : 'Next'}</Button>}>
        {strip}
        <div data-phase="reveal" className="flex flex-col gap-4">
          <QuestionCard step={step} {...(tb ? { eyebrow: 'The tide-breaker' } : {})}>
            {tb ? null : <OptionList step={step} reveal={{ fresh: true, picks: [{ who: people[play.seat], me: true, pick: livePick(mine) }, { who: other, me: false, pick: livePick(theirs) }] }} />}
          </QuestionCard>
          <PayoffPanel step={step} correct={tb ? null : right}
            extra={tb ? `You: ${mine.n == null ? 'no guess' : withUnit(mine.n)} · ${other.name}: ${theirs.n == null ? 'no guess' : withUnit(theirs.n)}` : `You +${myPts} · ${other.name} +${theirPts}`} />
        </div>
      </SessionShell>
    );
  }

  const locked = play.iAnswered;
  const chosen = locked ? play.mine?.pick ?? null : pick;
  const lock = (): void => {
    partySfx.seal();
    haptics.light();
    play.answer(step.num ? { n: Number(guess) } : { pick: pick! });
  };
  return (
    <SessionShell {...shell} footer={locked ? <p role="status" className="py-3 text-center text-base font-bold text-ink">Locked in.</p>
      : <LockBar ready={step.num ? guess !== '' : pick !== null} onLock={lock} />}>
      {strip}
      <div data-phase="question" className="flex flex-col gap-4">
        <QuestionCard step={step} {...(tb ? { eyebrow: 'The tide-breaker. Nearer guess takes it.' } : {})}
          {...(window && !locked ? { badge: <Ring openAt={state.openAt!} total={window} calm={state.pace === 'easy'} /> } : {})}>
          {step.num ? <NumberPad value={locked ? String(play.mine?.n ?? '') : guess} onChange={setGuess} {...(step.num.unit ? { unit: step.num.unit } : {})} disabled={locked} />
            : <OptionList step={step} value={chosen} onChange={setPick} locked={locked} />}
        </QuestionCard>
        {play.theyAnswered ? <div className="flex justify-center"><Chip>{other.name} is in</Chip></div> : null}
      </div>
      {play.paused && !patient ? (
        <div role="alertdialog" aria-label="Paused" className="flex flex-col gap-3 rounded-card border-2 border-line-strong bg-surface p-4 shadow-card" data-phase="paused">
          <p className="text-base font-bold leading-snug text-ink">Paused. {other.name}'s phone dipped under. This round picks up when they're back.</p>
          <div className="flex gap-2">
            <Button block onClick={() => setPatient(true)}>Keep waiting</Button>
            <Button block variant="ghost" onClick={onCall}>Call it here</Button>
          </div>
        </div>
      ) : null}
    </SessionShell>
  );
}

function LiveOver({ id, state, summary, other, partnerState }: { id: string; state: DuelRoom; summary: DuelSummary; other: Who; partnerState: 'away' | 'here' | 'thinking' | 'sealed' }) {
  const nav = useNav();
  const me = useMe();
  const rooms = useRooms();
  const [busy, setBusy] = useState(false);
  const plan = useMemo(() => planDuel(id, summary), [id, summary]);
  const finish = useFinish(plan);
  const steps = useMemo(() => {
    const asked = state.log.map((row) => row.item);
    return state.tb ? [...asked, state.tb.item] : asked;
  }, [state]);
  const again = async (): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const open = rooms.find((r) => r.id !== id && r.state.kind === 'duel' && roomActive(r.state, now()));
      nav.go(`/r/${open?.id ?? await createLiveRoom(me.id, other.id, state.pace)}`, { replace: true });
    } catch (error) {
      console.error('[party-trivia] could not set up the next duel', error);
      toast('That one needs a connection. Try again in a moment.');
      setBusy(false);
    }
  };
  return (
    <SessionShell title="Live Duel" me={me} partner={other} partnerState={partnerState} onExit={() => nav.go('/')}>
      {finish.loading ? null : <DuelResult steps={steps} summary={summary} finish={finish} primary={{ label: 'Play again', onPress: () => void again() }} />}
    </SessionShell>
  );
}
