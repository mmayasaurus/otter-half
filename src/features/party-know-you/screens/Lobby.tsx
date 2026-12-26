// The front door: what is ready for me, then a new round in one tap.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { JSX, ReactNode } from 'react';
import { CircleHelp, List, MessageCircleHeart, Waves } from 'lucide-react';
import { haptics } from '@/core/fx';
import { link, useNav } from '@/core/nav';
import { useCollection, useConnection, usePresence } from '@/core/sdk';
import { useMutualOptIn, useMySetting } from '@/core/services';
import { Button, Card, EmptyState, IconButton, ListRow, Menu, PartnerGate, Screen, Section, SegmentedControl, Sheet, Skeleton, formatDay, toast } from '@/core/ui';
import { ComfortPanel, DeckProgress, useCustomCards, useTonight } from '@/kits/party-deck-kit';
import { PartyError, barnacle, matchLine, useModuleSessions } from '@/kits/party-play-kit';
import type { PartySession } from '@/kits/party-play-kit';
import { HostLine, SealedBubble, WaitingPanel } from '@/kits/party-stage-kit';
import { ReefMiniature } from '../components/ReefScene';
import { meDeck, usDeck } from '../decks';
import { piecesLine, totalsLine } from '../rules';
import { COLL, FULL_LENGTH, MODULE_ID, QUICK_LENGTH } from '../types';
import type { KyAside, KyMine, KyMode, KyRound } from '../types';
import { useReef } from '../useReef';
import { isWhole, usePair, useRound } from '../useRound';
import { SWIM_KEY, useStart } from '../useStart';
import type { StartResult } from '../useStart';
import { titleOf } from './AnswerFlow';
import { useSettle } from './Summary';

const HELP = [
  'Answer about you. Guess about them.', 'Nothing shows until you have both sealed.',
  "A guess that lands lights a tile. A guess that doesn't is a new discovery. Both grow the reef.", 'No points. Skip anything. Plenty more in the sea.',
];
const MODES: { mode: KyMode; title: string; line: string; glyph: string }[] = [
  { mode: 'both-ways', title: 'Both Ways', line: 'Answer for you, guess for them', glyph: '🔭' },
  { mode: 'about-us', title: 'About Us', line: 'Same question, two tellings', glyph: '🐚' },
];
const familyOf = (s: PartySession): 'me' | 'us' => (s.mode === 'about-us' ? 'us' : 'me');

/** A round seen to the end while offline is settled from here once the connection is back. */
function SettleQuietly({ id }: { id: string }): null {
  const round = useRound(id);
  useSettle(round, round.status === 'ready' && round.complete && round.revealed.length > 0 && round.live.every((i) => round.view.watched.has(i)));
  return null;
}

function ReadyRow({ bubble, title, line, onOpen }: { bubble: ReactNode; title: string; line: string; onOpen: () => void }): JSX.Element {
  return <ListRow leading={bubble} title={title} subtitle={line} clamp={false} onClick={onOpen} />;
}

