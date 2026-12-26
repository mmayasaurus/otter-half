import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useStats } from '@/core/services';
import { db, now, useConnection, useMe, useMembers, usePartner } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, ListRow, PartnerGate, Screen, Section, Skeleton, TimeAgo } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import { VouchInbox } from '@/kits/word-play-kit';
import { BeachScene } from '../components/art';
import { LobbyOptions } from '../components/Options';
import { COLL, ID, KEEP_FINISHED, LOCAL, SOLO_KEPT } from '../config';
import { many, STYLE_LABEL } from '../data/copy';
import { readLocal } from '../hooks/local';
import { extra } from '../hooks/rounds';
import { useRecords, useRounds, useRuns, useSoloRuns } from '../hooks/useRounds';
import { usePartnerWaiting } from '../hooks/useWaiting';
import { readSolo, type SoloRun } from '../logic/solo';
import type { RoundDoc, Row, RunDoc, SoloRunDoc } from '../logic/types';
import { stopwatch } from '../logic/untangle';
import { historyOf, isBankable, lobbyCards, playPath, resultPath, sharedCatches, staleRounds, staleSolo, type HistoryItem, type LobbyCard } from '../logic/views';

const FLOATS_LEFT = ['no floats left', 'one float left', 'two floats left', 'three floats left'];

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { dict, status, retry } = useDictionary();
  const { rows: rounds, loading } = useRounds();
  const { runs, loading: runsLoading } = useRuns();
  const { rows: solo, loading: soloLoading } = useSoloRuns();
  const [active, setActive] = useState<SoloRun | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    void readLocal(LOCAL.solo).then((v) => live && setActive(readSolo(v)));
    return () => {
      live = false;
    };
  }, []);
  const busy = loading || runsLoading || soloLoading || active === undefined;
  useHousekeeping(rounds, solo, online && !busy, me.id);

  const { forYou, sealed } = useMemo(() => lobbyCards({ me: me.id, partner: partner?.id ?? null, rounds, runs }), [me.id, partner?.id, rounds, runs]);
  const waitingIn = usePartnerWaiting();
  const live = rounds.find((r) => r.id === waitingIn && !runs.has(`${r.id}.${me.id}`));
  const cards = forYou.filter((c) => c.row.id !== live?.id); // the banner has that one already
  const history = historyOf(rounds, solo);
  const empty = !busy && forYou.length + sealed.length === 0 && !active && !live;
  return (
    <Screen title="Flotsam" subtitle="Seven letters wash ashore" actions={<LobbyOptions />}>
      <div className="flex flex-col gap-6" data-testid="lobby">
        {!online && <p className="rounded-card bg-surface-2 p-3 text-center text-sm" role="status">Offline: Solo run and racks you've already opened still work.</p>}
        {live && partner && (
          <Card tone="accent" role="status" className="flex items-center justify-between gap-3" data-testid="live-banner">
            <p className="font-bold">{partner.name} is waiting on the tideline</p>
            <Button onClick={() => nav.go(`/live/${live.id}`)}>Join</Button>
          </Card>
        )}
        {busy && <Skeleton variant="card" height={120} />}
        {empty && <div className="text-center"><BeachScene looks={partner ? [me.otter, partner.otter] : [me.otter]} /><p className="mt-3 font-display text-xl font-bold text-balance">{history.length > 0 ? 'All combed for now. The tide brings more.' : 'Nothing on the tideline yet. Go and comb it.'}</p></div>}
        {!busy && (cards.length > 0 || active) && (
          <Section title="For you">
            <div className="flex flex-col gap-3">
              {cards.map((c) => <ForYou key={c.row.id} card={c} partner={partner?.name ?? 'Your partner'} />)}
              {active && (
                <Shell kind="solo" title="Solo run" line={active.phase === 'over' ? 'The third float is under' : `Rack ${active.index} · ${active.calm ? 'no clock · ' : ''}${FLOATS_LEFT[active.floats] ?? ''}`} button={active.phase === 'over' ? 'See the run' : 'Carry on'} onPress={() => nav.go('/solo')} />
              )}
            </div>
          </Section>
        )}
        {status === 'error' ? (
          <EmptyState compact icon="📖" title="The dictionary didn't wash in" action={<Button onClick={retry}>Try again</Button>} />
        ) : (
          <div className="flex flex-col gap-2">
            {partner && <Button block size="lg" loading={!dict} onClick={() => nav.go('/new')}>New rack</Button>}
            <Button block size={partner ? 'md' : 'lg'} variant={partner ? 'secondary' : 'primary'} loading={!dict} onClick={() => nav.go('/solo')}>Solo run</Button>
            {!dict && <p className="text-center text-sm text-ink-2" role="status">Unpacking the dictionary…</p>}
          </div>
        )}
        {!partner && <PartnerGate title="Races take two" body="Ghosts, live racks and Untangle start once your partner is on the Raft." compact>{null}</PartnerGate>}
        {!busy && sealed.length > 0 && (
          <Section title={`Sealed until ${partner?.name ?? 'your partner'} plays`}>
            <Card padded={false}>{sealed.map((r) => <SealedLine key={r.id} row={r} bankable={isBankable(r.data, me.id, partner?.id ?? null, now())} />)}</Card>
          </Section>
        )}
        <VouchInbox />
        <Records rounds={rounds} />
        {history.length > 0 && <Section title="Lately"><Card padded={false}>{history.map((h) => <HistoryLine key={h.row.id} item={h} />)}</Card></Section>}
      </div>
    </Screen>
  );
}

