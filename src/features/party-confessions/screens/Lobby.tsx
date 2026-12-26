// The sixty-second door: what is waiting, two decks, and what the two of you have built up (spec 3.1).
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Ellipsis, LifeBuoy, Package, Settings2, ShieldCheck } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import {
  Button, Card, ListRow, Menu, Row, Screen, Section, SegmentedControl, Sheet, Stack, Switch, confirmDialog, formatRelative, toast,
} from '@/core/ui';
import { ComfortPanel, DeckCompleteCeremony, DeckProgress, PackShelf, useCustomCards } from '@/kits/party-deck-kit';
import { PartyError, barnacle, useSealedAll, useSession } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { BubbleState } from '@/kits/party-stage-kit';
import { RibbonGlyph, ShellGlyph } from '../components/glyphs';
import { useTitleShelf } from '../components/Waiting';
import { CASE_SECONDS, CASE_SETTING, CONFIRM_SETTING, NEVER_DECK_ID, QUICK_CARDS, WHICH_DECK_ID } from '../config';
import { HOW_IT_WORKS } from '../content/lines';
import { DECKS } from '../decks';
import type { ConfSessions } from '../hooks/useConfSessions';
import { useConfSessions } from '../hooks/useConfSessions';
import { fullStack, startedId, useCreate } from '../hooks/useCreate';
import type { Create } from '../hooks/useCreate';
import { repair, useTallies } from '../hooks/useFinish';
import { nameOf, usePair } from '../hooks/usePair';
import { totalsLine } from '../logic/tallies';
import { DECK_TITLES } from '../logic/types';
import type { ConfSession, DeckKey } from '../logic/types';
import { NewSheet } from './NewSheet';

type Panel = 'packs' | 'comfort' | 'settings' | 'rules' | 'floating' | null;
const BOTH: readonly DeckKey[] = ['which', 'never'];
const PITCH: Record<DeckKey, string> = {
  which: 'Which of you would? Tap. Find out if you agree.',
  never: 'Have you? Have they? Guess, pop, tell the story.',
};
const TIMERS = [{ value: '30', label: '30 seconds' }, { value: '60', label: '60 seconds' }, { value: '0', label: 'Off' }] as const;

