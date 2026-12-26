// The sixty-second door: what is waiting, two games, and what the two of you have built up (spec 3.1).
import { useEffect, useRef, useState } from 'react';
import { ChevronRight, Ellipsis, Hash, LifeBuoy, Package, ShieldCheck } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection, useDoc, useMe } from '@/core/sdk';
import { day, useMySetting } from '@/core/services';
import { Button, Card, ListRow, Menu, Row, Screen, Section, Sheet, Stack, confirmDialog, formatRelative, toast } from '@/core/ui';
import { ComfortPanel, DeckCompleteCeremony, DeckProgress, PackShelf, useCustomCards } from '@/kits/party-deck-kit';
import type { Deck, DeckHandle } from '@/kits/party-deck-kit';
import { PartyError, barnacle, useSealedAll, useSealedStep, useSession } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { BubbleState } from '@/kits/party-stage-kit';
import { startedId } from '../components/Away';
import { BuoyArt } from '../components/BuoyLine';
import { DRAFTS, NUMBER_SETTING, PAIRS_ID } from '../config';
import { HOW_IT_WORKS } from '../content/lines';
import { pairDeck, seedDeck } from '../deck';
import { useCreate } from '../hooks/useCreate';
import { countMissed, useTallies } from '../hooks/useFinish';
import { nameOf, usePair, usePartnerHere } from '../hooks/usePair';
import { useWaveSessions } from '../hooks/useWaveSessions';
import { totalLines } from '../logic/tallies';
import { unbox } from '../logic/types';
import type { BuoySession, ClueSheet, DraftDoc } from '../logic/types';
import { NewSheet } from './NewSheet';

type Panel = 'packs' | 'comfort' | 'rules' | 'floating' | null;
const NUMBERS = ['No', 'One', 'Two', 'Three', 'Four', 'Five'];
const count = (n: number, one: string, more: string): string => `${NUMBERS[n] ?? n} ${n === 1 ? one : more}`;