export function Lobby(): JSX.Element {
  const nav = useNav();
  const { me, mine: self, partner } = usePair();
  const sessions = useModuleSessions(MODULE_ID);
  const reef = useReef();
  const { docs: rounds, loading } = useCollection<KyRound>(COLL.rounds);
  const { docs: asides } = useCollection<KyAside>(COLL.aside);
  const { docs: notes } = useCollection<KyMine>(COLL.my);
  const { online } = useConnection();
  const where = usePresence();
  const { tonight } = useTonight();
  const bottles = useCustomCards(meDeck.def.id);
  const swim = useMutualOptIn(SWIM_KEY);
  const [swimAsked, setSwimAsked] = useMySetting<boolean>('party-know-you.swimAsked', false);
  const [reefList, setReefList] = useMySetting<boolean>('party-know-you.reefList', false);
  const [lastMode, setLastMode] = useMySetting<KyMode>('party-know-you.lastMode', 'both-ways');
  const [length, setLength] = useMySetting<number>('party-know-you.lastLength', FULL_LENGTH);
  const [paceChoice, setPace] = useState<'live' | 'async' | null>(null);
  const [open, setOpen] = useState<'help' | 'comfort' | 'floating' | null>(null);
  const [dry, setDry] = useState<KyMode | null>(null);
  const starter = useStart();

  const together = tonight?.setting === 'together';
  const partnerIn = where.online && Boolean(where.at?.startsWith(link(MODULE_ID)));
  const canLive = where.online || together;
  const pace = canLive ? paceChoice ?? (together || partnerIn ? 'live' : 'async') : 'async';

  // Every waiting round once, in the order of the spec: pop, join, answer, carry on.
  const ready = useMemo(() => {
    const taken = new Set<string>();
    const once = (list: PartySession[]) => list.filter((s) => !taken.has(s.id) && Boolean(taken.add(s.id)));
    const theirs = (s: PartySession) => s.createdBy !== me;
    return {
      pop: once(sessions.toReveal), live: once([...sessions.forMe, ...sessions.resumable].filter((s) => s.pace === 'live' && theirs(s))),
      answer: once(sessions.forMe), carry: once(sessions.resumable),
    };
  }, [sessions.toReveal, sessions.forMe, sessions.resumable, me]);
  const some = ready.pop.length + ready.live.length + ready.answer.length + ready.carry.length > 0;
  const own = ready.carry.find((s) => s.createdBy === me);

  const outOf = (s: PartySession): number => s.steps.length - asides.filter((d) => d.id.startsWith(`${s.id}.`)).length;
  const questions = (s: PartySession): string => `${outOf(s)} ${outOf(s) === 1 ? 'question' : 'questions'}`;
  const progress = (s: PartySession): string => {
    const drafts = notes.find((d) => d.id === `${s.id}.${me}`)?.data?.drafts ?? {};
    const done = new Set([...(s.sealed[me] ?? []), ...Object.entries(drafts).filter(([, d]) => isWhole(d?.[0], familyOf(s))).map(([k]) => Number(k))]);
    return `${Math.min(done.size, outOf(s))} of ${outOf(s)}`;
  };
  const openRound = (s: PartySession) => { haptics.light(); nav.go(`/s/${s.id}`); };

  const begin = async (mode: KyMode) => {
    if (own && own.mode === mode) { openRound(own); return; }
    if (own) { toast('You have a round half answered. Here it is.'); openRound(own); return; }
    haptics.light();
    const r: StartResult = await starter.start(mode, length, pace === 'live');
    if (r === 'dry') { setDry(mode); return; }
    if (!r || r === 'full') return;
    void setLastMode(mode);
    nav.go(`/s/${r.id}`);
  };

  const lately = [...rounds].flatMap((d) => (d.data ? [{ id: d.id, r: d.data }] : [])).sort((x, y) => y.r.committedAt - x.r.committedAt).slice(0, 5);
  const known = new Set(sessions.recent.map((s) => s.id));
  const drifting = bottles.mine.filter((c) => c.dealtAt === undefined).length;
  const unsettled = notes.filter((d) => d.data && !d.data.settled && (d.data.watched?.length ?? 0) > 0).slice(-3).map((d) => d.id.slice(0, -me.length - 1));
  const { pieces } = reef.totals;
  const full = !sessions.canBank && !own && pace === 'async';
  const broken = MODES.filter((m) => starter.broken(m.mode));
  const askSwim = Boolean(partner) && rounds.length >= 3 && !swimAsked && !swim.mine && !swim.loading;

  if (loading || reef.loading) {
    return <Screen title="Know Your Otter"><div className="flex flex-col gap-4" aria-busy="true"><Skeleton height={210} /><Skeleton height={72} /><Skeleton height={120} /></div></Screen>;
  }
  const start = (
    <>
      {broken.length > 0 ? (
        <Card tone="warn" className="mb-3 flex flex-col items-start gap-2" role="alert">
          <p className="font-semibold">The question deck didn't open. Try again.</p>
          <Button size="sm" variant="secondary" onClick={starter.retry}>Try again</Button>
        </Card>
      ) : null}
      {dry ? (
        <WaitingPanel headline="The tide's out on this deck for now." actions={[
          { label: 'Try the other mode', onPress: () => { const other = dry === 'about-us' ? 'both-ways' : 'about-us'; setDry(null); void begin(other); } },
          { label: 'Write an "ask me this"', onPress: () => nav.go('/bottles') },
        ]} />
      ) : (
        <div className="flex flex-col gap-3">
          <div className="grid grid-cols-2 gap-3">
            {[...MODES].sort((x, y) => Number(y.mode === lastMode) - Number(x.mode === lastMode)).map((m) => (
              <Card key={m.mode} onClick={() => { void begin(m.mode); }} disabled={starter.busy || starter.broken(m.mode)} className="flex h-full flex-col items-start gap-1 text-left" data-start={m.mode}>
                <span aria-hidden="true" className="text-[2rem] leading-none">{m.glyph}</span>
                <span className="mt-1 font-display text-[1.1875rem] font-semibold leading-tight">{m.title}</span>
                <span className="text-[0.875rem] leading-snug text-ink-2">{m.line}</span>
              </Card>
            ))}
          </div>
          <SegmentedControl label="How many questions" value={length} onChange={(n) => { void setLength(n); }}
            options={[{ value: QUICK_LENGTH, label: `Quick dip (${QUICK_LENGTH})` }, { value: FULL_LENGTH, label: `Round (${FULL_LENGTH})` }]} />
          {canLive ? (
            <SegmentedControl label="When the bubbles pop" value={pace} onChange={setPace} size="sm"
              options={[{ value: 'live', label: 'Pop one by one' }, { value: 'async', label: 'Pop all at the end' }]} />
          ) : null}
        </div>
      )}
    </>
  );

  return (
    <Screen title="Know Your Otter" subtitle="Guess each other, grow a reef" actions={(
      <>
        <IconButton label="How it works" icon={CircleHelp} onClick={() => setOpen('help')} />
        <Menu label="Game settings" items={[
          { label: 'Comfort', icon: MessageCircleHeart, onSelect: () => setOpen('comfort') },
          { label: 'Swim cards: count me in', icon: Waves, checked: swim.mine, onSelect: () => { void swim.set(!swim.mine); void setSwimAsked(true); } },
          { label: 'Reef as a list by default', icon: List, checked: reefList, onSelect: () => { void setReefList(!reefList); } },
        ]} />
      </>
    )}>
      <div className="flex flex-col">
        {unsettled.map((id) => <SettleQuietly key={id} id={id} />)}
        <Card padded={false} className="overflow-hidden" data-reef-card="">
          <ReefMiniature areas={reef.totals.areas} colors={reef.colors} />
          <div className="flex items-center justify-between gap-3 p-4">
            <p className="min-w-0 font-semibold leading-snug">{pieces > 0 ? piecesLine(pieces) : 'Your reef starts with one round.'}</p>
            <Button size="sm" variant="secondary" className="flex-none whitespace-nowrap" onClick={() => nav.go('/reef')}>Visit the reef</Button>
          </div>
        </Card>

        {some ? (
          <Section title="Ready for you">
            <Card padded={false} data-ready="">
              {ready.pop.map((s) => <ReadyRow key={s.id} bubble={<SealedBubble state="both" who={partner ?? undefined} size="sm" />} title="Ready to pop" line={titleOf(familyOf(s))} onOpen={() => openRound(s)} />)}
              {ready.live.map((s) => <ReadyRow key={s.id} bubble={<SealedBubble state="theirs" who={partner ?? undefined} size="sm" />} title="A live round is open. Jump in." line={titleOf(familyOf(s))} onOpen={() => openRound(s)} />)}
              {ready.answer.map((s) => <ReadyRow key={s.id} bubble={<SealedBubble state="theirs" who={partner ?? undefined} size="sm" />} title="A round is ready for you" line={`${titleOf(familyOf(s))} · ${questions(s)}`} onOpen={() => openRound(s)} />)}
              {ready.carry.map((s) => <ReadyRow key={s.id} bubble={<SealedBubble state="empty" size="sm" />} title="Pick up where you left off" line={`${titleOf(familyOf(s))} · ${progress(s)}`} onOpen={() => openRound(s)} />)}
            </Card>
          </Section>
        ) : null}

        <Section title="Start a round">
          {rounds.length === 0 && !some ? <div className="mb-3"><HostLine text={barnacle.line('welcome', self.id)} /></div> : null}
          <PartnerGate title="Better with two otters" body="Invite yours and the first round is one tap away. The reef and the bottles are open already.">
            {full ? (
              <WaitingPanel headline="Three rounds are sealed and floating. That's a full raft." actions={[
                { label: 'Write an "ask me this"', onPress: () => nav.go('/bottles') }, { label: 'Visit the reef', onPress: () => nav.go('/reef') },
                { label: 'Back to the Sandbar', onPress: () => nav.open('party-sandbar') },
              ]} />
            ) : start}
          </PartnerGate>
        </Section>

        {askSwim ? (
          <Card tone="primary" className="mt-6" data-swim="">
            <p className="font-semibold leading-snug">Fancy the occasional deeper question?</p>
            <p className="mt-1 text-[0.9375rem] leading-snug text-ink-2">Swim cards join only when you both say yes, and nobody sees who said what.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button size="sm" onClick={() => { void swim.set(true); void setSwimAsked(true); }}>Count me in</Button>
              <Button size="sm" variant="ghost" onClick={() => { void setSwimAsked(true); }}>Staying in the Wade</Button>
            </div>
          </Card>
        ) : null}

        {sessions.mineWaiting.length > 0 ? (
          <Section title="Sealed and floating">
            <Card padded={false}>
              <ListRow leading={<SealedBubble state="mine" count={sessions.mineWaiting.length} size="sm" />} clamp={false}
                title={`${sessions.mineWaiting.length} ${sessions.mineWaiting.length === 1 ? 'round' : 'rounds'} floating`} onClick={() => setOpen('floating')} />
            </Card>
          </Section>
        ) : null}
        {!online ? <p className="mt-5 text-center text-[0.9375rem] text-ink-2">Sealed rounds pop when you're back online.</p> : null}

        {lately.length > 0 ? (
          <Section title="Lately">
            <Card padded={false} data-lately="">
              {lately.map(({ id, r }) => (
                <ListRow key={id} title={r.mode === 'about-us' ? 'About Us' : 'Both Ways'} clamp={false}
                  subtitle={`${r.mode === 'about-us' ? matchLine(r.totals.twins, r.totals.twins + r.totals.discoveries) : totalsLine(r.totals, ', ')} · ${formatDay(r.committedAt)}`}
                  onClick={known.has(id) ? () => nav.go(`/s/${id}`) : undefined} />
              ))}
            </Card>
          </Section>
        ) : null}

        <Section title="In the water">
          <Card padded={false}>
            <ListRow leading="🍾" title="Ask me this" clamp={false} onClick={() => nav.go('/bottles')}
              subtitle={drifting > 0 ? `${drifting} of yours drifting${bottles.partnerWaiting > 0 ? ', and some for you' : ''}` : bottles.partnerWaiting > 0 ? 'Some are drifting your way' : 'Write a question about you'} />
          </Card>
          <div className="mt-3 flex flex-col gap-2"><DeckProgress deck={meDeck} compact /><DeckProgress deck={usDeck} compact /></div>
        </Section>
      </div>

      <Sheet open={open === 'help'} onClose={() => setOpen(null)} title="How it works">
        <ol className="flex flex-col gap-3 pb-2">
          {HELP.map((line, i) => (
            <li key={line} className="flex items-start gap-3 leading-snug">
              <span aria-hidden="true" className="nums flex h-7 w-7 flex-none items-center justify-center rounded-full bg-primary-soft text-[0.875rem] font-extrabold text-ink">{i + 1}</span>
              <span className="pt-0.5">{line}</span>
            </li>
          ))}
        </ol>
      </Sheet>
      <Sheet open={open === 'comfort'} onClose={() => setOpen(null)} title="Comfort"><ComfortPanel /></Sheet>
      <Floating open={open === 'floating'} onClose={() => setOpen(null)} list={sessions.mineWaiting} partnerId={partner?.id} questions={questions} onOpen={(s) => { setOpen(null); openRound(s); }} />
    </Screen>
  );
}

function Floating({ open, onClose, list, partnerId, questions, onOpen }: {
  open: boolean; onClose: () => void; list: PartySession[]; partnerId?: string; questions: (s: PartySession) => string; onOpen: (s: PartySession) => void;
}): JSX.Element {
  return (
    <Sheet open={open} onClose={onClose} title="Sealed and floating" description="Each one pops by itself when both of you have sealed it.">
      {list.length === 0 ? <EmptyState compact icon="🫧" title="Nothing floating just now." /> : (
        <ul className="flex flex-col gap-2 pb-2">
          {list.map((s) => (
            <li key={s.id} className="flex items-center gap-2">
              <div className="min-w-0 flex-1"><ListRow title={titleOf(familyOf(s))} subtitle={`${questions(s)} · ${formatDay(s.createdAt)}`} clamp={false} onClick={() => onOpen(s)} /></div>
              {(partnerId ? s.sealed[partnerId] ?? [] : []).length === 0 && s.createdBy !== partnerId ? <PutBack id={s.id} /> : null}
            </li>
          ))}
        </ul>
      )}
    </Sheet>
  );
}

function PutBack({ id }: { id: string }): JSX.Element {
  const { withdraw } = useRound(id);
  const [busy, setBusy] = useState(false);
  const alive = useRef(true);
  useEffect(() => { alive.current = true; return () => { alive.current = false; }; }, []);
  const back = async () => {
    setBusy(true);
    try {
      await withdraw();
      toast('Back in the water.');
    } catch (err) {
      toast(err instanceof PartyError && err.code === 'offline' ? "You can put it back when you're online." : 'Too late to put that one back.');
    } finally { if (alive.current) setBusy(false); }
  };
  return <Button size="sm" variant="secondary" loading={busy} onClick={() => { void back(); }}>Put it back</Button>;
}
