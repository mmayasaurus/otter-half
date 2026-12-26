// The front door: what is waiting, three things to start, and what the two of you have hauled in (spec 3.1).
import { useEffect, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { ChevronRight, Ellipsis, LifeBuoy, ShieldCheck } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection, useDoc, useMe } from '@/core/sdk';
import { day } from '@/core/services';
import { Button, Card, ListRow, Menu, Row, Screen, Section, Sheet, Stack, confirmDialog, formatRelative, toast } from '@/core/ui';
import { ComfortPanel, DeckCompleteCeremony, DeckProgress, useDeck } from '@/kits/party-deck-kit';
import type { Deck } from '@/kits/party-deck-kit';
import { PartyError, barnacle, rewardDeckComplete, useSession } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import type { BubbleState } from '@/kits/party-stage-kit';
import { DRAFTS, LOG, MODULE_ID, QUICK_FACTS } from '../config';
import { HOW_FACTS, HOW_TAILS } from '../content/tips';
import { categoryDeck, factDeck } from '../decks';
import { useCreate } from '../hooks/useCreate';
import { countMissed } from '../hooks/useFactsFinish';
import { useFactsSessions } from '../hooks/useFactsSessions';
import type { RoundItem } from '../hooks/useFactsSessions';
import { nameOf, usePair } from '../hooks/usePair';
import { useOpenCatch } from '../hooks/useSolo';
import { isStarted, newDraftId } from '../hooks/useTaleDraft';
import { useTailsLists } from '../hooks/useTails';
import type { TaleDraft } from '../logic/types';
import { startedId } from '../parts/Away';
import { FinGlyph, HookGlyph, MonocleGlyph } from '../parts/glyphs';
import { useTotalsStrip } from './History';
import { NewSheet } from './NewSheet';

type Panel = 'comfort' | 'rules' | 'floating' | null;

/** Pays once for a deck you two have been all the way through, and says so. */
function Ceremony({ deck }: { deck: Deck<unknown> }): JSX.Element | null {
  const { justCompletedCycle, cycle } = useDeck(deck);
  const [closed, setClosed] = useState(false);
  const paid = useRef(false);
  const show = justCompletedCycle && !closed;
  useEffect(() => {
    if (!show || paid.current) return;
    paid.current = true;
    rewardDeckComplete({ moduleId: MODULE_ID, deckId: deck.def.id, cycle: cycle - 1, deckTitle: deck.def.title })
      .catch((err) => { paid.current = false; console.warn(LOG, 'deck complete', err); });
  }, [show, deck, cycle]);
  return show ? <DeckCompleteCeremony deck={deck} onClose={() => setClosed(true)} /> : null;
}

function Pitch(p: { glyph: ReactNode; title: string; children: string }): JSX.Element {
  return (
    <Row gap={3} align="center" className="mb-4">
      <span aria-hidden="true" className="flex h-14 w-14 flex-none items-center justify-center rounded-full bg-primary-soft text-primary">{p.glyph}</span>
      <div className="min-w-0">
        <h2 className="font-display text-2xl font-semibold leading-tight">{p.title}</h2>
        <p className="mt-0.5 text-[0.9375rem] leading-snug text-ink-2">{p.children}</p>
      </div>
    </Row>
  );
}

