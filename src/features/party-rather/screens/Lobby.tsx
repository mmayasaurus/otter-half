// The sixty-second door: what is waiting, two ways in, and what the two of you have built up (spec 3.1).
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Ellipsis, Hourglass, LifeBuoy, Package, ShieldCheck } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection, useMe } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import {
  Button, Card, ListRow, Menu, Row, Screen, Section, SegmentedControl, Sheet, Stack, confirmDialog, formatRelative, toast,
} from '@/core/ui';
import { ComfortPanel, DeckCompleteCeremony, DeckProgress, PackShelf, useCustomCards } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';
import { PartyError, barnacle, useSealedAll, useSession } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { BubbleState } from '@/kits/party-stage-kit';
import { DECK_ID, PACE_SETTING, QUICK_CARDS } from '../config';
import { dilemmaDeck } from '../deck';
import { useCreate } from '../hooks/useCreate';
import { countMissed, useTallies } from '../hooks/useFinish';
import { nameOf, usePair, usePartnerHere } from '../hooks/usePair';
import { useRatherSessions } from '../hooks/useRatherSessions';
import type { SplitPace } from '../logic/run';
import { totalLines } from '../logic/tallies';
import { startedId } from '../parts/Away';
import { StormGlyph } from '../parts/StormGlyph';
import { NewSheet } from './NewSheet';

const RULES = [
  'Pick the one you would really choose, then guess what your partner picks.',
  'Seal it. Nobody sees anything until you have both sealed yours.',
  'Then both bubbles pop together. A missed guess is a new discovery.',
  'Skip whatever you like. A skipped card simply swims away for both of you.',
  'Split Second is the quick one: 20 pairs, no guessing, one shared meter.',
];
const PACES = [{ value: 'brisk', label: 'Brisk' }, { value: 'easy', label: 'Easy' }, { value: 'untimed', label: 'Untimed' }] as const;
const PACE_NOTES: Record<SplitPace, string> = {
  brisk: 'Three seconds for each pair.', easy: 'Five seconds for each pair.', untimed: 'No clock. A Skip button appears instead.',
};
const PITCH: Record<SplitPace, string> = {
  brisk: '20 quick picks. Three seconds each.', easy: '20 quick picks. Five seconds each.', untimed: '20 quick picks. No clock on yours.',
};
type Panel = 'packs' | 'comfort' | 'pace' | 'rules' | 'floating' | null;

const isSplit = (s: PartySession): boolean => s.mode === 'split-second';

