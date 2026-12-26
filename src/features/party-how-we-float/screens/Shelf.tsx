// The shelf: the raft, what is ready for me, the quizzes, what is floating, and the last few cards (spec 3.2).
import { useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronRight, CircleHelp, Pencil, SlidersHorizontal, Undo2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, useConnection } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, ListRow, Menu, Screen, Section, Sheet, Skeleton, cx, formatDate, toast } from '@/core/ui';
import type { PartySession } from '@/kits/party-play-kit';
import { SealedBubble } from '@/kits/party-stage-kit';
import { useReducedMotion } from '@/core/fx';
import { RaftScene } from '../components/RaftScene';
import { usePair } from '../hooks/usePair';
import type { Shelf } from '../hooks/useShelf';
import { SEASON_MS, openingFor, quizIdOf } from '../logic/open';
import type { Opening } from '../logic/open';
import { TITLE } from '../types';
import type { QuizCard } from '../types';
import { usePutBack } from './MySide';

const HOW = [
  'Answer on your own. When both sides are sealed, the bubble pops.',
  'You get one card about the two of you. No scores and no types.',
  'Skip anything you like. It costs nothing.',
];

export function ShelfScreen({ shelf }: { shelf: Shelf }) {
  const nav = useNav();
  const { me, partner, other } = usePair();
  const reduced = useReducedMotion();
  const [help, setHelp] = useState(false);
  const { byId } = shelf.available;
  const cardOf = (s: PartySession): QuizCard => byId.get(quizIdOf(s))!;
  const open = (s: PartySession): void => nav.go(`/s/${s.id}`);

  const menu = <Menu label="More" items={[
    { label: 'How it works', icon: CircleHelp, onSelect: () => setHelp(true) },
    { label: 'Comfort', icon: SlidersHorizontal, onSelect: () => nav.open('party-sandbar', '/comfort') },
  ]} />;
  const sheet = (
    <Sheet open={help} onClose={() => setHelp(false)} title="How it works">
      <ol className="m-0 flex list-none flex-col gap-3 p-0 pb-2 text-[1.0625rem] leading-snug text-ink">{HOW.map((line) => <li key={line}>{line}</li>)}</ol>
    </Sheet>
  );
  const screen = (body: ReactNode) => <Screen title={TITLE} actions={menu}><div className="flex flex-col gap-3">{body}</div>{sheet}</Screen>;

  if (shelf.status === 'error') return screen(<EmptyState icon="🌊" title="That quiz didn't wash up. Try again?" action={<Button onClick={shelf.available.retry}>Try again</Button>} />);
  if (shelf.status === 'loading') {
    return screen(<div aria-busy="true" className="flex flex-col gap-5"><Skeleton variant="card" height="8.75rem" />
      <div className="grid grid-cols-2 gap-3">{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="card" height="10rem" />)}</div></div>);
  }

  // Each quiz stands on the shelf once: one that is ready or floating is in its own section, not in the grid as well.
  const placed = new Set([...shelf.toReveal, ...shelf.forMe, ...shelf.mineWaiting].map(quizIdOf));
  const grid = shelf.cards.filter((c) => !placed.has(c.id)).map((card) => ({ card, opening: openingFor(card.id, shelf.lists, me.id, shelf.joined) }));
  const full = !shelf.canBank;
  const pennants = [...new Set([...shelf.readings].reverse().map((r) => r.data.quizId))];
  const last = shelf.readings[0];
  const lastAt = (id: string): number | undefined => shelf.readings.find((r) => r.data.quizId === id)?.data.at;
  const first = !shelf.readings.length && !placed.size && !shelf.resumable.length;

  if (!shelf.cards.length) {
    return screen(<EmptyState icon="🛟" title="The shelf is quiet tonight." action={(
      <div className="flex flex-wrap justify-center gap-2"><Button onClick={() => nav.go('/history')}>All float cards</Button><Button variant="secondary" onClick={() => nav.open('party-sandbar')}>Back to the Sandbar</Button></div>
    )} />);
  }

  return screen(
    <>
      <RaftScene me={me} other={other} alone={!partner} pennants={pennants} />

      {shelf.toReveal.length ? (
        <Section title="Ready to pop">
          <div className="flex flex-wrap gap-4">
            {shelf.toReveal.map((s) => (
              <button key={s.id} type="button" data-pop={quizIdOf(s)} onClick={() => open(s)} aria-label={`Pop ${cardOf(s).text}`}
                className="flex min-w-[8.5rem] flex-1 flex-col items-center gap-2 rounded-card border-2 border-line bg-surface p-4 text-center shadow-card">
                <span className={reduced ? undefined : 'psk-slow-bob'}><SealedBubble state="both" size="md" /></span>
                <span className="font-display text-[1.0625rem] font-semibold leading-tight text-ink">{cardOf(s).text}</span>
              </button>
            ))}
          </div>
        </Section>
      ) : null}

      {shelf.forMe.length ? (
        <Section title="Ready for you">
          <div className="flex flex-col gap-3">
            {shelf.forMe.map((s) => (
              <Card key={s.id} onClick={() => open(s)}>
                <span className="flex items-center gap-3">
                  <Glyph card={cardOf(s)} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-display text-[1.125rem] font-semibold leading-tight text-ink">{cardOf(s).text}</span>
                    <span className="block pt-0.5 text-[0.9375rem] font-semibold text-ink-2">Your side is open.</span>
                  </span>
                  <ChevronRight size={20} aria-hidden="true" className="flex-none text-ink-3" />
                </span>
              </Card>
            ))}
          </div>
        </Section>
      ) : null}

      {full ? (
        <Card tone="shell">
          <p className="font-display text-[1.125rem] font-semibold leading-snug text-ink">Plenty afloat already. Nice stack.</p>
          <div className="flex flex-wrap gap-2 pt-3">
            {shelf.mineWaiting[0] ? <Button variant="secondary" onClick={() => open(shelf.mineWaiting[0]!)}>See my side</Button> : null}
            {last ? <Button variant="secondary" onClick={() => nav.go(`/r/${last.id}`)}>Look back at a card</Button> : null}
            {shelf.mineWaiting[0] && last ? null : <Button variant="secondary" onClick={() => nav.open('party-sandbar')}>Back to the Sandbar</Button>}
          </div>
        </Card>
      ) : null}

      {grid.length ? (
        <Section title="Pick a quiz">
          <div className="grid grid-cols-2 gap-3">
            {grid.map(({ card, opening }) => <Tile key={card.id} card={card} opening={opening} going={shelf.resumable.find((s) => quizIdOf(s) === card.id)?.id} first={first && card === grid[0]!.card} lastAt={lastAt(card.id)} />)}
          </div>
        </Section>
      ) : null}

      {shelf.mineWaiting.length ? (
        <Section title="Sealed and floating">
          <div className="flex flex-col gap-3">{shelf.mineWaiting.map((s) => <Floating key={s.id} session={s} card={cardOf(s)} />)}</div>
        </Section>
      ) : null}

      {last ? (
        <Section title="Lately" action={<Button size="sm" variant="ghost" onClick={() => nav.go('/history')}>All float cards</Button>}>
          <Card padded={false}>
            {shelf.readings.slice(0, 3).map((r) => (
              <ListRow key={r.id} leading={<Glyph card={byId.get(r.data.quizId)!} small />} title={byId.get(r.data.quizId)!.text} subtitle={formatDate(r.data.at)} chevron onClick={() => nav.go(`/r/${r.id}`)} />
            ))}
          </Card>
        </Section>
      ) : null}
    </>,
  );
}

