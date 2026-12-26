import { useEffect, useMemo, useState } from 'react';
import { useNav } from '@/core/nav';
import { day, useMySetting } from '@/core/services';
import { useCollection, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, ListRow, PartnerGate, Screen, Section, Skeleton, formatDay, formatRelative } from '@/core/ui';
import { useCustomCards, useDeck } from '@/kits/party-deck-kit';
import { barnacle } from '@/kits/party-play-kit';
import { HostLine } from '@/kits/party-stage-kit';
import { daresDeck, sharesDeck } from '../decks';
import { useRows } from '../matchApi';
import type { Draft, Row } from '../model';
import { ComfortSheet, DecksSheet } from '../parts/controls';
import { COPY, DRAFTS, MODULE, draftId, dropDraft, useDraft, useHousekeeping, useSettlePass, useSignals } from '../store';
import { cardsLabel, endedAt, lobbyLists } from '../view';
import { NewGameSheet } from './NewGameSheet';

const Tile = ({ children }: { children: string }) => <span aria-hidden="true">{children}</span>;

/** Barnacle greets once a day, and stays for this visit. */
function Welcome() {
  const [seen, setSeen] = useMySetting<string>(`${MODULE}.welcomed`, '');
  const [today] = useState(() => day.today());
  const [show] = useState(seen !== today);
  useEffect(() => { if (show) void setSeen(today); }, [show, setSeen, today]);
  return show ? <HostLine text={barnacle.line('welcome', today)} /> : null;
}

export function Lobby({ starting }: { starting: boolean }) {
  const partner = usePartner();
  if (!partner) {
    return (
      <Screen title="Dare or Share" subtitle="A share or a dare, with free passes">
        <div className="flex flex-col gap-5">
          <EmptyState icon="🎲" title="A share or a dare?" body="Take turns. Pass as often as you like. Stop whenever." />
          <PartnerGate body="Invite your partner to the Raft and deal the first card." />
        </div>
      </Screen>
    );
  }
  return <Paired starting={starting} />;
}