export function Lobby({ dealing }: { dealing: boolean }) {
  const nav = useNav();
  const me = useMe();
  const { other } = usePair();
  const sessions = useRatherSessions();
  const create = useCreate();
  const { deck } = create;
  const { online, pendingWrites } = useConnection();
  const { mine: bottles, partnerWaiting } = useCustomCards(DECK_ID);
  const tallies = totalLines(useTallies());
  const [pace, setPace] = useMySetting<SplitPace>(PACE_SETTING, 'brisk');
  const partnerHere = usePartnerHere();
  const [panel, setPanel] = useState<Panel>(null);
  const [ceremonyClosed, setCeremonyClosed] = useState(false);
  const close = (): void => setPanel(null);

  // Totals that could not be added at the time (spec 5.3).
  const retried = useRef(false);
  useEffect(() => {
    if (!sessions.ready || retried.current) return;
    retried.current = true;
    countMissed(sessions.done, me.id).catch((err) => console.warn('[party-rather] totals', err));
  }, [sessions, me.id]);

  const openDilemmas = sessions.resumeOf('dilemmas');
  const openSplit = sessions.resumeOf('split-second');
  const waiting = [
    ...sessions.toReveal.map((s) => ({ s, kind: 'both' as const })),
    ...sessions.forMe.map((s) => ({ s, kind: 'theirs' as const })),
    ...sessions.resume.map((s) => ({ s, kind: 'empty' as const })),
  ];
  const mineOut = [...sessions.floating, ...sessions.resume.filter((s) => s.createdBy === me.id)];
  const full = !sessions.canBank;
  const go = (id: string | null): void => { if (id) nav.go(`/s/${id}`); };
  const justOne = async (): Promise<void> => go(startedId(await create.startDilemmas({ count: QUICK_CARDS })));
  const storm = async (): Promise<void> => go(openSplit ? openSplit.id : startedId(await create.startSplit(partnerHere ? 'live' : 'async')));
  const firstVisit = sessions.ready && waiting.length === 0 && sessions.floating.length === 0 && tallies.length === 0;

  return (
    <Screen title="Rather Otter" subtitle="Pick one. Guess theirs." actions={(
      <Menu label="More" icon={Ellipsis} items={[
        { label: 'Packs', icon: Package, onSelect: () => setPanel('packs') },
        { label: 'Comfort', icon: ShieldCheck, onSelect: () => setPanel('comfort') },
        { label: 'Split Second pace', icon: Hourglass, onSelect: () => setPanel('pace') },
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
            { label: 'Write a bottle', onPress: () => nav.go('/bottles') },
            { label: 'Look back at past tides', onPress: () => nav.go('/history') },
            { label: 'Take one back', onPress: () => setPanel('floating') },
          ]} />
        ) : null}

        {!full || openDilemmas ? (
          <Card padded="lg">
            <Row gap={3} align="center" className="mb-4">
              <SealedBubble state="both" size="md" label="" />
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold leading-tight">Dilemmas</h2>
                <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2">Pick one. Guess theirs. Say why, if you like.</p>
              </div>
            </Row>
            {openDilemmas ? <CarryOn session={openDilemmas} onOpen={() => go(openDilemmas.id)} />
              : deck.status === 'error' ? (
                <div role="alert" className="flex items-center justify-between gap-3">
                  <p className="text-[0.9375rem] font-semibold">The deck got tangled. Try again.</p>
                  <Button variant="secondary" onClick={deck.retry}>Retry</Button>
                </div>
              ) : (
                <Row gap={2}>
                  <Button className="flex-1" size="lg" loading={deck.status === 'loading'} onClick={() => nav.go('/new')}>Deal 7</Button>
                  <Button className="flex-1" size="lg" variant="secondary" loading={deck.status === 'loading' || create.busy === 'dilemmas'} onClick={() => void justOne()}>Just one</Button>
                </Row>
              )}
          </Card>
        ) : null}

        {!full || openSplit ? (
          <Card padded="lg">
            <Row gap={3} align="center" className="mb-4">
              <StormGlyph />
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold leading-tight">Split Second</h2>
                <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2">{PITCH[pace]}</p>
              </div>
            </Row>
            {create.splitOpen || openSplit
              ? <Button block size="lg" variant="secondary" loading={create.busy === 'split-second'} onClick={() => void storm()}>{openSplit ? 'Your storm is ready' : 'Start a storm'}</Button>
              : <p className="font-semibold">The storm is resting tonight.</p>}
          </Card>
        ) : null}

        <Card padded={false}>
          {sessions.floating.length > 0 ? (
            <ListRow leading={<SealedBubble state="mine" size="sm" label="" />} chevron onClick={() => setPanel('floating')}
              title={`${sessions.floating.length} ${sessions.floating.length === 1 ? 'stack' : 'stacks'} sealed and floating`} subtitle="Each one pops when you are both in" />
          ) : null}
          <ListRow leading="🍾" chevron clamp={false} onClick={() => nav.go('/bottles')} title={`Write a dilemma for ${nameOf(other)}`}
            subtitle={[`${bottles.length || 'None'} of yours adrift`, partnerWaiting > 0 ? `Some from ${other.name} are out there too` : null].filter(Boolean).join('. ')} />
        </Card>

        <Section title="Between you" action={<Button size="sm" variant="ghost" iconRight={ChevronRight} onClick={() => nav.go('/history')}>Past tides</Button>}>
          {tallies.length > 0 ? (
            <Card><Stack gap={1.5}>{tallies.map((t) => <p key={t} className="nums text-[0.9375rem] leading-snug">{t}</p>)}</Stack></Card>
          ) : <p className="text-[0.9375rem] text-ink-2">{!sessions.ready ? ' ' : firstVisit ? 'Nothing sealed yet. Deal one?' : 'Your first tide is still coming in.'}</p>}
        </Section>

        <div>
          <p aria-hidden="true" className="mb-1.5 text-sm font-bold text-ink-2">Your way through the deck</p>
          <DeckProgress deck={dilemmaDeck as Deck<unknown>} compact />
        </div>
        {!online && pendingWrites > 0 ? <p className="text-center text-sm text-ink-2">Saved on this phone, will sync</p> : null}
      </Stack>

      <NewSheet open={dealing} create={create} sessions={sessions} />
      <Sheet open={panel === 'packs'} onClose={close} title="Packs"><PackShelf deck={dilemmaDeck as Deck<unknown>} /></Sheet>
      <Sheet open={panel === 'comfort'} onClose={close} title="Comfort"><ComfortPanel /></Sheet>
      <Sheet open={panel === 'pace'} onClose={close} title="Split Second pace" description="Just for you. Your picks are compared, never your speed.">
        <SegmentedControl label="Split Second pace" options={PACES} value={pace} onChange={(v) => void setPace(v)} />
        <p className="mb-2 mt-3 text-[0.9375rem] text-ink-2">{PACE_NOTES[pace]}</p>
      </Sheet>
      <Sheet open={panel === 'rules'} onClose={close} title="How it works">
        <ol className="flex flex-col gap-3 pb-2">
          {RULES.map((r, i) => (
            <li key={r} className="flex gap-3 leading-snug"><span aria-hidden="true" className="nums font-display text-lg font-semibold leading-snug text-primary">{i + 1}</span><span>{r}</span></li>
          ))}
        </ol>
      </Sheet>
      <Sheet open={panel === 'floating'} onClose={close} title="Sealed and floating">
        {mineOut.length > 0
          ? <Card padded={false} variant="flat">{mineOut.map((s) => <FloatingRow key={s.id} session={s} />)}</Card>
          : <p className="pb-2 text-ink-2">Nothing is floating right now.</p>}
      </Sheet>
      {deck.justCompletedCycle && !ceremonyClosed ? <DeckCompleteCeremony deck={dilemmaDeck as Deck<unknown>} onClose={() => setCeremonyClosed(true)} /> : null}
    </Screen>
  );
}