export function Glyph({ card, small }: { card: Pick<QuizCard, 'glyph'>; small?: boolean }) {
  return <span aria-hidden="true" className={cx('flex flex-none items-center justify-center rounded-full bg-tone-soft', small ? 'h-10 w-10 text-[1.25rem]' : 'h-14 w-14 text-[1.75rem]')}>{card.glyph}</span>;
}

function Tile(p: { card: QuizCard; opening: Opening; going: string | undefined; first: boolean; lastAt: number | undefined }) {
  const nav = useNav();
  const { card, going } = p;
  const shut = p.opening.go === 'full';
  const season = p.lastAt !== undefined && now() - p.lastAt >= SEASON_MS;
  const tap = (): void => {
    if (shut) toast('Plenty afloat already. Nice stack.');
    else nav.go(going ? `/s/${going}` : `/q/${card.id}`);
  };
  return (
    <button type="button" data-quiz={card.id} aria-disabled={shut || undefined} onClick={tap}
      className={cx('flex min-w-0 flex-col items-start gap-1.5 rounded-card border-2 border-line bg-surface p-3.5 text-left shadow-card transition-transform active:scale-[0.98]', shut && 'opacity-60')}>
      <Glyph card={card} />
      <span className="font-display text-[1.0625rem] font-semibold leading-tight text-ink [overflow-wrap:anywhere]">{card.text}</span>
      <span className="text-[0.875rem] leading-snug text-ink-2">{card.pitch}</span>
      <span className="mt-auto pt-1 text-[0.8125rem] font-bold text-ink-2">{going ? 'Carry on' : season ? 'A season has passed' : `About ${card.mins} minutes`}</span>
      {p.first ? <Badge tone="accent">Good first float</Badge> : null}
    </button>
  );
}

function Floating({ session, card }: { session: PartySession; card: QuizCard }) {
  const nav = useNav();
  const { me } = usePair();
  const { online } = useConnection();
  const putBack = usePutBack(session.id);
  return (
    <div data-floating={card.id} className="flex items-center gap-1 rounded-card border-2 border-line bg-surface pr-2 shadow-card">
      <button type="button" onClick={() => nav.go(`/s/${session.id}`)} className="flex min-h-[4.5rem] min-w-0 flex-1 items-center gap-3 rounded-card p-3 text-left">
        <SealedBubble state="mine" size="sm" />
        <span className="min-w-0"><span className="block font-display text-[1.0625rem] font-semibold leading-tight text-ink">{card.text}</span><span className="block pt-0.5 text-[0.875rem] font-semibold text-ink-2">See my side</span></span>
      </button>
      <Menu label={`Options for ${card.text}`} items={[
        { label: 'Change an answer', icon: Pencil, onSelect: () => nav.go(`/s/${session.id}/edit`), disabled: !online },
        session.createdBy === me.id && { label: 'Put it back', icon: Undo2, onSelect: () => void putBack(), disabled: !online },
      ]} />
    </div>
  );
}
