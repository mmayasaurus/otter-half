// One tale: the cover, the ways to read it, what it still hides (spec 3.2).
import { useState } from 'react';
import type { JSX } from 'react';
import { BookHeart, RotateCcw } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, Dialog, Menu, PartnerGate, Screen, Section, toast } from '@/core/ui';
import { CardMenu, MOOD_LABELS } from '@/kits/party-deck-kit';
import { DepthBadge, WaitingPanel } from '@/kits/party-stage-kit';
import { Cover } from '../art/covers';
import type { TaleCard } from '../content';
import { anyDeck } from '../deck';
import { useStart } from '../hooks/useStart';
import type { Started } from '../hooks/useStart';
import { useOpenTales, useRuns, useShelf, useSoloRuns, useTale } from '../hooks/useShelf';
import { MAX_OPEN, endingKey, endingsFound, placesTaken } from '../logic/shelf';
import { FIRST, MAP, TALE, about, minutesOf } from '../strings';
import type { Tale, TaleEnding } from '../types';
import { PathMap } from '../ui/PathMap';
import { PageSkeleton, Resting, StuckPage } from '../ui/States';
import '../ui/tales.css';

function EndingChip({ ending, onOpen }: { ending: TaleEnding | null; onOpen?: () => void }): JSX.Element {
  if (!ending) {
    return (
      <li className="flex min-h-[3.25rem] items-center gap-3 rounded-control border-2 border-dashed border-line-strong px-3 py-2">
        <svg viewBox="0 0 28 28" width="26" height="26" aria-hidden="true" className="flex-none text-ink-3"><path d="M14 4C6 4 2 11 3 17l8 6h6l8-6C26 11 22 4 14 4zM14 5v17M8 7l4 15M20 7l-4 15" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" /></svg>
        <span className="text-[0.9375rem] font-semibold text-ink-2">{TALE.notFound}</span>
      </li>
    );
  }
  return (
    <li>
      <button type="button" onClick={onOpen} className="flex min-h-[3.25rem] w-full items-center gap-3 rounded-control bg-shell-soft px-3 py-2 text-left">
        <span aria-hidden="true" className="flex-none text-[1.5rem] leading-none">{ending.glyph}</span>
        <span className="min-w-0 font-display text-[1rem] font-semibold leading-tight [overflow-wrap:anywhere]">{ending.title}</span>
      </button>
    </li>
  );
}

