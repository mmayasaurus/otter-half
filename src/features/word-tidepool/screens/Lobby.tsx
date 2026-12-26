import { useEffect, useMemo, useRef, type ReactNode } from 'react';
import { useNav } from '@/core/nav';
import { useStats } from '@/core/services';
import { db, now, useCollection, useConnection, useMe, usePartner } from '@/core/sdk';
import { Badge, Button, Card, EmptyState, formatClock, ListRow, PartnerGate, Screen, Section, Skeleton, TimeAgo } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import { VouchInbox } from '@/kits/word-play-kit';
import { PoolScene } from '../components/art';
import { Options } from '../components/Options';
import { Stars } from '../components/StarMeter';
import { BOARDS, COLL, ID, KEEP_FINISHED_SETS } from '../config';
import { many, STYLE_BLURB, STYLE_LABEL } from '../data/copy';
import { extra } from '../hooks/boards';
import { usePartnerPlace } from '../hooks/useHere';
import { closePool, isExpired } from '../hooks/usePool';
import { useRuns, useSets } from '../hooks/useSets';
import { starsFor, starText } from '../logic/coop';
import type { DipDoc, FoundDoc, PoolDoc, RecordsDoc, SetDoc } from '../logic/types';
import { historyOf, lobbyCards, staleSets, type LobbyCard, type Row } from '../logic/views';

export function Lobby() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { online } = useConnection();
  const { dict, status, retry } = useDictionary();
  const { sets, loading } = useSets();
  const { runs, loading: runsLoading } = useRuns();
  const poolDocs = useCollection<PoolDoc>(COLL.pools);
  const pools = useMemo<Row<PoolDoc>[]>(() => poolDocs.docs.filter((d) => d.data).map((d) => ({ id: d.id, data: d.data })), [poolDocs.docs]);
  const open = pools.find((p) => p.data.status === 'open');
  const place = usePartnerPlace();
  useHousekeeping(sets, open, online && !loading && !runsLoading && !poolDocs.loading, me.id, partner?.id ?? null);

  const busy = loading || runsLoading || poolDocs.loading;
  const waitingAt = place?.at === 'live' && sets.some((s) => s.id === place.id) ? place.id : null;
  const history = useMemo(() => historyOf(sets, pools), [sets, pools]);
  return (
    <Screen title="Tidepool" subtitle="Words against the tide" actions={<Options welcome={busy ? 'soon' : 'now'} />}>
      <div className="flex flex-col gap-6" data-testid="lobby">
        {!online && <p className="rounded-card bg-surface-2 p-3 text-center text-sm" role="status">Offline: practice and pools you've already opened still work.</p>}
        {waitingAt && partner && (
          <Card tone="accent" role="status" className="flex items-center justify-between gap-3">
            <p className="font-bold">{partner.name} is waiting at the pool</p>
            <Button onClick={() => nav.go(`/live/${waitingAt}`)}>Join</Button>
          </Card>
        )}
        {busy ? <Skeleton variant="card" height={120} /> : open ? <WithPool open={open}>{(pool) => <Cards sets={sets} runs={runs} pool={pool} />}</WithPool> : <Cards sets={sets} runs={runs} pool={null} />}
        {status === 'error' ? (
          <EmptyState compact icon="📖" title="The dictionary didn't load" action={<Button onClick={retry}>Try again</Button>} />
        ) : (
          <div className="flex flex-col gap-2">
            {partner && <Button block size="lg" loading={!dict} onClick={() => nav.go('/new')}>New pool</Button>}
            <Button block variant={partner ? 'secondary' : 'primary'} loading={!dict && !partner} disabled={!dict} onClick={() => nav.go('/practice')}>Practise</Button>
            {!dict && <p className="text-center text-sm text-ink-2" role="status">Unpacking the dictionary…</p>}
          </div>
        )}
        {!partner && <PartnerGate title="Races and shared pools take two" compact>{null}</PartnerGate>}
        <VouchInbox />
        {!busy && partner && dict && history.length === 0 && sets.length === 0 && <Ways />}
        <Records sets={sets} />
        {history.length > 0 && (
          <Section title="Lately">
            <Card padded={false}>
              {history.map((h) => (h.kind === 'set' ? <SetLine key={h.row.id} row={h.row} at={h.at} /> : (
                <ListRow
                  key={h.row.id} leading="🪣" title={h.row.data.name} onClick={() => nav.go(`/coop/${h.row.id}/result`)}
                  subtitle={<>Clear the Pool · {h.row.data.final?.pct ?? 0}% · <TimeAgo ts={h.at} /></>} trailing={<Stars count={h.row.data.final?.stars ?? 0} size={16} />}
                />
              )))}
            </Card>
          </Section>
        )}
      </div>
    </Screen>
  );
}