function Paired({ starting }: { starting: boolean }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner()!;
  const { rows, loading } = useRows();
  const signals = useSignals();
  useSettlePass(rows, signals);
  useHousekeeping();
  const lists = useMemo(() => lobbyLists(rows, signals), [rows, signals]);
  const { docs: drafts } = useCollection<Draft>(DRAFTS);
  const { draft: unsent } = useDraft(draftId('new', me.id));
  const shares = useDeck(sharesDeck);
  const dares = useDeck(daresDeck);
  const adrift = useCustomCards(sharesDeck.def.id).partnerWaiting + useCustomCards(daresDeck.def.id).partnerWaiting;
  const [panel, setPanel] = useState<'decks' | 'comfort' | null>(null);

  const holds = (r: Row) => drafts.some((d) => d.id === draftId(r.id, me.id) && d.data?.turn === r.match.state.n + 1);
  const n = (r: Row) => r.match.state.n;
  const blank = !loading && !unsent && lists.active === 0 && lists.recent.length === 0;
  const broken = shares.status === 'error' || dares.status === 'error';
  const putBack = async () => {
    if (!unsent) return;
    await (unsent.kind === 'share' ? shares : dares).skip(unsent.cardId, { quiet: true }).catch(() => undefined);
    await dropDraft(draftId('new', me.id));
  };

  return (
    <Screen title="Dare or Share" subtitle="A share or a dare, with free passes"
      footer={blank ? undefined : (
        <div className="flex flex-col gap-2">
          {lists.full ? <p className="text-center text-sm font-semibold text-ink-2">{COPY.full}</p> : null}
          <div className="flex flex-wrap gap-3">
            <Button variant="secondary" size="lg" className="flex-1 whitespace-nowrap" disabled={lists.full} onClick={() => nav.go('/new/quick')}>One quick card</Button>
            <Button size="lg" className="flex-1 whitespace-nowrap" disabled={lists.full} onClick={() => nav.go('/start')}>New game</Button>
          </div>
        </div>
      )}>
      <div className="flex flex-col gap-6">
        <Welcome />
        {broken ? (
          <Card className="flex flex-col items-start gap-3">
            <p className="font-semibold">The deck would not open. Try again.</p>
            <Button size="sm" variant="secondary" onClick={() => { shares.retry(); dares.retry(); }}>Try again</Button>
          </Card>
        ) : null}
        {loading ? <div className="flex flex-col gap-3" aria-busy="true"><Skeleton className="h-16 rounded-card" /><Skeleton className="h-16 rounded-card" /></div> : null}
        {blank ? (
          <EmptyState icon="🎲" title="A share or a dare?" body="Take turns. Pass as often as you like. Stop whenever."
            action={(
              <div className="flex flex-col items-center gap-1">
                <Button size="lg" onClick={() => nav.go('/new/quick')}>Deal the first card</Button>
                <Button variant="ghost" size="sm" onClick={() => nav.go('/start')}>Set up a game first</Button>
              </div>
            )} />
        ) : null}

        {unsent || lists.ready.length > 0 ? (
          <Section title="Ready for you">
            <Card padded={false}>
              {unsent ? (
                <ListRow leading={<Tile>🃏</Tile>} title="Your card" subtitle={unsent.ready ? 'Saved here, waiting for a connection' : 'A new game, one card away'}
                  trailing={<Badge tone="accent">Card in hand</Badge>} onClick={() => nav.go('/new')} />
              ) : null}
              {lists.ready.map((r) => (
                <ListRow key={r.id} leading={<Tile>🎲</Tile>} title="Your card" onClick={() => nav.go(`/m/${r.id}`)}
                  subtitle={`${n(r) === 0 ? 'The first card is yours' : `${cardsLabel(n(r))} in`} · started ${formatRelative(r.match.startedAt)}`}
                  trailing={holds(r) ? <Badge tone="accent">Card in hand</Badge> : undefined} />
              ))}
            </Card>
          </Section>
        ) : null}
        {lists.atSea.length > 0 ? (
          <Section title="Out at sea">
            <Card padded={false}>
              {lists.atSea.map((r) => (
                <ListRow key={r.id} leading={<Tile>⛵</Tile>} title={`With ${partner.name}`} onClick={() => nav.go(`/m/${r.id}`)}
                  subtitle={n(r) === 0 ? `The first card is ${partner.name}'s` : `Your move is in · ${cardsLabel(n(r))} so far`} />
              ))}
            </Card>
          </Section>
        ) : null}

        <Card padded={false}>
          <ListRow leading={<Tile>🍾</Tile>} title="Bottles" clamp={false} onClick={() => nav.go('/bottles')}
            subtitle={adrift > 0 ? `${adrift} ${adrift === 1 ? 'bottle' : 'bottles'} drifting your way.` : 'Write a dare or a question for later.'} />
        </Card>

        {lists.recent.length > 0 ? (
          <Section title="Recent">
            <Card padded={false}>
              {lists.recent.map((r) => (
                <ListRow key={r.id} leading={<Tile>🐚</Tile>} title={`${cardsLabel(n(r))} · ${formatDay(endedAt(r.match, signals.get(r.id)))}`}
                  onClick={() => nav.go(`/m/${r.id}`)} />
              ))}
            </Card>
          </Section>
        ) : null}

        <div className="flex flex-wrap justify-center gap-2">
          <Button variant="ghost" size="sm" onClick={() => setPanel('decks')}>Decks</Button>
          <Button variant="ghost" size="sm" onClick={() => setPanel('comfort')}>Comfort</Button>
        </div>
      </div>
      {starting ? <NewGameSheet open onClose={() => nav.go('/', { replace: true })} partner={partner} full={lists.full} putBack={putBack} /> : null}
      <DecksSheet open={panel === 'decks'} onClose={() => setPanel(null)} />
      <ComfortSheet open={panel === 'comfort'} onClose={() => setPanel(null)} />
    </Screen>
  );
}