const lineOf = (r: RoundDoc): string => (r.kind === 'untangle' ? 'Untangle' : `${r.name}${r.style ? ` · ${STYLE_LABEL[r.style]}` : ''}`);

function ForYou({ card, partner }: { card: LobbyCard; partner: string }) {
  const nav = useNav();
  const { row, tease, kind } = card;
  const { id, data } = row;
  const live = data.way === 'live';
  const by: Record<LobbyCard['kind'], { title: string; button: string; to: string }> = {
    playing: { title: 'Your clock is running', button: 'Back to it', to: playPath(id, data) },
    ghost: { title: `${partner} left a ghost`, button: 'Race it', to: playPath(id, data) },
    reveal: { title: 'The haul is in', button: 'See', to: resultPath(id, data) },
    untangle: { title: `${partner} untangled ten`, button: 'Untangle', to: playPath(id, data) },
    fresh: { title: data.kind === 'untangle' ? 'Ten knots, untouched' : 'A rack nobody has combed', button: live ? 'Ready up' : data.kind === 'untangle' ? 'Untangle' : 'Comb it', to: live ? `/live/${id}` : playPath(id, data) },
  };
  return <Shell kind={kind} title={by[kind].title} line={kind === 'untangle' ? 'Your turn at the knots.' : lineOf(data)} tease={tease} button={by[kind].button} quiet={kind === 'fresh'} onPress={() => nav.go(by[kind].to)} />;
}

function Shell({ kind, title, line, tease, button, quiet, onPress }: { kind: string; title: string; line: ReactNode; tease?: string | null; button: string; quiet?: boolean; onPress(): void }) {
  return (
    <Card data-testid={`card-${kind}`} className="flex items-center justify-between gap-3">
      <div className="min-w-0">
        <h3 className="font-display text-lg leading-tight font-bold">{title}</h3>
        <p className="text-sm text-ink-2">{line}</p>
        {tease && <p className="mt-1 font-bold">“{tease}”</p>}
      </div>
      <Button className="shrink-0" variant={quiet ? 'secondary' : 'primary'} onClick={onPress}>{button}</Button>
    </Card>
  );
}

function SealedLine({ row, bankable }: { row: Row<RoundDoc>; bankable: boolean }) {
  const nav = useNav();
  return (
    <ListRow
      leading="🔒" title={row.data.name} subtitle={<>{row.data.style ? STYLE_LABEL[row.data.style] : 'Untangle'} · <TimeAgo ts={row.data.createdAt} /></>}
      trailing={bankable ? <Badge tone="accent">Bank it</Badge> : undefined} chevron onClick={() => nav.go(resultPath(row.id, row.data))}
    />
  );
}