const WAYS = [['clash', '🫧'], ['echo', '🔔'], ['coop', '🪣']] as const;
/** Before the first shared pool: what the three styles are. Gone once there is something to look back on. */
function Ways() {
  const nav = useNav();
  return (
    <Section title="Three ways to swim">
      <Card padded={false}>
        {WAYS.map(([style, icon]) => <ListRow key={style} leading={icon} title={STYLE_LABEL[style]} subtitle={STYLE_BLURB[style]} clamp={false} chevron onClick={() => nav.go(`/new?style=${style}`)} />)}
      </Card>
    </Section>
  );
}

type PoolInput = NonNullable<Parameters<typeof lobbyCards>[0]['pool']>;

function WithPool({ open, children }: { open: Row<PoolDoc>; children(pool: PoolInput): ReactNode }) {
  const me = useMe();
  const found = useCollection<FoundDoc>(COLL.found(open.id)).docs;
  const dips = useCollection<DipDoc>(COLL.dips).docs;
  return children({ row: open, found: found.filter((d) => d.data).map((d) => d.data), dip: dips.find((d) => d.id === `${open.id}.${me.id}`)?.data });
}

function Cards({ sets, runs, pool }: { sets: Row<SetDoc>[]; runs: ReturnType<typeof useRuns>['runs']; pool: PoolInput | null }) {
  const me = useMe();
  const partner = usePartner();
  const { forYou, sealed } = lobbyCards({ me: me.id, partner: partner?.id ?? null, sets, runs, pool, at: now() });
  if (forYou.length + sealed.length === 0) {
    return <div className="text-center"><PoolScene looks={partner ? [me.otter, partner.otter] : [me.otter]} /><h2 className="mt-3 font-display text-xl font-bold">The pool is still. Stir it up.</h2></div>;
  }
  const name = partner?.name ?? 'Your partner';
  return (
    <>
      {forYou.length > 0 && <Section title="For you"><div className="flex flex-col gap-3">{forYou.map((c) => <Item key={c.kind === 'coop' ? c.pool.id : c.set.id} card={c} partner={name} />)}</div></Section>}
      {sealed.length > 0 && <Section title="Sealed"><div className="flex flex-col gap-3">{sealed.map((c) => c.kind === 'sealed' && <Item key={c.set.id} card={c} partner={name} />)}</div></Section>}
    </>
  );
}

function Item({ card, partner }: { card: LobbyCard; partner: string }) {
  const nav = useNav();
  if (card.kind === 'coop') {
    const { pool, stars, leftMs, done } = card;
    return (
      <Shell kind="coop" title={pool.data.name} line={<span className="flex flex-wrap items-center gap-2">Clear the Pool <Stars count={stars} size={16} /></span>}
        note={done ? 'You have surfaced.' : leftMs === null ? 'Calm water, no clock.' : `${formatClock(leftMs)} of your dive left.`}
        button={done ? 'See the net' : 'Dip in'} quiet={done} onPress={() => nav.go(done ? `/coop/${pool.id}/result` : `/coop/${pool.id}`)} />
    );
  }
  const { set, n } = card;
  const line = `${BOARDS[set.data.board].label} · ${STYLE_LABEL[set.data.style]}${set.data.length === 3 ? ` · pool ${n} of 3` : ''}`;
  const board = `/set/${set.id}/b/${n}`;
  const hub = `/set/${set.id}`;
  const by = {
    playing: { note: 'Your clock is running.', button: 'Back to the pool', to: board },
    reveal: { note: 'Results are in.', button: 'See', to: `${board}/result` },
    ghost: { note: `${partner} left a ghost.`, button: 'Race it', to: board },
    fresh: { note: 'Fresh water.', button: set.data.way === 'live' ? 'Ready up' : 'Play', to: set.data.way === 'live' ? `/live/${set.id}` : board },
    sealed: { note: `Sealed until ${partner} plays.`, button: card.kind === 'sealed' && card.next ? 'Play the next pool' : 'Have a look', to: card.kind === 'sealed' && card.next ? (set.data.way === 'live' ? `/live/${set.id}` : `${hub}/b/${card.next}`) : hub },
  }[card.kind];
  return <Shell kind={card.kind} title={set.data.name} line={line} note={by.note} button={by.button} quiet={card.kind === 'sealed'} onPress={() => nav.go(by.to)} onTitle={() => nav.go(hub)} />;
}