export function Lobby({ dealing }: { dealing: boolean }) {
  const nav = useNav();
  const me = useMe();
  const { other } = usePair();
  const sessions = useWaveSessions();
  const create = useCreate();
  const { online, pendingWrites } = useConnection();
  const { mine: bottles, partnerWaiting } = useCustomCards(PAIRS_ID);
  const tallies = totalLines(useTallies());
  const [showNumber, setShowNumber] = useMySetting(NUMBER_SETTING, false);
  const partnerHere = usePartnerHere();
  const [panel, setPanel] = useState<Panel>(null);
  const [ceremonyClosed, setCeremonyClosed] = useState(false);
  const close = (): void => setPanel(null);

  // Totals that could not be added at the time (spec 5.3).
  const retried = useRef(false);
  useEffect(() => {
    if (!sessions.ready || retried.current) return;
    retried.current = true;
    countMissed(sessions.done, me.id).catch((err) => console.warn('[party-same-wave] totals', err));
  }, [sessions, me.id]);

  const openBuoy = sessions.resumeOf('buoy');
  const openEcho = sessions.resumeOf('echo');
  const waiting = [
    ...sessions.toReveal.map((s) => ({ s, kind: 'both' as const })),
    ...sessions.forMe.map((s) => ({ s, kind: 'theirs' as const })),
    ...sessions.resume.map((s) => ({ s, kind: 'empty' as const })),
  ];
  const mineOut = [...sessions.floating, ...sessions.resume.filter((s) => s.createdBy === me.id)];
  const full = !sessions.canBank;
  const go = (id: string | null): void => { if (id) nav.go(`/s/${id}`); };
  const oneEach = async (): Promise<void> => go(startedId(await create.startBuoy(1)));
  const five = async (pace: 'async' | 'live'): Promise<void> => go(startedId(await create.startEcho(pace)));
  const ceremony = create.pairs.justCompletedCycle ? pairDeck as Deck<unknown> : create.seeds.justCompletedCycle ? seedDeck as Deck<unknown> : null;

  return (
    <Screen title="Same Wave" subtitle="One clue. How close can you land?" actions={(
      <Menu label="More" icon={Ellipsis} items={[
        { label: 'Packs', icon: Package, onSelect: () => setPanel('packs') },
        { label: 'Comfort', icon: ShieldCheck, onSelect: () => setPanel('comfort') },
        { label: "Show the marker's number", icon: Hash, checked: showNumber, hint: showNumber ? 'On' : 'Off', onSelect: () => void setShowNumber(!showNumber) },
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
            { label: 'Warm up with Barnacle', onPress: () => nav.go('/warmup') },
            { label: 'Write a line', onPress: () => nav.go('/bottles') },
            { label: 'Take one back', onPress: () => setPanel('floating') },
          ]} />
        ) : null}

        {!full || openBuoy ? (
          <Card padded="lg">
            <Row gap={4} align="center" className="mb-4">
              <span className="shrink-0"><BuoyArt size={60} /></span>
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold leading-tight">Buoy</h2>
                <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2">One clue. One line. How close can you land?</p>
              </div>
            </Row>
            {openBuoy ? <Button block size="lg" onClick={() => go(openBuoy.id)}>Carry on</Button>
              : create.pairs.status === 'error' ? <Tangled deck={create.pairs} /> : (
                <Row gap={2}>
                  <Button className="flex-1" size="lg" loading={create.pairs.status === 'loading'} onClick={() => nav.go('/new')}>Start a run</Button>
                  <Button className="flex-1" size="lg" variant="secondary" loading={create.pairs.status === 'loading' || create.busy === 'buoy'} onClick={() => void oneEach()}>One line each</Button>
                </Row>
              )}
          </Card>
        ) : null}

        {!full || openEcho ? (
          <Card padded="lg">
            <Row gap={4} align="center" className="mb-4">
              <EchoArt />
              <div className="min-w-0">
                <h2 className="font-display text-2xl font-semibold leading-tight">Echo</h2>
                <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2">Three words each. Count the ones you share.</p>
              </div>
            </Row>
            {openEcho ? <Button block size="lg" variant="secondary" onClick={() => go(openEcho.id)}>Carry on</Button>
              : create.seeds.status === 'error' ? <Tangled deck={create.seeds} /> : (
                <Stack gap={2}>
                  <Button block size="lg" variant="secondary" loading={create.seeds.status === 'loading' || create.busy === 'echo'} onClick={() => void five('async')}>Five seeds</Button>
                  {partnerHere ? <Button block variant="ghost" onClick={() => void five('live')}>Five seeds, right now</Button> : null}
                </Stack>
              )}
          </Card>
        ) : null}

        <Card padded={false}>
          {sessions.floating.length > 0 ? (
            <ListRow leading={<SealedBubble state="mine" size="sm" label="" />} chevron onClick={() => setPanel('floating')}
              title={`${sessions.floating.length} sealed and floating`} subtitle="Each one surfaces when you are both in" />
          ) : null}
          {full ? null : <ListRow leading="🦪" chevron clamp={false} onClick={() => nav.go('/warmup')} title="Warm up with Barnacle" subtitle="Three of his clues. About a minute." />}
          <ListRow leading="🍾" chevron clamp={false} onClick={() => nav.go('/bottles')} title={`Write a line for ${nameOf(other)}`}
            subtitle={[`${bottles.filter((b) => !b.dealtAt).length || 'None'} of yours adrift`, partnerWaiting > 0 ? `Some from ${other.name} are out there too` : null].filter(Boolean).join('. ')} />
        </Card>

        <Section title="Between you" action={<Button size="sm" variant="ghost" iconRight={ChevronRight} onClick={() => nav.go('/history')}>Past runs</Button>}>
          {tallies.length > 0 ? (
            <Card><Stack gap={1.5}>{tallies.map((t) => <p key={t} className="nums text-[0.9375rem] leading-snug">{t}</p>)}</Stack></Card>
          ) : <p className="text-[0.9375rem] text-ink-2">{!sessions.ready ? ' ' : waiting.length + sessions.floating.length === 0 ? 'Nothing sealed yet. Start a run?' : 'Your first run is still out on the water.'}</p>}
        </Section>

        <div>
          <p aria-hidden="true" className="mb-1.5 text-sm font-bold text-ink-2">Your way through the lines</p>
          <DeckProgress deck={pairDeck as Deck<unknown>} compact />
        </div>
        {!online && pendingWrites > 0 ? <p className="text-center text-sm text-ink-2">Saved on this phone, will sync</p> : null}
      </Stack>

      <NewSheet open={dealing} create={create} sessions={sessions} />
      <Sheet open={panel === 'packs'} onClose={close} title="Packs"><PackShelf deck={pairDeck as Deck<unknown>} /></Sheet>
      <Sheet open={panel === 'comfort'} onClose={close} title="Comfort"><ComfortPanel /></Sheet>
      <Sheet open={panel === 'rules'} onClose={close} title="How it works">
        <ul className="flex flex-col gap-3 pb-2">{HOW_IT_WORKS.map((r) => <li key={r} className="leading-snug">{r}</li>)}</ul>
      </Sheet>
      <Sheet open={panel === 'floating'} onClose={close} title="Sealed and floating">
        {mineOut.length > 0
          ? <Card padded={false} variant="flat">{mineOut.map((s) => <FloatingRow key={s.id} session={s} />)}</Card>
          : <p className="pb-2 text-ink-2">Nothing is floating right now.</p>}
      </Sheet>
      {ceremony && !ceremonyClosed ? <DeckCompleteCeremony deck={ceremony} onClose={() => setCeremonyClosed(true)} /> : null}
    </Screen>
  );
}