export function Lobby({ dealing }: { dealing: DeckKey | null }) {
  const nav = useNav();
  const { me, other, seats } = usePair();
  const sessions = useConfSessions();
  const create = useCreate();
  const { online, pendingWrites } = useConnection();
  const which = useCustomCards(WHICH_DECK_ID);
  const never = useCustomCards(NEVER_DECK_ID);
  const tallies = useTallies();
  const shelf = useTitleShelf();
  const [panel, setPanel] = useState<Panel>(null);
  const [ceremony, setCeremony] = useState<DeckKey[]>([]);
  const close = (): void => setPanel(null);

  // Totals, titles and keepsakes that could not be written at the time (spec 4.10).
  const repaired = useRef(false);
  useEffect(() => {
    if (!sessions.ready || !seats || repaired.current) return;
    repaired.current = true;
    repair(sessions.done, me.id, seats).catch((err) => console.warn('[party-confessions] repairs', err));
  }, [sessions, me.id, seats]);

  const waiting = [
    ...sessions.toReveal.map((s) => ({ s, kind: 'both' as const })),
    ...sessions.forMe.map((s) => ({ s, kind: 'theirs' as const })),
    ...sessions.resume.map((s) => ({ s, kind: 'empty' as const })),
  ];
  const mineOut = [...sessions.floating, ...sessions.resume.filter((s) => s.createdBy === me.id)];
  const full = !sessions.canBank;
  const go = (id: string | null): void => { if (id) nav.go(`/s/${id}`); };
  const adrift = [...which.mine, ...never.mine].filter((c) => !c.dealtAt).length;
  const theirsAdrift = which.partnerWaiting + never.partnerWaiting > 0;
  const finishedDeck = BOTH.find((d) => create.decks[d].justCompletedCycle && !ceremony.includes(d));

  return (
    <Screen title="Otter Confessions" actions={(
      <Menu label="More" icon={Ellipsis} items={[
        { label: 'Packs', icon: Package, onSelect: () => setPanel('packs') },
        { label: 'Comfort', icon: ShieldCheck, onSelect: () => setPanel('comfort') },
        { label: 'Settings', icon: Settings2, onSelect: () => setPanel('settings') },
        { label: 'How it works', icon: LifeBuoy, onSelect: () => setPanel('rules') },
      ]} />
    )}>
      <Stack gap={4}>
        <HostLine text={barnacle.line('welcome', day.today())} />

        {waiting.length > 0 ? (
          <Card padded={false} data-testid="waiting-stack">
            {waiting.map(({ s, kind }) => <WaitingRow key={s.id} session={s} kind={kind} onOpen={() => go(s.id)} />)}
          </Card>
        ) : null}

        {full ? (
          <WaitingPanel headline="Three are already floating." actions={[
            { label: 'Write a bottle', onPress: () => nav.go('/bottles?deck=which') },
            { label: 'Look back at past tides', onPress: () => nav.go('/history') },
            { label: 'Take one back', onPress: () => setPanel('floating') },
          ]} />
        ) : null}

        {BOTH.map((deck) => <DeckCard key={deck} deck={deck} full={full} sessions={sessions} create={create} onGo={go} />)}

        <Card padded={false}>
          {sessions.floating.length > 0 ? (
            <ListRow leading={<SealedBubble state="mine" size="sm" label="" />} chevron onClick={() => setPanel('floating')}
              title={`${sessions.floating.length} ${sessions.floating.length === 1 ? 'stack' : 'stacks'} sealed and floating`} subtitle="Each one pops when you are both in" />
          ) : null}
          <Menu label="Write a bottle" items={[
            { label: 'A Which Otter? prompt', onSelect: () => nav.go('/bottles?deck=which') },
            { label: 'A Never Have I Otter statement', onSelect: () => nav.go('/bottles?deck=never') },
          ]} trigger={(t) => (
            <button type="button" {...t} className="flex min-h-14 w-full items-center gap-3 px-4 py-3 text-left">
              <span aria-hidden="true" className="flex w-10 flex-none justify-center text-2xl">🍾</span>
              <span className="min-w-0 flex-1 leading-snug">
                <span className="block font-bold [overflow-wrap:anywhere]">Write one for {nameOf(other)}</span>
                <span className="block text-sm text-ink-2">{adrift || 'None'} of yours adrift{theirsAdrift ? `. Some from ${other.name} are out there too` : ''}</span>
              </span>
              <ChevronRight size={18} aria-hidden="true" className="flex-none text-ink-3" />
            </button>
          )} />
        </Card>

        <Section title="Between you">
          {tallies.sessions > 0 || tallies.stories > 0
            ? <Card><p className="nums leading-snug">{totalsLine(tallies)}</p></Card>
            : <p className="text-[0.9375rem] text-ink-2">{sessions.ready ? 'No titles yet. Deal one?' : ' '}</p>}
          <Row gap={2} className="mt-1">
            <Button size="sm" variant="ghost" className="flex-1" iconRight={ChevronRight} onClick={shelf}>The title shelf</Button>
            <Button size="sm" variant="ghost" className="flex-1" iconRight={ChevronRight} onClick={() => nav.go('/history')}>Past tides</Button>
          </Row>
        </Section>

        <div>
          <p aria-hidden="true" className="mb-1.5 text-sm font-bold text-ink-2">Your way through the decks</p>
          <Stack gap={2}>{BOTH.map((d) => <DeckProgress key={d} deck={DECKS[d]} compact />)}</Stack>
        </div>
        {!online && pendingWrites > 0 ? <p className="text-center text-sm text-ink-2">Saved on this phone, will sync</p> : null}
      </Stack>

      <NewSheet deck={dealing} create={create} sessions={sessions} />
      <Sheet open={panel === 'packs'} onClose={close} title="Packs">
        <Stack gap={5}>{BOTH.map((d) => <section key={d}><h3 className="mb-2 font-display text-lg font-semibold">{DECK_TITLES[d]}</h3><PackShelf deck={DECKS[d]} /></section>)}</Stack>
      </Sheet>
      <Sheet open={panel === 'comfort'} onClose={close} title="Comfort"><ComfortPanel /></Sheet>
      <Sheet open={panel === 'settings'} onClose={close} title="Settings" description="Just for you, on all your phones."><Settings /></Sheet>
      <Sheet open={panel === 'rules'} onClose={close} title="How it works">
        <Stack gap={5}>
          {BOTH.map((d) => (
            <section key={d}>
              <h3 className="mb-2 font-display text-lg font-semibold">{DECK_TITLES[d]}</h3>
              <ol className="flex flex-col gap-2.5">
                {HOW_IT_WORKS[d].map((r, i) => (
                  <li key={r} className="flex gap-3 leading-snug"><span aria-hidden="true" className="nums font-display font-semibold leading-snug text-primary">{i + 1}</span><span>{r}</span></li>
                ))}
              </ol>
            </section>
          ))}
        </Stack>
      </Sheet>
      <Sheet open={panel === 'floating'} onClose={close} title="Sealed and floating">
        {mineOut.length > 0
          ? <Card padded={false} variant="flat">{mineOut.map((s) => <FloatingRow key={s.id} session={s} />)}</Card>
          : <p className="pb-2 text-ink-2">Nothing is floating right now.</p>}
      </Sheet>
      {finishedDeck ? <DeckCompleteCeremony deck={DECKS[finishedDeck]} onClose={() => setCeremony((l) => [...l, finishedDeck])} /> : null}
    </Screen>
  );
}

