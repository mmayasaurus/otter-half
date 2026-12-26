// The lobby: what is open, what to read tonight, what was found (spec 3.1). It never says how many tales there are.
import { useMemo, useState } from 'react';
import type { JSX } from 'react';
import { CircleHelp } from 'lucide-react';
import { useNav } from '@/core/nav';
import { day } from '@/core/services';
import { Button, Card, EmptyState, IconButton, Screen, Section, Sheet, Skeleton } from '@/core/ui';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine } from '@/kits/party-stage-kit';
import { useEndings } from '../hooks/useEndings';
import { usePair } from '../hooks/usePair';
import { useOpenTales, useRuns, useShelf, useSoloRuns } from '../hooks/useShelf';
import { endingsFound } from '../logic/shelf';
import { LOBBY, RULES, TITLE } from '../strings';
import { EndingTile } from '../ui/EndingTile';
import { OpenTaleCard, SoloTaleCard } from '../ui/OpenTaleCard';
import { TaleCard } from '../ui/TaleCard';
import { Housekeeping } from './Housekeeping';

export function Lobby(): JSX.Element {
  const nav = useNav();
  const { other } = usePair();
  const shelf = useShelf();
  const view = useOpenTales(shelf.readable);
  const { runs } = useRuns();
  const solo = useSoloRuns();
  const { endings, status } = useEndings('ours');
  const [how, setHow] = useState(false);
  const cards = useMemo(() => new Map(shelf.cards.map((c) => [c.id, c])), [shelf.cards]);
  const openIds = new Set(view.open.map((o) => o.taleId));
  const alone = solo.all.filter((r) => r.endingId === undefined && cards.has(r.taleId));
  // Tonight's pick is something new to open; what is open already stands above it.
  const featured = shelf.cards.find((c) => !openIds.has(c.id))?.id;
  const ordered = [...shelf.cards].sort((x, y) => Number(y.id === featured) - Number(x.id === featured));

  return (
    <Screen title={TITLE} actions={<IconButton label={LOBBY.how} icon={CircleHelp} onClick={() => setHow(true)} />}>
      <Housekeeping view={view} />
      <div className="flex flex-col gap-6 pb-4">
        <HostLine text={barnacle.line('welcome', day.today())} />
        {view.open.length || alone.length ? (
          <Section title={LOBBY.open}>
            <div className="flex flex-col gap-3">
              {view.open.map((o) => {
                const card = cards.get(o.taleId);
                return card ? <OpenTaleCard key={o.session.id} tale={o} card={card} partner={other} /> : null;
              })}
              {alone.map((r) => <SoloTaleCard key={r.id} card={cards.get(r.taleId)!} runId={r.id} />)}
            </div>
          </Section>
        ) : null}
        <Section title={LOBBY.shelf}>
          {shelf.status === 'loading' ? (
            <div className="flex flex-col gap-3"><Skeleton variant="card" height="17rem" /><Skeleton variant="card" height="8rem" /></div>
          ) : shelf.status === 'error' ? (
            <EmptyState compact icon="📚" title={LOBBY.stuck} action={<Button onClick={shelf.retry}>{LOBBY.tug}</Button>} />
          ) : ordered.length === 0 ? (
            <EmptyState compact icon="🌙" title={LOBBY.resting} />
          ) : (
            <div className="flex flex-col gap-3">
              {ordered.map((card) => (
                <TaleCard key={card.id} card={card} featured={card.id === featured} found={endingsFound(runs, card.id).size} onOpen={() => nav.go(`/tale/${card.id}`)} />
              ))}
            </div>
          )}
        </Section>
        <Section title={LOBBY.endings} action={<Button size="sm" variant="ghost" onClick={() => nav.go('/endings')}>{LOBBY.seeShelf}</Button>}>
          {status === 'loading' ? <Skeleton variant="card" height="8rem" /> : endings.length === 0 ? (
            <Card variant="flat"><p className="text-center font-semibold text-ink-2">{LOBBY.noEndings}</p></Card>
          ) : (
            <div className="grid grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))] gap-3">{endings.slice(0, 3).map((e) => <EndingTile key={e.key} found={e} />)}</div>
          )}
        </Section>
      </div>
      <Sheet open={how} onClose={() => setHow(false)} title={LOBBY.how}>
        <ol className="flex flex-col gap-3 pb-3">
          {RULES.map((line, i) => (
            <li key={line} className="flex items-start gap-3">
              <span aria-hidden="true" className="nums flex h-8 w-8 flex-none items-center justify-center rounded-full bg-tone-soft font-display font-semibold text-tone">{i + 1}</span>
              <span className="pt-1 text-[1.0625rem] font-semibold leading-snug">{line}</span>
            </li>
          ))}
        </ol>
      </Sheet>
    </Screen>
  );
}