function Page({ card, tale }: { card: TaleCard; tale: Tale }): JSX.Element {
  const nav = useNav();
  const start = useStart();
  const { runs } = useRuns();
  const solo = useSoloRuns();
  const { open, ready } = useOpenTales(useShelf().readable);
  const [asking, setAsking] = useState(false);

  const ours = runs.filter((r) => r.taleId === card.id);
  const found = endingsFound(ours, card.id);
  const foundAlone = endingsFound(solo.finished, card.id);
  const endings = tale.nodes.flatMap((n) => (n.ending ? [n.ending] : []));
  const mine = open.find((o) => o.taleId === card.id);
  const alone = solo.all.find((r) => r.taleId === card.id && r.endingId === undefined);
  const full = !mine && placesTaken(open) >= MAX_OPEN;

  const go = async (starting: Promise<Started | null>): Promise<void> => {
    const got = await starting;
    if (!got) return;
    if ('path' in got) nav.go(got.path);
    else toast(got.problem === 'full' ? TALE.full : TALE.startStuck);
  };
  const withBarnacle = (): void => {
    if (alone || found.size > 0) void go(start.solo(card));
    else setAsking(true);
  };

  return (
    <Screen title={card.title} padded={false} actions={(
      <>
        <CardMenu deck={anyDeck} cardId={card.id} onRetired={() => nav.go('/', { replace: true })} />
        {alone ? <Menu label={TALE.more} items={[{ label: TALE.afresh, icon: RotateCcw, onSelect: () => void go(start.solo(card, true)) }]} /> : null}
      </>
    )}>
      <Cover cover={card.cover} className="aspect-[16/9] w-full" />
      <div className="relative -mt-5 flex flex-col gap-6 rounded-t-[1.75rem] bg-bg px-4 pb-6 pt-5">
        <div className="flex flex-col gap-2.5">
          <h2 className="font-display text-[1.75rem] font-semibold leading-tight [overflow-wrap:anywhere]">{card.title}</h2>
          <p className="text-[1.0625rem] leading-snug text-ink-2">{card.text}</p>
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-[0.9375rem] font-bold text-ink-2">
            <span>{about(minutesOf(card.words))}</span><span aria-hidden="true">·</span>
            <span>{(card.mood ?? []).map((m) => MOOD_LABELS[m]).join(', ')}</span><DepthBadge depth={card.depth} />
          </p>
          {card.note ? <p data-note="" className="rounded-control bg-pearl-soft px-3 py-2 text-[0.9375rem] font-semibold text-ink">{card.note}</p> : null}
        </div>
        <div className="flex flex-col gap-2.5">
          <PartnerGate compact>
            {mine ? <Button size="lg" block icon={BookHeart} onClick={() => nav.go(`/s/${mine.session.id}`)}>{TALE.carryOn}</Button>
              : full ? (
                <WaitingPanel headline={TALE.full} actions={[
                  { label: TALE.openOne, onPress: () => nav.go('/') },
                  { label: alone ? TALE.barnacleOn : TALE.barnacle, onPress: withBarnacle },
                ]} />
              ) : <Button size="lg" block icon={BookHeart} disabled={!ready} loading={start.busy === 'together'} onClick={() => void go(start.together(card))}>{TALE.together}</Button>}
          </PartnerGate>
          {full ? null : (
            <Button variant="secondary" block loading={start.busy === 'solo'} onClick={withBarnacle}>{alone ? TALE.barnacleOn : TALE.barnacle}</Button>
          )}
        </div>
        <Section title={TALE.endings}>
          <ul className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2.5">
            {endings.map((e) => (found.has(e.id)
              ? <EndingChip key={e.id} ending={e} onOpen={() => nav.go(`/ending/${endingKey(card.id, e.id)}`)} /> : null))}
            {Array.from({ length: endings.length - found.size }, (_, i) => <EndingChip key={i} ending={null} />)}
          </ul>
        </Section>
        {foundAlone.size > 0 ? (
          <Section title={TALE.mine} description={TALE.onlyYou}>
            <ul className="grid grid-cols-[repeat(auto-fit,minmax(9rem,1fr))] gap-2.5">
              {endings.filter((e) => foundAlone.has(e.id)).map((e) => (
                <EndingChip key={e.id} ending={e} onOpen={() => nav.go(`/ending/${endingKey(card.id, e.id)}?mine=1`)} />
              ))}
            </ul>
          </Section>
        ) : null}
        <Section title={MAP.title}>
          {ours.length > 0 ? <PathMap tale={tale} runs={ours} /> : <p className="font-semibold text-ink-2">{TALE.mapLater}</p>}
        </Section>
      </div>
      <Dialog open={asking} onClose={() => setAsking(false)} title={FIRST.title} body={FIRST.text} actions={(
        <>
          <Button variant="secondary" onClick={() => setAsking(false)}>{FIRST.keep}</Button>
          <Button onClick={() => { setAsking(false); void go(start.solo(card)); }}>{FIRST.read}</Button>
        </>
      )} />
    </Screen>
  );
}

export function TalePage({ id }: { id: string }): JSX.Element {
  const state = useTale(id);
  if (state.status === 'ready') return <Page card={state.card} tale={state.tale} />;
  if (state.status === 'stuck') return <StuckPage onRetry={state.retry} />;
  if (state.status === 'loading') return <PageSkeleton {...(state.card ? { title: state.card.title } : {})} />;
  return <Resting stale={state.status === 'stale'} />;
}