function DeckCard(p: { deck: DeckKey; full: boolean; sessions: ConfSessions; create: Create; onGo: (id: string | null) => void }) {
  const nav = useNav();
  const { deck, create } = p;
  const handle = create.decks[deck];
  const open = p.sessions.resumeOf(deck);
  if (p.full && !open) return null;
  const loading = handle.status === 'loading';
  return (
    <Card padded="lg" data-deck={deck}>
      <Row gap={3} align="center" className="mb-4">
        {deck === 'which' ? <RibbonGlyph size={46} className="flex-none text-shell" /> : <ShellGlyph full size={46} className="flex-none text-accent" />}
        <div className="min-w-0">
          <h2 className="font-display text-2xl font-semibold leading-tight">{DECK_TITLES[deck]}</h2>
          <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2">{PITCH[deck]}</p>
        </div>
      </Row>
      {open ? <CarryOn session={open} onOpen={() => p.onGo(open.id)} />
        : handle.status === 'error' ? (
          <div role="alert" className="flex items-center justify-between gap-3">
            <p className="text-[0.9375rem] font-semibold">The deck got tangled. Try again.</p>
            <Button variant="secondary" onClick={handle.retry}>Retry</Button>
          </div>
        ) : (
          <Row gap={2}>
            <Button className="flex-1 px-3" size="lg" loading={loading} onClick={() => nav.go(`/new?deck=${deck}`)}>Deal {fullStack(deck)}</Button>
            <Button className="flex-1 px-3" size="lg" variant="secondary" loading={loading || create.busy === deck}
              onClick={() => void create.start(deck, QUICK_CARDS).then((r) => p.onGo(startedId(r)))}>Quick three</Button>
          </Row>
        )}
    </Card>
  );
}

function useProgress(session: ConfSession): { at: number; of: number } {
  const { mine } = useSealedAll(session.id);
  return { at: Math.min(session.steps.length, mine.length + 1), of: session.steps.length };
}

function WaitingRow({ session, kind, onOpen }: { session: ConfSession; kind: BubbleState; onOpen: () => void }) {
  const { partner, other } = usePair();
  const { at, of } = useProgress(session);
  const left = of - at + 1;
  const title = kind === 'both' ? 'A reveal is ready to pop'
    : kind === 'theirs' ? (left === 1 ? 'A bubble is waiting for you' : `${left} bubbles waiting for you`) : `Carry on, ${at} of ${of}`;
  return (
    <ListRow leading={<SealedBubble state={kind} who={other} count={kind === 'theirs' ? left : undefined} size="sm" label="" />} title={title} chevron clamp={false} onClick={onOpen}
      subtitle={`${DECK_TITLES[session.config.deck]}, ${session.createdBy === partner?.id ? `from ${other.name}` : 'dealt by you'}, ${formatRelative(session.createdAt)}`} />
  );
}

function CarryOn({ session, onOpen }: { session: ConfSession; onOpen: () => void }) {
  const { at, of } = useProgress(session);
  return <Button block size="lg" onClick={onOpen}>{`Carry on (${at} of ${of})`}</Button>;
}

function FloatingRow({ session }: { session: ConfSession }) {
  const { me, partner } = usePair();
  const { withdraw } = useSession(session.id);
  const [busy, setBusy] = useState(false);
  const mine = session.createdBy === me.id && (partner ? session.sealed[partner.id] ?? [] : []).length === 0;
  const takeBack = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this one back?', body: 'It sinks for both of you. The cards in it stay played.', confirmLabel: 'Take it back', cancelLabel: 'Let it float' })) return;
    setBusy(true);
    try {
      await withdraw();
      toast('Taken back.');
    } catch (err) {
      setBusy(false);
      const code = err instanceof PartyError ? err.code : '';
      toast(code === 'too-late' ? 'Too late. They have already sealed something.' : code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'That did not work. Try once more.', { tone: 'warn' });
    }
  };
  return (
    <ListRow title={DECK_TITLES[session.config.deck]} subtitle={`${session.steps.length === 1 ? 'One card' : `${session.steps.length} cards`}, ${formatRelative(session.createdAt)}`}
      trailing={mine ? <Button size="sm" variant="secondary" loading={busy} onClick={() => void takeBack()}>Take it back</Button> : undefined} />
  );
}

function Settings() {
  const [timer, setTimer] = useMySetting<30 | 60 | 0>(CASE_SETTING, CASE_SECONDS);
  const [confirm, setConfirm] = useMySetting<boolean>(CONFIRM_SETTING, false);
  return (
    <Stack gap={5}>
      <div>
        <p className="mb-2 text-sm font-bold text-ink-2">Make-your-case timer</p>
        <SegmentedControl label="Make-your-case timer" options={TIMERS} value={String(timer) as '30' | '60' | '0'} onChange={(v) => void setTimer(Number(v) as 30 | 60 | 0)} />
        <p className="mt-2 text-sm text-ink-2">It only ever starts when one of you taps it, and nothing is scored.</p>
      </div>
      <Switch label="Confirm before sealing" value={confirm} onChange={(v) => void setConfirm(v)}
        description={confirm ? 'Nothing seals until you press the seal.' : 'Answers seal themselves a moment after your tap.'} />
    </Stack>
  );
}
