// Tonight?: deal, swipe in private, and see what you both fancy (spec 3.6, 4.5).
import { useEffect, useMemo, useRef, useState, type ReactElement, type ReactNode } from 'react';
import { rng } from '@/core/gamekit';
import { celebrate, haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { newId, now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, ChipGroup, EmptyState, OtterAvatar, Screen, Sheet, cx, toast } from '@/core/ui';
import { WaveButton, canHandoff, handoff } from '@/kits/us-common-kit';
import { SwipeStack, useBlindMatch, type BlindMatch } from '@/kits/us-seal-kit';
import { SETTING, closeNight, deal, pickNight, pickOf, sawCards, start, startOnly, tellMatch, tideTurns } from '../actions';
import { Cover } from '../components/Cover';
import { MiniRow } from '../components/ItemRow';
import { MoodChips, lineOf, partnerName } from '../components/parts';
import { KINDS, KIND_IDS, MOODS, MOOD_IDS, NO_OVERLAP, PICKED, steady } from '../copy';
import { SETTLE_MS, fitting, myOrder, nightPhase, onOffer, surpriseOrder, tidePick, type Evening } from '../logic/night';
import { VOTES, nightRef } from '../refs';
import { OfflineLine, useOnTonight, useShelf } from '../shelf';
import type { Item, Kind, Mood, Night, PickHow } from '../types';

export function Tonight(): ReactElement {
  const { night, nights } = useShelf();
  const partnerHere = useOnTonight(night?.id ?? null, true);
  const id = night?.id;
  useEffect(() => { if (id) sawCards(id); }, [id]);

  // A round that my partner put back while I was looking says so, for this visit.
  const before = useRef<string | null>(null);
  const byMe = useRef(new Set<string>());
  const [putBack, setPutBack] = useState(false);
  useEffect(() => {
    if (id) setPutBack(false);
    else if (before.current && !byMe.current.has(before.current)) setPutBack(nights.find((n) => n.id === before.current)?.reason === 'put-back');
    before.current = id ?? null;
  }, [id, nights]);
  const close = (n: Night, reason: 'put-back' | 'redealt'): void => {
    byMe.current.add(n.id);
    closeNight(n.id, reason);
  };
  return night ? <Round key={night.id} night={night} partnerHere={partnerHere} onClose={close} /> : <SetUp putBack={putBack} />;
}

const frame = (body: ReactNode, footer?: ReactNode, subtitle = 'Only what you both fancy comes back'): ReactElement => (
  <Screen title="Tonight?" subtitle={subtitle} footer={footer}>
    <div className="flex flex-col gap-5 pb-6"><OfflineLine />{body}</div>
  </Screen>
);

// ── A. what kind of evening ──────────────────────────────────────────────────────────────────────────────

function SetUp({ putBack }: { putBack: boolean }): ReactElement {
  const shelf = useShelf();
  const { items, members, partner } = shelf;
  const nav = useNav();
  const [kind, setKind] = useMySetting<Kind | 'any'>(SETTING.tonight, 'any');
  const [mood, setMood] = useState<Mood | null>(null);
  const [drawn, setDrawn] = useState<{ item: Item; n: number } | null>(null);
  const evening: Evening = { kind, mood };
  const fits = fitting(items, members, evening);
  const only = fits.length === 1 ? fits[0] : undefined;
  const kinds = KIND_IDS.filter((k) => k === kind || items.some((i) => i.kind === k && onOffer(i, members)));

  const dealNow = (): void => {
    sfx.play('slide');
    haptics.light();
    deal(shelf, items, evening);
  };
  const draw = (): void => {
    const others = fits.filter((i) => i.id !== drawn?.item.id);
    const from = others.length ? others : fits;
    if (from.length === 0) return;
    sfx.play('whoosh', { volume: 0.6 });
    setDrawn({ item: rng(newId()).pick(from), n: (drawn?.n ?? 0) + 1 });
  };
  const go = (item: Item): void => {
    sfx.play('place');
    haptics.success();
    if (partner) startOnly(shelf, item, evening);
    else {
      start(item);
      nav.go(`/item/${item.id}`, { replace: true });
    }
  };
  const footer = fits.length === 0
    ? <div className="flex flex-wrap gap-2"><Button className="min-w-0 flex-1 basis-36" size="lg" disabled>{partner ? 'Deal the cards' : 'Pick one for me'}</Button><Button className="min-w-0 flex-1 basis-36" size="lg" variant="secondary" onClick={() => nav.go('/new')}>Put something up</Button></div>
    : only ? <Button block size="lg" onClick={() => go(only)}><span className="line-clamp-2">Start {only.title}</span></Button>
      : partner ? <Button block size="lg" icon="🃏" onClick={dealNow}>Deal the cards</Button>
        : <Button block size="lg" onClick={draw}>Pick one for me</Button>;
  return frame(
    <>
      {putBack && <p role="status" className="rounded-control bg-tone-soft px-3 py-2 text-center font-semibold text-ink">The cards went back on the shelf.</p>}
      <ChipGroup label="What kind of evening?" value={kind} onChange={(k) => { setDrawn(null); void setKind(k); }}
        options={[{ value: 'any' as const, label: 'Anything' }, ...kinds.map((k) => ({ value: k, label: KINDS[k].label, icon: KINDS[k].emoji }))]} />
      <ChipGroup label="In the mood for…" optional multiple value={mood ? [mood] : []} onChange={(m) => { setDrawn(null); setMood(m.find((x) => x !== mood) ?? null); }}
        options={MOOD_IDS.map((m) => ({ value: m, label: MOODS[m].label, icon: MOODS[m].emoji }))} />
      <p role="status" aria-live="polite" className="text-center font-display text-lg font-semibold text-tone" data-fits={fits.length}>
        {fits.length > 1 ? `${fits.length} things fit` : only ? 'Just the one fits'
          : mood ? `Nothing ${MOODS[mood].label.toLowerCase()} on the shelf yet. Try any mood.`
            : kind === 'any' ? 'Nothing is waiting on the shelf yet.' : `No ${KINDS[kind].many} waiting. Try anything.`}
      </p>
      {fits.length > 1 && !drawn && (
        <div className="flex justify-center -space-x-6" aria-hidden="true">
          {fits.slice(0, 5).map((i, n, all) => <span key={i.id} className="block" style={{ transform: `rotate(${(n - (all.length - 1) / 2) * 8}deg) translateY(${Math.abs(n - (all.length - 1) / 2) * 5}px)` }}><Cover title={i.title} kind={i.kind} size={76} /></span>)}
        </div>
      )}
      {drawn && (
        <Card className="flex flex-col items-center gap-3 text-center" data-drawn={drawn.item.title}>
          <span key={drawn.n} className="sh-lift block"><Cover title={drawn.item.title} kind={drawn.item.kind} size={120} /></span>
          <p className="font-display text-xl font-bold break-words text-ink" role="status">{drawn.item.title}</p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button onClick={() => go(drawn.item)}>Start it</Button>
            {drawn.n < 5 && fits.length > 1 && <Button variant="secondary" onClick={draw}>Another</Button>}
          </div>
        </Card>
      )}
      <CarryOn kind={kind} />
    </>,
    drawn ? undefined : footer,
    partner ? undefined : 'Less scrolling, more sofa',
  );
}

function CarryOn({ kind }: { kind: Kind | 'any' }): ReactElement | null {
  const { items, stateOf } = useShelf();
  const nav = useNav();
  const going = items.filter((i) => i.who === 'both' && stateOf(i) === 'going' && (kind === 'any' || i.kind === kind)).sort((a, b) => (b.startedAt ?? 0) - (a.startedAt ?? 0)).slice(0, 3);
  if (going.length === 0) return null;
  return (
    <section aria-labelledby="sh-carry">
      <h2 id="sh-carry" className="mb-1 font-display text-lg font-semibold text-ink">Or carry on with…</h2>
      <Card className="flex flex-col divide-y divide-line py-1">
        {going.map((i) => <MiniRow key={i.id} item={i}><Button size="sm" variant="secondary" aria-label={`Carry on with ${i.title}`} onClick={() => nav.go(`/item/${i.id}`)}>Carry on</Button></MiniRow>)}
      </Card>
    </section>
  );
}

// ── a round ──────────────────────────────────────────────────────────────────────────────────────────────

const LAST_CARD_MS = 420;
const FAN_MS = 700;

function Round({ night, partnerHere, onClose }: { night: Night; partnerHere: boolean; onClose(n: Night, reason: 'put-back' | 'redealt'): void }): ReactElement {
  const shelf = useShelf();
  const { items, byId, members, me, partner } = shelf;
  const order = useMemo(() => myOrder(night, me.id, items, members), [night, me.id, items, members]);
  const match = useBlindMatch(VOTES, night.id, order, { shareDone: true });
  const [thatllDo, setThatllDo] = useState(false);
  const [settled, setSettled] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fanning, setFanning] = useState(() => !night.pick && !prefersReducedMotion() && now() - night.at < 3000);
  const [lastFlies, setLastFlies] = useState(false);
  const [lastCard, setLastCard] = useState<string | null>(null);
  // Had I still been swiping when a choice arrived?
  const midway = useRef(false);
  if (match.ready && !night.pick) midway.current = match.mineLeft > 0;

  useEffect(() => {
    if (!fanning) return;
    const timer = setTimeout(() => setFanning(false), FAN_MS);
    return () => clearTimeout(timer);
  }, [fanning]);
  useEffect(() => {
    if (!lastFlies) return;
    const timer = setTimeout(() => setLastFlies(false), LAST_CARD_MS);
    return () => clearTimeout(timer);
  }, [lastFlies]);
  const noneYet = match.bothDone === true && match.matches.length === 0;
  useEffect(() => {
    if (!noneYet) return setSettled(false);
    const timer = setTimeout(() => setSettled(true), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [noneYet]);
  const said = useHearts(night, match, partnerHere);

  const find = (ids: readonly string[]): Item[] => ids.flatMap((id) => byId.get(id) ?? []);
  const choose = async (item: Item, how: PickHow): Promise<void> => {
    if (busy) return;
    setBusy(true);
    try {
      const result = await pickNight(shelf, night.id, item, how, partnerHere);
      if (result === 'mine') {
        sfx.play('place');
        haptics.success();
      } else if (result === 'gone') toast('The cards went back on the shelf.');
      else toast(`${partnerName(shelf)} got there first: ${byId.get(pickOf(night.id) ?? '')?.title ?? 'have a look'}`, { icon: '🐾' });
    } catch (e) {
      console.warn('us-shelf: choosing tonight did not go through', e);
      toast("That didn't stick. Try once more.", { tone: 'warn' });
    } finally {
      setBusy(false);
    }
  };
  const evening: Evening = { kind: night.kind, mood: night.mood };
  const enough = fitting(items, members, evening).length > 1;
  const again = (): void => {
    if (!enough) return onClose(night, 'redealt');
    sfx.play('slide');
    haptics.light();
    deal(shelf, items, evening, night);
  };
  const back = <Button variant="ghost" onClick={() => onClose(night, 'put-back')}>Put the cards back</Button>;
  const live = <p className="sr-only" role="status" aria-live="polite">{said}</p>;

  if (night.pick) return <Picked night={night} midway={midway.current} onAgain={again} />;
  if (!match.ready) return frame(null);
  if (order.length === 0) return frame(<EmptyState icon="🧺" title="Nothing left in this handful" body="These have all moved on from the shelf." action={<Button onClick={() => onClose(night, 'put-back')}>Start over</Button>} />);
  if (fanning) return frame(<Dealing items={find(order).slice(0, 6)} />);

  const phase = lastFlies ? 'swiping' : nightPhase(night, match, { thatllDo, settled });
  const overlaps = find(match.matches);
  switch (phase) {
    case 'overlap':
      return frame(<>{live}<Overlap night={night} overlaps={overlaps} busy={busy} onPick={choose} />
        <div className="flex flex-wrap justify-center gap-2">
          {match.mineLeft > 0 && <Button variant="ghost" onClick={() => setThatllDo(false)}>{match.mineLeft === 1 ? '1 card left' : `${match.mineLeft} cards left`}</Button>}
          {back}
        </div></>);
    case 'no-overlap':
      return frame(<>{live}<NoOverlap night={night} busy={busy} enough={enough} onPick={choose} onAgain={again} /><CarryOn kind={night.kind} /><div className="flex justify-center">{back}</div></>);
    case 'mine-in':
      return frame(<>{live}<MineIn yeses={find(order.filter((id) => match.myVotes[id] === 'yes'))} busy={busy} onPick={choose}
        onUndo={lastCard && match.myVotes[lastCard] ? () => { match.unvote(lastCard); setLastCard(null); } : undefined} />
        <CarryOn kind={night.kind} /><div className="flex justify-center">{back}</div></>);
    default: {
      const overlap = overlaps.at(-1);
      const total = order.length;
      const doneCount = total - match.mineLeft;
      return frame(
        <>
          {live}
          <Dots total={total} done={doneCount} />
          {overlap && (
            <Card tone="together" padded="sm" className="sh-lift flex items-center gap-3" data-banner>
              <Cover title={overlap.title} kind={overlap.kind} size={44} />
              <p className="min-w-0 flex-1 font-semibold break-words text-ink">You both fancy <em>{overlap.title}</em></p>
              <Button size="sm" onClick={() => setThatllDo(true)}>That'll do</Button>
            </Card>
          )}
          <SwipeStack<Item> cards={find(match.queue)} keyOf={(i) => i.id} describe={(i) => i.title} allowLater={false} labels={{ yes: 'Fancy it', no: 'Not tonight' }}
            renderCard={(i) => <CardFace item={i} />} emptyState={<span />}
            onVote={(i, v) => { if (match.mineLeft <= 1) setLastFlies(true); setLastCard(i.id); match.vote(i.id, v); }}
            onUndo={(i) => { setLastFlies(false); match.unvote(i.id); }} />
          {partner && doneCount === 0 && <p className="text-center text-sm text-balance text-ink-2">{partner.name} swipes the same handful. Only a double yes shows up.</p>}
          <div className="flex justify-center">{back}</div>
        </>,
      );
    }
  }
}

/** Hearts for every new overlap, and a note to my partner when my yes was the one that completed it. Returns what to say aloud. */
function useHearts(night: Night, match: BlindMatch, partnerHere: boolean): string {
  const { byId } = useShelf();
  const [said, setSaid] = useState('');
  const yes = useRef<{ id: string; at: number } | null>(null);
  const seen = useRef<Record<string, string>>({});
  // My newest yes, wherever it was given: a match right after it is one I completed.
  for (const [id, v] of Object.entries(match.myVotes)) if (v === 'yes' && seen.current[id] !== 'yes' && match.ready) yes.current = { id, at: Date.now() };
  seen.current = { ...match.myVotes };
  const fresh = night.pick ? '' : match.newMatches.join(' ');
  const latest = useRef({ match, partnerHere, byId });
  latest.current = { match, partnerHere, byId };
  useEffect(() => {
    if (!fresh) return;
    const ids = fresh.split(' ');
    const { match: m, partnerHere: here, byId: all } = latest.current;
    const titles = ids.flatMap((id) => all.get(id)?.title ?? []);
    sfx.play('match');
    haptics.success();
    celebrate('hearts');
    if (titles.length) setSaid(`You both fancy ${titles.join(' and ')}.`);
    const mine = yes.current;
    if (mine && ids.includes(mine.id) && Date.now() - mine.at < 1500 && !here) tellMatch(night.id, all.get(mine.id)?.title ?? '');
    m.ackMatches(ids);
  }, [fresh, night.id]);
  return said;
}

function Dealing({ items }: { items: Item[] }): ReactElement {
  const mid = (items.length - 1) / 2;
  return (
    <div className="flex min-h-72 items-center justify-center" role="status" aria-label="Dealing">
      {items.map((i, n) => (
        <span key={i.id} className="-mx-5 block" style={{ transform: `rotate(${(n - mid) * 9}deg) translateY(${Math.abs(n - mid) * 7}px)` }}>
          <span className="sh-fan block" style={{ '--n': n, '--x': `${(n - mid) * 3}rem` } as Record<string, number | string>}><Cover title={i.title} kind={i.kind} size={92} /></span>
        </span>
      ))}
    </div>
  );
}

function Dots({ total, done }: { total: number; done: number }): ReactElement {
  return (
    <div className="flex flex-wrap items-center justify-center gap-1.5" role="img" aria-label={`Card ${Math.min(done + 1, total)} of ${total}`}>
      {Array.from({ length: total }, (_, n) => <span key={n} className={cx('h-2 rounded-pill transition-all duration-200', n === done ? 'w-5 bg-tone' : n < done ? 'w-2 bg-tone opacity-45' : 'w-2 bg-line-strong')} />)}
    </div>
  );
}

function CardFace({ item }: { item: Item }): ReactElement {
  return (
    <div className="flex h-full flex-col" data-card={item.title}>
      <div className="flex min-h-0 flex-1 items-center justify-center bg-tone-soft/60 px-5 py-4"><Cover title={item.title} kind={item.kind} size="min(100%, 14.5rem)" /></div>
      <div className="flex flex-col gap-2 p-4 text-center">
        <p className="font-display text-xl leading-tight font-bold text-balance break-words text-ink">{item.title}</p>
        <p className="text-sm break-words text-ink-2">{lineOf(item)}</p>
        <MoodChips item={item} className="justify-center" />
      </div>
    </div>
  );
}

// ── C. mine are in ───────────────────────────────────────────────────────────────────────────────────────

function MineIn({ yeses, busy, onPick, onUndo }: { yeses: Item[]; busy: boolean; onPick(item: Item, how: PickHow): void; onUndo?(): void }): ReactElement {
  const shelf = useShelf();
  const [choosing, setChoosing] = useState(false);
  return (
    <>
      <div className="flex flex-col items-center gap-3 pt-2 text-center">
        <OtterAvatar look={shelf.me.otter} size={104} mood="happy" />
        <h2 className="font-display text-2xl font-bold text-ink">Yours are in.</h2>
        <p className="text-balance text-ink-2">Overlaps surface here as {partnerName(shelf)} swipes.</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        {yeses.length > 0 && <Button onClick={() => setChoosing(true)}>Go with one of mine</Button>}
        <WaveButton />
        {onUndo && <Button variant="ghost" onClick={onUndo}>Undo my last card</Button>}
      </div>
      <Sheet open={choosing} onClose={() => setChoosing(false)} title="Go with one of mine" description="For an evening that will not wait.">
        <div className="flex flex-col divide-y divide-line">
          {yeses.map((i) => <MiniRow key={i.id} item={i}><Button size="sm" disabled={busy} aria-label={`This one: ${i.title}`} onClick={() => { setChoosing(false); onPick(i, 'solo'); }}>This one</Button></MiniRow>)}
        </div>
      </Sheet>
    </>
  );
}

// ── D. overlap ───────────────────────────────────────────────────────────────────────────────────────────

/** Both otters, holding something up between them. */
function HeldUp({ item }: { item: Item }): ReactElement {
  const { me, partner } = useShelf();
  return (
    <div className="sh-lift flex items-end justify-center" aria-hidden="true">
      <span className="-mr-7 -mb-2 block"><OtterAvatar look={me.otter} size={84} mood="excited" /></span>
      <span className="mb-7 block"><Cover title={item.title} kind={item.kind} size={150} /></span>
      {partner && <span className="-mb-2 -ml-7 block"><OtterAvatar look={partner.otter} size={84} mood="excited" /></span>}
    </div>
  );
}

function Overlap({ night, overlaps, busy, onPick }: { night: Night; overlaps: Item[]; busy: boolean; onPick(item: Item, how: PickHow): void }): ReactElement {
  const shelf = useShelf();
  const first = overlaps[0];
  const [washing, setWashing] = useState(false);
  const washed = overlaps.find((i) => i.id === night.tide?.item);
  const answer = useRef(() => {});
  answer.current = () => {
    const id = tidePick(night.id, overlaps.map((i) => i.id));
    if (id) tideTurns(shelf, night, id, 0);
  };
  useEffect(() => {
    if (!washing) return;
    const timer = setTimeout(() => {
      setWashing(false);
      answer.current();
      sfx.play('splash');
      haptics.medium();
    }, prefersReducedMotion() ? 150 : 900);
    return () => clearTimeout(timer);
  }, [washing]);
  if (!first) return <EmptyState compact title="That one has left the shelf." />;
  if (overlaps.length === 1) {
    return (
      <div className="flex flex-col items-center gap-4 text-center" data-overlap="1">
        <HeldUp item={first} />
        <div><h2 className="font-display text-2xl font-bold break-words text-ink">{first.title}</h2><p className="mt-1 font-semibold text-tone">You both fancy this.</p></div>
        <Button size="lg" disabled={busy} onClick={() => onPick(first, 'match')}>This one</Button>
      </div>
    );
  }
  return (
    <div className="flex flex-col gap-4" data-overlap={overlaps.length}>
      <h2 className="text-center font-display text-2xl font-bold text-ink">You overlap on {overlaps.length}</h2>
      {washed && (
        <Card tone="cove" className="flex flex-col items-center gap-3 text-center" data-tide={washed.title}>
          <span className="sh-lift block"><Cover title={washed.title} kind={washed.kind} size={96} /></span>
          <p role="status"><strong className="block font-display text-xl break-words text-ink">{washed.title}</strong><span className="text-ink-2">The tide has spoken. You may ignore it.</span></p>
          <Button disabled={busy} onClick={() => onPick(washed, 'tide')}>This one</Button>
        </Card>
      )}
      <Card className="relative flex flex-col divide-y divide-line overflow-hidden py-1">
        {overlaps.map((i) => <MiniRow key={i.id} item={i}><Button size="sm" variant={washed ? 'secondary' : 'primary'} disabled={busy} aria-label={`This one: ${i.title}`} onClick={() => onPick(i, 'match')}>This one</Button></MiniRow>)}
        {washing && <span aria-hidden="true" className="sh-tide absolute inset-0 bg-cove-soft opacity-85"><svg viewBox="0 0 40 200" preserveAspectRatio="none" className="absolute inset-y-0 -right-6 h-full w-7 text-cove-soft"><path d="M0 0 H14 Q34 12 14 25 T14 50 T14 75 T14 100 T14 125 T14 150 T14 175 T14 200 H0 Z" fill="currentColor" /></svg></span>}
      </Card>
      <div className="flex flex-wrap justify-center gap-2">
        {!washed && <Button variant="secondary" icon="🌊" disabled={washing} onClick={() => { sfx.play('whoosh'); setWashing(true); }}>Let the tide decide</Button>}
        {canHandoff('us-picks', 'new-pick') && <Button variant="ghost" onClick={() => handoff({ to: 'us-picks', action: 'new-pick', draft: { question: 'What are we having tonight?', options: overlaps.map((i) => i.title), from: nightRef(night.id) } })}>Take it to Fair Pick</Button>}
      </div>
    </div>
  );
}

// ── E. no overlap ────────────────────────────────────────────────────────────────────────────────────────

function NoOverlap({ night, busy, enough, onPick, onAgain }: { night: Night; busy: boolean; enough: boolean; onPick(item: Item, how: PickHow): void; onAgain(): void }): ReactElement {
  const shelf = useShelf();
  const { me, partner, items, members, byId } = shelf;
  const order = surpriseOrder(items, members, night);
  const shown = night.tide && order.includes(night.tide.item) ? byId.get(night.tide.item) : undefined;
  const turn = (id: string | undefined, n: 0 | 1 | 2): void => {
    if (!id) return;
    sfx.play('whoosh');
    sfx.play('splash', { delay: 0.35, volume: 0.6 });
    haptics.medium();
    tideTurns(shelf, night, id, n);
  };
  const next = night.tide && night.tide.n < 2 ? order[night.tide.n + 1] : undefined;
  return (
    <div className="flex flex-col items-center gap-4 text-center" data-no-overlap>
      <div className="flex justify-center gap-6" aria-hidden="true">
        {[me, ...(partner ? [partner] : [])].map((m) => <span key={m.id} className="sh-shrug block"><OtterAvatar look={m.otter} size={88} mood="calm" /></span>)}
      </div>
      <h2 className="font-display text-xl font-bold text-balance text-ink" role="status">{steady(NO_OVERLAP, night.id)}</h2>
      {shown ? (
        <Card tone="cove" className="flex w-full flex-col items-center gap-3" data-surprise={shown.title}>
          <span key={shown.id} className="sh-lift block"><Cover title={shown.title} kind={shown.kind} size={110} /></span>
          <p role="status"><strong className="block font-display text-xl break-words text-ink">{shown.title}</strong><span className="text-ink-2">You both marked this one keen.</span></p>
          <div className="flex flex-wrap justify-center gap-2">
            <Button disabled={busy} onClick={() => onPick(shown, 'keen')}>This one</Button>
            {next && <Button variant="secondary" onClick={() => turn(next, night.tide?.n === 0 ? 1 : 2)}>Not that one</Button>}
          </div>
        </Card>
      ) : order.length === 0 && <p className="text-balance text-ink-2">Mark a few things keen and the tide will have something to work with.</p>}
      <div className="flex flex-wrap justify-center gap-2">
        {!shown && order.length > 0 && <Button icon="🌊" onClick={() => turn(order[0], 0)}>Surprise us</Button>}
        {enough && <Button variant={order.length === 0 ? 'primary' : 'secondary'} icon="🃏" onClick={onAgain}>Another handful</Button>}
      </div>
    </div>
  );
}

// ── F. picked ────────────────────────────────────────────────────────────────────────────────────────────

function Picked({ night, midway, onAgain }: { night: Night; midway: boolean; onAgain(): void }): ReactElement {
  const shelf = useShelf();
  const { me, partner, byId } = shelf;
  const nav = useNav();
  const item = night.pick ? byId.get(night.pick) : undefined;
  if (!item) return frame(<EmptyState icon="🧺" title="Tonight's pick has left the shelf" action={<Button onClick={onAgain}>Deal again</Button>} />);
  const theirs = night.pickedBy !== me.id && partner !== null;
  const line = theirs && (night.how === 'solo' || midway) ? `${partner.name} went ahead with this one.`
    : steady(PICKED[night.how ?? 'match'], night.id).replace('{name}', theirs ? partner.name : me.name);
  return frame(
    <div className="flex flex-col items-center gap-4 text-center" data-picked={item.title}>
      <HeldUp item={item} />
      <div role="status">
        <p className="font-bold text-tone">Tonight:</p>
        <h2 className="font-display text-3xl leading-tight font-bold text-balance break-words text-ink">{item.title}</h2>
        <p className="mt-2 text-balance text-ink-2">{line}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">
        <Button size="lg" onClick={() => nav.go(`/item/${item.id}`)}>Open it</Button>
        <Button size="lg" variant="ghost" onClick={onAgain}>Deal again</Button>
      </div>
    </div>,
  );
}