export function Lobby({ dealing }: { dealing: boolean }): JSX.Element {
  const nav = useNav();
  const me = useMe();
  const { partner, other } = usePair();
  const sessions = useFactsSessions();
  const tails = useTailsLists();
  const create = useCreate();
  const { deck } = create;
  const openCatch = useOpenCatch();
  const { data: draft } = useDoc<TaleDraft>(DRAFTS, newDraftId(me.id));
  const { online, pendingWrites } = useConnection();
  const [panel, setPanel] = useState<Panel>(null);
  const close = (): void => setPanel(null);

  // Totals that could not be added at the time (spec 5.3).
  const retried = useRef(false);
  useEffect(() => {
    if (!sessions.ready || retried.current) return;
    retried.current = true;
    countMissed(sessions.done.map((i) => i.session), me.id).catch((err) => console.warn(LOG, 'totals', err));
  }, [sessions, me.id]);

  const resume = sessions.resume[0];
  const full = !sessions.canBank;
  const open = (id: string | null): void => { if (id) nav.go(`/s/${id}`); };
  const justOne = async (): Promise<void> => open(startedId(await create.startRound(QUICK_FACTS)));
  const castOff = async (): Promise<void> => {
    const id = openCatch ?? startedId(await create.startSolo());
    if (id) nav.go(`/solo/${id}`);
  };
  const from = ({ session: s }: RoundItem): string => `${s.config.facts.length === 1 ? 'One fishy fact' : `${s.config.facts.length} fishy facts`}, ${s.createdBy === me.id ? 'dealt by you' : `from ${other.name}`}, ${formatRelative(s.createdAt)}`;
  const row = (key: string, state: BubbleState, title: string, subtitle: string, to: string): JSX.Element => (
    <ListRow key={key} leading={<SealedBubble state={state} who={other} size="sm" label="" />} title={title} subtitle={subtitle} chevron clamp={false} onClick={() => nav.go(to)} />
  );
  const waiting = [
    ...sessions.reveal.map((i) => row(i.session.id, 'both', 'A reveal is ready to pop', from(i), `/s/${i.session.id}`)),
    ...sessions.lineup.map((i) => row(i.session.id, 'both', i.count === 1 ? 'A line-up is ready: find the truth' : `${i.count} line-ups ready: find the truth`, from(i), `/s/${i.session.id}`)),
    ...sessions.write.map((i) => row(i.session.id, 'theirs', i.count === 1 ? 'A fact needs your fake' : `${i.count} facts need your fake`, from(i), `/s/${i.session.id}`)),
    ...tails.landed.map((r) => row(r.id, 'both', 'Your last tale came back', `Tall Tails, the set is over`, `/tails/m/${r.id}`)),
    ...tails.myTurn.map((r) => row(r.id, r.match.state.phase === 'guess' ? 'theirs' : 'empty', r.match.state.phase === 'guess' ? `A tale from ${nameOf(other)} is waiting` : 'Your tale to tell',
      `Tall Tails, tale ${r.match.state.k + 1} of ${r.match.state.n}`, `/tails/m/${r.id}`)),
    ...sessions.resume.map((i) => row(i.session.id, 'empty', `Carry on: ${i.count} of ${i.session.config.facts.length} fakes`, from(i), `/s/${i.session.id}`)),
    ...(openCatch ? [row(openCatch, 'empty', 'A catch in progress', 'Barnacle is still holding the rod', `/solo/${openCatch}`)] : []),
  ];
  const tangled = (
    <div role="alert" className="flex items-center justify-between gap-3"><p className="text-[0.9375rem] font-semibold">The net got tangled. Try again.</p><Button variant="secondary" onClick={deck.retry}>Retry</Button></div>
  );
  const totals = useTotalsStrip();

  return (
    <Screen title="Something Fishy" subtitle="Hide your fib among Barnacle's" actions={(
      <Menu label="More" icon={Ellipsis} items={[
        { label: 'Comfort', icon: ShieldCheck, onSelect: () => setPanel('comfort') },
        { label: 'How it works', icon: LifeBuoy, onSelect: () => setPanel('rules') },
      ]} />
    )}>
      <Stack gap={4}>
        <HostLine text={barnacle.line('welcome', day.today())} />
        {waiting.length > 0 ? <Card padded={false} data-testid="waiting-stack">{waiting}</Card> : null}

        {full && !resume ? (
          <WaitingPanel headline="Three rounds are already floating." actions={[
            ...(partner && !tails.full ? [{ label: 'Start a Tall Tail', onPress: () => nav.go('/tails/new') }] : []),
            { label: 'Cast off with Barnacle', onPress: () => void castOff() },
            { label: 'Take one back', onPress: () => setPanel('floating') },
          ]} />
        ) : (
          <Card padded="lg" data-testid="facts-card">
            <Pitch glyph={<HookGlyph size={30} />} title="Fishy Facts">Write a fake. Find the truth. Mind Barnacle's decoys.</Pitch>
            {resume ? <Button block size="lg" onClick={() => open(resume.session.id)}>Carry on</Button> : deck.status === 'error' ? tangled : (
              <Row gap={2}>
                <Button className="flex-1" size="lg" loading={deck.status === 'loading'} onClick={() => nav.go('/new')}>Deal 5</Button>
                <Button className="flex-1" size="lg" variant="secondary" loading={deck.status === 'loading' || create.busy === 'round'} onClick={() => void justOne()}>Just one</Button>
              </Row>
            )}
          </Card>
        )}

        <Card padded="lg" data-testid="tails-card">
          <Pitch glyph={<FinGlyph size={32} />} title="Tall Tails">Two truths, one fib. Stake your fins.</Pitch>
          {tails.full ? <p className="text-center font-semibold">Three sets are out at sea.</p>
            : <Button block size="lg" variant="secondary" onClick={() => nav.go('/tails/new')}>{isStarted(draft) ? 'Your tale is waiting to be written' : 'Start a set'}</Button>}
          {tails.out.length > 0 ? (
            <div className="mt-3 border-t border-line pt-1">
              {tails.out.map((r) => (
                <ListRow key={r.id} title={`Set out ${formatRelative(r.match.startedAt)}`} subtitle={`Tale ${r.match.state.k + 1} of ${r.match.state.n}`} chevron onClick={() => nav.go(`/tails/m/${r.id}`)} />
              ))}
              <p className="mt-1 text-sm text-ink-2">{tails.out.length === 1 ? 'A tale out there' : `${tails.out.length} tales out there`}</p>
            </div>
          ) : null}
        </Card>

        <Card data-testid="catch-card">
          <div className="flex items-center gap-3">
            <span aria-hidden="true" className="flex h-12 w-12 flex-none items-center justify-center rounded-full bg-surface-2 text-ink-2"><MonocleGlyph size={26} /></span>
            <div className="min-w-0 flex-1">
              <h2 className="font-display text-lg font-semibold leading-tight">Barnacle's Catch</h2>
              <p className="text-[0.9375rem] leading-snug text-ink-2">Three facts, just you and Barnacle.</p>
            </div>
            <Button variant="secondary" loading={create.busy === 'solo' || (deck.status === 'loading' && !openCatch)} disabled={deck.status === 'error' && !openCatch} onClick={() => void castOff()}>Cast off</Button>
          </div>
          <div className="mt-3 border-t border-line pt-3"><DeckProgress deck={factDeck as Deck<unknown>} compact /></div>
        </Card>

        {sessions.banked.length > 0 ? (
          <Card padded={false}>
            <ListRow leading={<SealedBubble state="mine" size="sm" label="" />} chevron clamp={false} onClick={() => setPanel('floating')}
              title={`${sessions.banked.length} ${sessions.banked.length === 1 ? 'round' : 'rounds'} sealed and floating`} subtitle="Each one opens up when you are both in" />
          </Card>
        ) : null}

        <Section title="Between you" action={<Button size="sm" variant="ghost" iconRight={ChevronRight} onClick={() => nav.go('/history')}>Look back</Button>}>
          {totals ?? <p className="text-[0.9375rem] text-ink-2">{sessions.ready ? 'Nothing fishy yet. Deal one?' : '\u00a0'}</p>}
        </Section>
        {!online && pendingWrites > 0 ? <p className="text-center text-sm text-ink-2">Saved on this phone, will sync</p> : null}
      </Stack>

      <NewSheet open={dealing} create={create} sessions={sessions} />
      <Sheet open={panel === 'comfort'} onClose={close} title="Comfort"><ComfortPanel /></Sheet>
      <Sheet open={panel === 'rules'} onClose={close} title="How it works">
        <Rules title="Fishy Facts" lines={HOW_FACTS} />
        <Rules title="Tall Tails" lines={HOW_TAILS} />
      </Sheet>
      <Sheet open={panel === 'floating'} onClose={close} title="Sealed and floating">
        {sessions.banked.length + sessions.resume.length > 0
          ? <Card padded={false} variant="flat">{[...sessions.banked, ...sessions.resume.filter((i) => i.session.createdBy === me.id)].map((i) => <FloatingRow key={i.session.id} item={i} />)}</Card>
          : <p className="pb-2 text-ink-2">Nothing is floating right now.</p>}
      </Sheet>
      <Ceremony deck={factDeck as Deck<unknown>} />
      <Ceremony deck={categoryDeck as Deck<unknown>} />
    </Screen>
  );
}