function useProgress(session: PartySession): { at: number; of: number } {
  const { mine } = useSealedAll(session.id);
  return { at: Math.min(session.steps.length, mine.length + 1), of: session.steps.length };
}

function WaitingRow({ session, kind, onOpen }: { session: PartySession; kind: BubbleState; onOpen: () => void }) {
  const { partner, other } = usePair();
  const { at, of } = useProgress(session);
  const left = of - at + 1;
  const title = kind === 'both' ? 'A reveal is ready to pop'
    : isSplit(session) ? (kind === 'theirs' ? 'A 60-second storm is waiting' : 'Your storm is ready')
      : kind === 'theirs' ? (left === 1 ? 'A bubble is waiting for you' : `${left} bubbles waiting for you`) : `Carry on, ${at} of ${of}`;
  const what = isSplit(session) ? 'Split Second' : of === 1 ? 'One dilemma' : `${of} dilemmas`;
  return (
    <ListRow leading={<SealedBubble state={kind} who={other} size="sm" label="" />} title={title} chevron onClick={onOpen}
      subtitle={`${what}, ${session.createdBy === partner?.id ? `from ${other.name}` : 'dealt by you'}, ${formatRelative(session.createdAt)}`} />
  );
}

function CarryOn({ session, onOpen }: { session: PartySession; onOpen: () => void }) {
  const { at, of } = useProgress(session);
  return <Button block size="lg" onClick={onOpen}>{`Carry on (${at} of ${of})`}</Button>;
}

function FloatingRow({ session }: { session: PartySession }) {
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
    <ListRow title={isSplit(session) ? 'Split Second' : session.steps.length === 1 ? 'One dilemma' : `${session.steps.length} dilemmas`}
      subtitle={formatRelative(session.createdAt)}
      trailing={mine ? <Button size="sm" variant="secondary" loading={busy} onClick={() => void takeBack()}>Take it back</Button> : undefined} />
  );
}