function Tangled({ deck }: { deck: Pick<DeckHandle<unknown>, 'retry'> }) {
  return (
    <div role="alert" className="flex items-center justify-between gap-3">
      <p className="text-[0.9375rem] font-semibold">The deck got tangled. Try again.</p>
      <Button variant="secondary" onClick={deck.retry}>Retry</Button>
    </div>
  );
}

function EchoArt() {
  return (
    <svg width="45" height="60" viewBox="0 0 45 60" aria-hidden="true" className="shrink-0 text-accent">
      {[14, 30, 46].map((y, i) => <path key={y} d={`M3 ${y} q6.5 -9 13 0 t13 0 t13 0`} fill="none" stroke="currentColor" strokeWidth="5" strokeLinecap="round" opacity={1 - i * 0.28} />)}
    </svg>
  );
}

const kindOf = (s: PartySession): string => (s.mode === 'echo' ? `Echo, ${count(s.steps.length, 'seed', 'seeds').toLowerCase()}`
  : `Buoy, ${count((s as BuoySession).config.perGiver, 'line', 'lines').toLowerCase()} each`);

/** What the next move is, in words (spec 3.1). */
function useNextMove(session: PartySession, kind: BubbleState): string {
  const { me } = usePair();
  const echo = useSealedAll(session.id).mine.length;
  const theirs = useSealedStep<ClueSheet>(session.id, 0).partner;
  const draft = useDoc<DraftDoc>(DRAFTS, `${session.id}.${me.id}`).data;
  if (kind === 'both') return 'A reveal is ready to pop';
  if (session.mode === 'echo') {
    return kind === 'theirs' && echo === 0 ? `${count(session.steps.length, 'seed word is', 'seed words are')} waiting`
      : `Carry on, seed ${Math.min(session.steps.length, echo + 1)} of ${session.steps.length}`;
  }
  const each = (session as BuoySession).config.perGiver;
  if (!(session.sealed[me.id] ?? []).includes(0)) {
    return kind === 'theirs' ? count(each, 'line wants your clue', 'lines want your clues')
      : `Carry on, clue ${Math.min(each, Object.keys(unbox(draft?.c)).length + 1)} of ${each}`;
  }
  if (session.pace === 'live') return 'Your live run is still open';
  const clues = Object.values(theirs?.answer?.c ?? {}).filter((c) => c !== null).length;
  return clues > 0 ? count(clues, 'clue is waiting for your marker', 'clues are waiting for your marker') : 'Your move is waiting';
}

function WaitingRow({ session, kind, onOpen }: { session: PartySession; kind: BubbleState; onOpen: () => void }) {
  const { partner, other } = usePair();
  return (
    <ListRow leading={<SealedBubble state={kind} who={other} size="sm" label="" />} title={useNextMove(session, kind)} chevron clamp={false} onClick={onOpen}
      subtitle={`${kindOf(session)}, ${session.createdBy === partner?.id ? `from ${other.name}` : 'started by you'}, ${formatRelative(session.createdAt)}`} />
  );
}

function FloatingRow({ session }: { session: PartySession }) {
  const { me, partner } = usePair();
  const { withdraw } = useSession(session.id);
  const [busy, setBusy] = useState(false);
  const mine = session.createdBy === me.id && (partner ? session.sealed[partner.id] ?? [] : []).length === 0;
  const takeBack = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this one back?', body: 'It sinks for both of you. Its lines stay played.', confirmLabel: 'Take it back', cancelLabel: 'Let it float' })) return;
    setBusy(true);
    try {
      await withdraw();
      toast('Taken back.');
    } catch (err) {
      setBusy(false);
      const code = err instanceof PartyError ? err.code : '';
      toast(code === 'too-late' ? 'Too late. Something of theirs is sealed already.' : code === 'offline' ? 'That needs a connection. Try again in a moment.' : 'That did not work. Try once more.', { tone: 'warn' });
    }
  };
  return (
    <ListRow title={kindOf(session)} subtitle={formatRelative(session.createdAt)}
      trailing={mine ? <Button size="sm" variant="secondary" loading={busy} onClick={() => void takeBack()}>Take it back</Button> : undefined} />
  );
}