function Rules({ title, lines }: { title: string; lines: readonly string[] }): JSX.Element {
  return (
    <section className="pb-5">
      <h3 className="mb-2 font-display text-lg font-semibold">{title}</h3>
      <ol className="flex flex-col gap-2.5">
        {lines.map((r, i) => <li key={r} className="flex gap-3 leading-snug"><span aria-hidden="true" className="nums font-display text-lg font-semibold leading-snug text-primary">{i + 1}</span><span>{r}</span></li>)}
      </ol>
    </section>
  );
}

function FloatingRow({ item: { session } }: { item: RoundItem }): JSX.Element {
  const { partner } = usePair();
  const { withdraw } = useSession(session.id);
  const [busy, setBusy] = useState(false);
  const mine = (partner ? session.sealed[partner.id] ?? [] : []).length === 0;
  const n = session.config.facts.length;
  const takeBack = async (): Promise<void> => {
    if (!await confirmDialog({ title: 'Take this round back?', body: 'It sinks for both of you. The facts in it stay seen.', confirmLabel: 'Take it back', cancelLabel: 'Let it float' })) return;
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
    <ListRow title={n === 1 ? 'One fishy fact' : `${n} fishy facts`} subtitle={formatRelative(session.createdAt)}
      trailing={mine ? <Button size="sm" variant="secondary" loading={busy} onClick={() => void takeBack()}>Take it back</Button> : undefined} />
  );
}