function Shell({ kind, title, line, note, button, quiet, onPress, onTitle }: { kind: string; title: string; line: ReactNode; note: string; button: string; quiet?: boolean; onPress(): void; onTitle?(): void }) {
  return (
    <Card data-testid={`card-${kind}`}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="truncate font-display text-lg font-bold">{title}</h3>
          <div className="text-sm text-ink-2">{line}</div>
        </div>
        {onTitle && kind !== 'sealed' && <Button size="sm" variant="ghost" onClick={onTitle}>Details</Button>}
      </div>
      <p className="mt-1">{note}</p>
      <Button className="mt-3" block variant={quiet ? 'secondary' : 'primary'} onClick={onPress}>{button}</Button>
    </Card>
  );
}

function SetLine({ row, at }: { row: Row<SetDoc>; at: number }) {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const { result, style, status, length, boards } = row.data;
  const single = length === 1 ? boards?.['1'] : undefined;
  const pair = single ? single.score : result?.wins;
  const score = pair && partner ? `${pair[me.id] ?? 0}–${pair[partner.id] ?? 0}` : '';
  const how = status === 'banked' ? 'Banked' : !result ? '' : result.winner === 'draw' ? 'In sync' : result.winner === me.id ? 'Yours' : `${partner?.name ?? 'Theirs'}`;
  return (
    <ListRow
      leading="🌊" title={row.data.name} subtitle={<>{STYLE_LABEL[style]} {score && `· ${score}`} · <TimeAgo ts={at} /></>} trailing={how && <Badge>{how}</Badge>}
      onClick={() => nav.go(length === 1 && result ? `/set/${row.id}/b/1/result` : `/set/${row.id}`)}
    />
  );
}

function Records({ sets }: { sets: Row<SetDoc>[] }) {
  const me = useMe();
  const partner = usePartner();
  const { h2h } = useStats(ID);
  const { docs } = useCollection<RecordsDoc>(COLL.records);
  const mine = docs.find((d) => d.id === me.id)?.data;
  const theirs = docs.find((d) => d.id === partner?.id)?.data;
  const best = (pick: (r: RecordsDoc) => number | undefined): number => Math.max(0, ...[mine, theirs].map((r) => (r ? (pick(r) ?? 0) : 0)));
  const won = (id: string): number => sets.filter((s) => s.data.length === 3 && s.data.result?.winner === id).length;
  const rows: [string, string][] = [];
  if (partner && h2h.plays > 0) rows.push(['Pools won, you and ' + partner.name, `${h2h.me} – ${h2h.partner}${h2h.draws ? ` · ${h2h.draws} in sync` : ''}`]);
  if (partner && won(me.id) + won(partner.id) > 0) rows.push(['Sets won', `${won(me.id)} – ${won(partner.id)}`]);
  for (const kind of ['pool', 'lagoon'] as const) if (mine?.bestRaw?.[kind]) rows.push([`Your best ${BOARDS[kind].label.toLowerCase()}`, many(mine.bestRaw[kind], 'point')]);
  if (mine?.longest) rows.push(['Your longest word', mine.longest.w.toUpperCase()]);
  if (partner && theirs?.longest) rows.push([`${partner.name}'s longest word`, theirs.longest.w.toUpperCase()]);
  if (best((r) => r.mostEchoes)) rows.push(['Most echoes in one pool', String(best((r) => r.mostEchoes))]);
  const joint = Math.max(best((r) => r.echoJoint?.pool), best((r) => r.echoJoint?.lagoon));
  if (joint) rows.push(['Best Echo total together', String(joint)]);
  const pct = Math.max(best((r) => r.coopPct?.pool), best((r) => r.coopPct?.lagoon));
  if (pct) rows.push(['Best pool cleared together', `${pct}% ${starText(starsFor(pct, 100))}`]);
  if (mine?.words) rows.push(['Words you have netted', String(mine.words)]);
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

/** Once per visit: close a pool that has stood for a week, and drop the run documents of old sets. */
function useHousekeeping(sets: Row<SetDoc>[], open: Row<PoolDoc> | undefined, ready: boolean, meId: string, partnerId: string | null): void {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    done.current = true;
    void extra('housekeeping', async () => {
      if (open && isExpired(open.data, now())) await closePool(open.id, 'expired', meId, partnerId, false);
      const old = new Set(staleSets(sets, KEEP_FINISHED_SETS));
      for (const run of db.list(COLL.runs)) if (old.has(run.id.split('.')[0])) await db.del(COLL.runs, run.id);
    });
  }, [ready]); // eslint-disable-line react-hooks/exhaustive-deps
}