function HistoryLine({ item }: { item: HistoryItem }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const members = useMembers();
  if (item.kind === 'solo') {
    const { data } = item.row;
    const who = data.by === me.id ? 'Solo run' : `${members.find((m) => m.id === data.by)?.name ?? 'Partner'}'s solo run`;
    return <ListRow leading="🛟" title={who} subtitle={<>{many(data.cleared, 'rack')} · {data.score}{data.calm ? ' · calm' : ''} · <TimeAgo ts={item.at} /></>} onClick={() => nav.go(`/solo/run/${item.row.id}`)} />;
  }
  const { data, id } = item.row;
  const { summary } = data;
  const mine = data.played?.[me.id] !== undefined;
  const pair = !summary ? null : 'score' in summary ? summary.score : summary.totalMs;
  const shown = (n: number | undefined): string => (n === undefined ? '–' : data.kind === 'untangle' ? stopwatch(n) : String(n));
  const score = pair && partner ? `${shown(pair[me.id])} – ${shown(pair[partner.id])}` : '';
  const how = data.status === 'banked' && !summary ? 'Banked' : !summary ? '' : summary.winner === 'draw' ? 'In sync' : summary.winner === me.id ? 'Yours' : `${partner?.name ?? 'Theirs'}`;
  return (
    <ListRow
      leading={data.kind === 'untangle' ? '🪢' : '🪣'} title={data.name} trailing={how && <Badge>{how}</Badge>} onClick={mine ? () => nav.go(resultPath(id, data)) : undefined}
      subtitle={<>{data.style ? STYLE_LABEL[data.style] : 'Untangle'}{score && ` · ${score}`} · <TimeAgo ts={item.at} /></>}
    />
  );
}

function Records({ rounds }: { rounds: Row<RoundDoc>[] }) {
  const me = useMe();
  const partner = usePartner();
  const { h2h } = useStats(ID);
  const mine = useRecords(me.id);
  const theirs = useRecords(partner?.id);
  const both = sharedCatches(rounds);
  const name = partner?.name ?? '';
  const rows: [string, string][] = [];
  const pair = (label: string, a: string | undefined, b: string | undefined): void => {
    if (a) rows.push([`Your ${label}`, a]);
    if (b && partner) rows.push([`${name}'s ${label}`, b]);
  };
  if (partner && h2h.plays > 0) rows.push([`Won, you and ${name}`, `${h2h.me} – ${h2h.partner}${h2h.draws ? ` · ${h2h.draws} in sync` : ''}`]);
  if (both > 0) rows.push(['Catches you both hauled in', String(both)]);
  if (mine?.bestRaw) rows.push(['Your best rack', many(mine.bestRaw, 'point')]);
  pair('catches', mine?.catches ? String(mine.catches) : undefined, theirs?.catches ? String(theirs.catches) : undefined);
  pair('best solo run', mine?.bestSolo && many(mine.bestSolo.cleared, 'rack'), theirs?.bestSolo && many(theirs.bestSolo.cleared, 'rack'));
  pair('fastest Untangle', mine?.bestUntangleMs ? stopwatch(mine.bestUntangleMs) : undefined, theirs?.bestUntangleMs ? stopwatch(theirs.bestUntangleMs) : undefined);
  pair('longest word', mine?.longest?.w.toUpperCase(), theirs?.longest?.w.toUpperCase());
  const joint = Math.max(mine?.bestJointEcho ?? 0, theirs?.bestJointEcho ?? 0);
  if (joint > 0) rows.push(['Best Echo total together', String(joint)]);
  if (mine?.words) rows.push(['Words you have hauled in', String(mine.words)]);
  if (rows.length === 0) return null;
  return (
    <Section title="Records">
      <Card>
        <dl className="flex flex-col gap-2">
          {rows.map(([k, v]) => <div key={k} className="flex items-baseline justify-between gap-3"><dt className="min-w-0 text-ink-2">{k}</dt><dd className="nums shrink-0 text-right font-bold">{v}</dd></div>)}
        </dl>
      </Card>
    </Section>
  );
}

/** Once per visit: my run documents of rounds long finished, and my oldest Solo summaries. */
function useHousekeeping(rounds: Row<RoundDoc>[], solo: Row<SoloRunDoc>[], ready: boolean, meId: string): void {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    void extra('housekeeping', async () => {
      const old = new Set(staleRounds(rounds, KEEP_FINISHED));
      for (const run of db.list<RunDoc>(COLL.runs)) if (run.data?.member === meId && old.has(run.data.round)) await db.del(COLL.runs, run.id);
      for (const id of staleSolo(solo, meId, SOLO_KEPT)) await db.del(COLL.solo, id);
    });
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
}
