// Side by side: one phone, passed like a paddle (spec 3.4). Only the phone running the session writes it; the
// other one shows where it is and can take over.
import { useEffect, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { motion } from 'motion/react';
import type { Member } from '@/core/sdk';
import { rng } from '@/core/gamekit';
import { useNav } from '@/core/nav';
import { Button, Card, EmptyState, Menu, OtterAvatar, Row, Screen, Stack, TextArea, TextField, toast } from '@/core/ui';
import { canHandoff } from '@/kits/us-common-kit';
import { Paddle } from '../art/Paddle';
import { RaftScene } from '../art/Raft';
import { CLOSING_LINES, WEEK_CARDS, stepTitle } from '../content';
import { useRoomSession } from '../data';
import type { RoomSession } from '../data';
import { MAX } from '../logic/half';
import { beatsFor, holderOf, isCalmBeat, partOf, seats, stepOf, stepsOf } from '../logic/room';
import { isActiveRoom, isReadable } from '../logic/state';
import { checkPath } from '../model';
import { useRaft } from '../raft';
import type { Ask, CareCurrent, Check, RoomState } from '../types';
import { useFeel } from '../ui/Calm';
import { CurrentPicker } from '../ui/CurrentPicker';
import { HoldPair } from '../ui/HoldPair';
import { NotchCeremony } from '../ui/NotchCeremony';
import { NudgeTable, useNudge } from '../ui/Nudge';
import { PeekNotes } from '../ui/NoteChips';
import { GivenThanks, ThanksFields, ThanksTray, useThanksDrop } from '../ui/Thanks';
import { TideRing, useRingFill } from '../ui/TideRing';
import { Drifted, HandoffButtons, Loading, RangeLine, StepDots, StepTitle, useNote } from '../ui/bits';
import { useWakeLock } from '../ui/useWakeLock';
import { BreatherPage, BreatherSheet } from './Breather';
import { PartnerGateScreen } from './Start';
import { TopicBeat } from './TopicBeats';

/** How the session ended on this phone, just now. The document itself keeps no trace of a topic. */
interface Ending { together: boolean; calm: boolean }

export function Room({ id }: { id: string }): ReactElement {
  const nav = useNav();
  const { checks, loaded, now, me } = useRaft();
  const [ending, setEnding] = useState<Ending | null>(null);
  const check = checks.find((c) => c.id === id);
  const room = check?.data.room;
  const known = !!check && !!room && isReadable(check) && !check.data.deletedAt;
  const over = known && !isActiveRoom(check, now);
  const leave = over && !ending;
  useEffect(() => {
    if (leave) nav.go(checkPath(id), { replace: true });
  }, [leave, nav, id]);
  if (!loaded || leave) return <Loading />;
  if (!known) return <Drifted />;
  return (
    <PartnerGateScreen>
      {(partner) => (ending ? <Closing check={check} partner={partner} ending={ending} />
        : room.host === me.id ? <Player check={check} room={room} partner={partner} onEnding={setEnding} />
          : <Elsewhere check={check} room={room} />)}
    </PartnerGateScreen>
  );
}

/** The other phone while the session runs. */
function Elsewhere({ check, room }: { check: Check; room: RoomState }): ReactElement {
  const nav = useNav();
  const session = useRoomSession(check);
  const { partnerName, now } = useRaft();
  const [moving, setMoving] = useState(false);
  const here = (
    <Button variant="ghost" loading={moving} onClick={() => { setMoving(true); void session.takeOver().finally(() => setMoving(false)); }}>Continue here</Button>
  );
  if (room.breather) return <BreatherPage check={check} room={room} here={false} extra={here} onClose={() => nav.go('/', { replace: true })} />;
  return (
    <Screen title="Raft Check" back={() => nav.go('/', { replace: true })}>
      <EmptyState icon="🛶" title={`Side by side on ${partnerName}'s phone.`} body={now - room.lastAt > 3_600_000 ? 'It kept your place.' : 'Put this one down for a bit.'}
        action={<div className="flex flex-col gap-1"><Button variant="secondary" onClick={() => nav.go('/prep')}>My notes</Button>{here}</div>} />
    </Screen>
  );
}

// ── the player ───────────────────────────────────────────────────────────────────────────────────────────

function Player({ check, room, partner, onEnding }: { check: Check; room: RoomState; partner: Member; onEnding(e: Ending): void }): ReactElement {
  const nav = useNav();
  const feel = useFeel();
  const { me, prefs } = useRaft();
  const session = useRoomSession(check);
  const [asking, setAsking] = useState(false);
  useWakeLock(prefs.awake && !room.breather);

  const people = { [me.id]: me, [partner.id]: partner };
  const order = seats(room.firstUp, [me.id, partner.id]);
  const beats = beatsFor(room.length, room.topics, order);
  const at = beats.indexOf(room.beat);
  const following = beats[at + 1];
  const holderId = holderOf(room.beat, order);
  const holder = holderId ? people[holderId] : null;
  const listener = holder ? (holder.id === me.id ? partner : me) : null;
  const step = stepOf(room.beat);
  const hadTopic = Object.values(room.topics ?? {}).some(Boolean);

  const close = (): void => nav.go('/', { replace: true });
  const stop = (): void => {
    session.act({ type: 'setAside' });
    toast('Set aside. Nothing owed.');
    close();
  };
  const finish = (together: boolean): void => {
    onEnding({ together, calm: hadTopic });
    session.act({ type: 'finish', together });
  };

  if (room.breather) {
    return <BreatherPage check={check} room={room} here onClose={close} onAgain={() => setAsking(true)} extra={<BreatherSheet open={asking} onClose={() => setAsking(false)} onPick={(backAt) => session.act({ type: 'breather', backAt })} />} />;
  }

  const steps = stepsOf(room.length);
  const dots = step === 'close' ? steps.length - 1 : steps.indexOf(step);
  const title = step === 'close' ? 'Paddle down.' : stepTitle(step, room.length);
  const passes = holder !== null && following !== undefined && stepOf(following) === step;
  const nextHolder = following ? holderOf(following, order) : null;
  const forward = (): void => {
    if (nextHolder !== holderId && nextHolder && following && !isCalmBeat(following)) {
      feel.play('whoosh', 0.4);
      feel.touch('medium');
    }
    session.act({ type: 'next' });
  };
  const menu = (
    <Menu label="More for this session" items={[
      { label: 'Need a breather', onSelect: () => setAsking(true) },
      { label: 'Back a step', disabled: at <= 0, onSelect: () => session.act({ type: 'back' }) },
      { label: 'Skip this step', disabled: step === 'close', onSelect: () => session.act({ type: 'skipStep' }) },
      'divider',
      { label: 'Stop here for tonight', onSelect: stop },
    ]} />
  );
  const sheet = <BreatherSheet open={asking} onClose={() => setAsking(false)} onPick={(backAt) => session.act({ type: 'breather', backAt })} />;
  const header = <StepDots count={steps.length} at={dots} label={title} />;

  if (isCalmBeat(room.beat)) {
    return (
      <>
        <TopicBeat check={check} room={room} session={session} people={[me, partner]} speaker={holder} listener={listener} header={header} actions={menu} onClose={close} onBreather={() => setAsking(true)} title={title} />
        {sheet}
      </>
    );
  }
  const footer = step === 'close' ? <Button variant="ghost" block onClick={() => finish(false)}>Finish quietly</Button>
    : <Button size="lg" block onClick={forward}>{passes && nextHolder ? `Pass the paddle to ${people[nextHolder].name}` : 'Next'}</Button>;
  return (
    <Screen title="Side by side" back={close} backLabel="Close, keep our place" actions={menu} headerExtra={header} footer={footer}>
      <p className="sr-only" role="status" aria-live="polite">{holder ? `${holder.name} has the paddle. ${title}.` : step === 'close' ? title : `You have the paddle together. ${title}.`}</p>
      <Stack gap={5}>
        {step !== 'close' && <HolderBand room={room} holder={holder} order={[people[order[0]], people[order[1]]]} />}
        <div key={room.beat} className="rc-fade flex flex-col gap-5">
          <StepTitle id={room.beat} big className="text-center">{title}</StepTitle>
          <RangeLine />
          <Beat check={check} room={room} session={session} holder={holder} partner={partner} />
          {step === 'close' && <HoldPair people={[people[order[0]], people[order[1]]]} onBoth={() => { feel.play('place'); feel.touch('success'); finish(true); }} />}
        </div>
      </Stack>
      {sheet}
    </Screen>
  );
}

/** Whose turn it is: by name, by otter, by colour, and by where the paddle has slid to. */
function HolderBand({ room, holder, order }: { room: RoomState; holder: Member | null; order: readonly [Member, Member] }): ReactElement {
  const { prefs, notches } = useRaft();
  const { still } = useFeel();
  const fill = useRingFill(room, prefs.ring);
  const full = fill === 1;
  const seat = holder ? order.findIndex((m) => m.id === holder.id) : -1;
  const color = holder?.color ?? 'var(--oh-together)';
  return (
    <div className="rc-art relative overflow-hidden rounded-card border border-line bg-surface shadow-card">
      <motion.div key={holder?.id ?? 'both'} aria-hidden="true" className="absolute inset-0 opacity-15" style={{ background: color, transformOrigin: seat === 1 ? 'right' : 'left' }}
        initial={still ? false : { scaleX: 0 }} animate={{ scaleX: 1 }} transition={{ duration: 0.38, ease: [0.22, 1, 0.36, 1] }} />
      <div className="relative flex items-center justify-between px-3 pt-3">
        {order.map((m, i) => (
          <TideRing key={m.id} size={76} color={holder ? m.color : color} fill={!holder || holder.id === m.id ? fill : null}>
            <span className={holder && holder.id !== m.id ? 'opacity-60' : ''} style={i === 1 ? { transform: 'scaleX(-1)' } : undefined}><OtterAvatar look={m.otter} size={56} mood={holder?.id === m.id ? 'happy' : 'calm'} /></span>
          </TideRing>
        ))}
        <motion.div aria-hidden="true" className="absolute top-9 left-1/2 w-32" initial={false} animate={{ x: seat === 0 ? '-86%' : seat === 1 ? '-14%' : '-50%', rotate: seat === 0 ? -8 : seat === 1 ? 8 : 0 }}
          transition={still ? { duration: 0 } : { duration: 0.38, ease: [0.22, 1, 0.36, 1] }}><Paddle notches={notches} className="block w-full" /></motion.div>
      </div>
      <div className="relative px-4 pt-1 pb-3 text-center">
        <p className="font-display text-xl break-words text-ink">{holder ? `${holder.name} has the paddle` : 'You have the paddle together'}</p>
        <p className="text-sm text-ink-2">{full ? 'Take what you need.' : fill === null ? 'Take the time you like.' : holder ? 'About a minute each' : 'A few minutes, the two of you'}</p>
      </div>
    </div>
  );
}

// ── ordinary beats ───────────────────────────────────────────────────────────────────────────────────────

interface BeatProps { check: Check; room: RoomState; session: RoomSession; holder: Member | null; partner: Member }

function Beat(p: BeatProps): ReactElement | null {
  switch (partOf(p.room.beat)) {
    case 'thanks': return <ThanksBeat {...p} />;
    case 'well': return <WellBeat {...p} />;
    case 'week': return <WeekBeat {...p} />;
    case 'ask': return <AskBeat {...p} />;
    case 'plan': return <PlanBeat {...p} />;
    default: return null;
  }
}
function useNames(holder: Member | null): { me: string; partner: string } {
  const { me, partner, partnerName } = useRaft();
  if (!holder || holder.id === me.id) return { me: me.name, partner: partnerName };
  return { me: partner?.name ?? partnerName, partner: me.name };
}

function ThanksBeat({ check, holder, partner }: BeatProps): ReactElement {
  const { me } = useRaft();
  const mine = holder?.id === me.id;
  const nudge = useNudge(check.id, 'thanks', useNames(holder), false);
  return (
    <>
      {mine && <ThanksTray title={`From ${partner.name}. Turn them over and read them out.`} />}
      <div className="flex flex-col gap-3">
        <p className="text-center text-lg text-ink-2">Now one out loud.</p>
        <NudgeTable nudge={nudge} />
      </div>
      {mine ? <DropOne /> : <p className="text-center text-sm text-balance text-ink-2">Want to keep it? Drop it in the jar from your own phone.</p>}
      {mine && <PeekNotes step="thanks" />}
    </>
  );
}

/** Optional, and always signed by whoever owns this phone. */
function DropOne(): ReactElement {
  const [text, setText] = useState('');
  const [current, setCurrent] = useState<CareCurrent | undefined>();
  const [given, setGiven] = useState<{ id: string; text: string } | null>(null);
  const drop = useThanksDrop(text, current, setGiven);
  if (given) return <GivenThanks thanks={given} fresh />;
  return (
    <Jot label="Write it down too" help="It goes in the jar with your name on it.">
      <ThanksFields text={text} current={current} onChange={(t, c) => { setText(t); setCurrent(c); }} />
      <Button block disabled={!text.trim()} loading={drop.busy} onClick={drop.drop}>Drop it in the jar</Button>
    </Jot>
  );
}

function Jot({ label = 'Jot it down', help = 'Only if you want it in the log.', open = false, children }: { label?: string; help?: string; open?: boolean; children: ReactNode }): ReactElement {
  const [started] = useState(open);
  return (
    <details open={started} className="rounded-card border border-line bg-surface px-4">
      <summary className="min-h-11 cursor-pointer py-2.5 font-bold text-ink">{label}</summary>
      <div className="flex flex-col gap-3 pb-4"><p className="text-sm text-ink-2">{help}</p>{children}</div>
    </details>
  );
}

function WellBeat({ check, session, holder }: BeatProps): ReactElement {
  const { me } = useRaft();
  const nudge = useNudge(check.id, 'well', useNames(holder), false);
  const who = holder?.id ?? me.id;
  const saved = check.data.sides?.[who]?.well;
  const [text, setText] = useNote(saved?.text ?? '', (t) => session.saveSide(who, { well: t.trim() ? { ...(nudge ? { q: nudge.text } : {}), text: t.trim() } : null }));
  return (
    <>
      <NudgeTable nudge={nudge} />
      <Jot open={!!saved}><TextArea label={`${holder?.name ?? 'Your'} notes`} hideLabel value={text} maxLength={MAX.well} minRows={2} onChange={setText} placeholder="Big or tiny. Tiny is good." /></Jot>
      {who === me.id && <PeekNotes step="well" />}
    </>
  );
}

function WeekBeat({ check, session }: BeatProps): ReactElement {
  const [cards] = useState(() => rng(`${check.id}/week`).sample(WEEK_CARDS, 3));
  const [text, setText] = useNote(check.data.shared?.week ?? '', (t) => session.saveShared({ week: t.trim() || null }));
  return (
    <>
      <ul className="flex flex-col gap-3">
        {cards.map((c, i) => (
          <li key={c}><Card><p className="flex items-center gap-3 font-display text-xl leading-snug text-ink"><span aria-hidden="true" className="grid size-9 flex-none place-items-center rounded-pill bg-tone-soft text-base">{['🗓️', '🌊', '🧭'][i]}</span>{c}</p></Card></li>
        ))}
      </ul>
      <div className="flex flex-col gap-2">
        <TextArea label="One note for both of you" value={text} maxLength={MAX.sharedWeek} minRows={2} onChange={setText} hint="Only if you want it in the log." />
        <HandoffButtons text={text} checkId={check.id} list />
      </div>
      <PeekNotes step="week" />
    </>
  );
}

function AskBeat({ check, session, holder }: BeatProps): ReactElement {
  const { me } = useRaft();
  const names = useNames(holder);
  const nudge = useNudge(check.id, 'ask', names, false);
  const who = holder?.id ?? me.id;
  const saved = check.data.sides?.[who]?.ask;
  const [currents, setCurrents] = useState<CareCurrent[]>(saved?.currents ?? []);
  const keep = (next: CareCurrent[], line: string): void => {
    const ask: Ask | null = next.length > 0 || line.trim() ? { currents: next, ...(line.trim() ? { line: line.trim() } : {}), ...(nudge ? { q: nudge.text } : {}) } : null;
    // A merge leaves keys it is not told about, so an emptied line has to be named.
    session.saveSide(who, { ask: ask && !ask.line ? ({ ...ask, line: null } as unknown as Ask) : ask });
  };
  const [line, setLine] = useNote(saved?.line ?? '', (t) => keep(currents, t));
  return (
    <>
      <NudgeTable nudge={nudge} />
      <Jot open={!!saved} help={`It sits on ${names.partner}'s Raft Check page for a week.`}>
        <CurrentPicker value={currents} onChange={(next) => { setCurrents(next); keep(next, line); }} />
        <TextField label="In your own words" value={line} maxLength={MAX.ask} placeholder="I'd love it if…" onChange={setLine} />
      </Jot>
      {who === me.id && <PeekNotes step="ask" />}
    </>
  );
}

function PlanBeat({ check, session }: BeatProps): ReactElement {
  const nav = useNav();
  const nudge = useNudge(check.id, 'plan', useNames(null), false);
  const [text, setText] = useNote(check.data.shared?.plan ?? '', (t) => session.saveShared({ plan: t.trim() || null }));
  return (
    <>
      <NudgeTable nudge={nudge} />
      <div className="flex flex-col gap-2">
        <TextField label="One line, if you like" value={text} maxLength={MAX.plan} placeholder="Pancakes on Saturday" onChange={setText} hint="Only if you want it in the log." />
        <Row gap={2} wrap>
          <HandoffButtons text={text} checkId={check.id} />
          {canHandoff('us-dates') && <Button size="sm" variant="secondary" icon="🎴" onClick={() => nav.open('us-dates', '/pile')}>Draw from the Date Deck</Button>}
        </Row>
      </div>
    </>
  );
}

// ── the last screen ──────────────────────────────────────────────────────────────────────────────────────

function Closing({ check, partner, ending }: { check: Check; partner: Member; ending: Ending }): ReactElement {
  const nav = useNav();
  const { me, notches } = useRaft();
  const [line] = useState(() => rng(`${check.id}/close`).pick(CLOSING_LINES.filter((l) => !ending.calm || l.calm)).text);
  const upTo = notches.indexOf(check.id) + 1;
  const jotted = Object.keys(check.data.shared ?? {}).length > 0 || Object.values(check.data.sides ?? {}).some((s) => s && Object.keys(s).length > 0);
  return (
    <Screen title="Raft Check" back={() => nav.go('/', { replace: true })}
      footer={<Row gap={2}>{jotted && <Button variant="ghost" onClick={() => nav.go(checkPath(check.id), { replace: true })}>What we jotted</Button>}<Button className="flex-1" onClick={() => nav.go('/', { replace: true })}>Back to the raft</Button></Row>}>
      <Stack gap={5}>
        <RaftScene left={partner} right={me} notches={notches} mood={ending.calm ? 'calm' : 'happy'} still={ending.calm} laid={ending.together && !ending.calm} />
        <StepTitle id="closed" big className="text-center">{line}</StepTitle>
        {ending.together && upTo > 0 && <NotchCeremony notches={notches.slice(0, upTo)} silent={ending.calm} />}
      </Stack>
    </Screen>
  );
}
