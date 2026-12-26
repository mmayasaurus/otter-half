// The shelf: every finished glyph by month (spec 3.7).
import { useMemo, useState } from 'react';
import { Heart } from 'lucide-react';
import { useNav } from '@/core/nav';
import { useConnection, useDoc } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { FilterChips, KeepsakeTile } from '@/kits/party-stage-kit';
import { COLL, RAFT } from '../config';
import { labelOf } from '../content/keyboard';
import { useRecentMonths } from '../hooks/useBackground';
import { useResting } from '../hooks/useResting';
import { shown, titleOf } from '../logic/shelf';
import type { ShelfFilter } from '../logic/shelf';
import { dialect } from '../logic/throwback';
import type { ShelfRow, Tallies } from '../logic/types';
import { useMonths } from '../store/shelf';
import { RunCard } from '../ui/RunCard';

const FILTERS: { id: ShelfFilter; label: string }[] = [
  { id: 'all', label: 'All' }, { id: 'solved', label: 'Solved' }, { id: 'hearted', label: 'Hearted' }, { id: 'bottles', label: 'Bottles' }, { id: 'away', label: 'Got away' },
];
const monthTitle = (m: string): string =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The filter stays while the app is open, so that coming back from a glyph changes nothing. */
let lastFilter: ShelfFilter = 'solved';

export function Shelf() {
  const nav = useNav();
  const { online, syncing } = useConnection();
  const { data: tallies, loading: counting } = useDoc<Tallies>(COLL.tallies, RAFT);
  const [filter, setFilter] = useState<ShelfFilter>(lastFilter);
  const [size, setSize] = useState(2);
  const recent = useRecentMonths();
  // the totals know which months hold anything; the newest may not have got there yet
  const all = useMemo(() => [...new Set([recent[0]!, ...(tallies?.months ?? []), recent[1]!])].sort().reverse(), [recent, tallies]);
  const months = useMemo(() => all.slice(0, size), [all, size]);
  const { rows, loading } = useMonths(months);
  const { resting, loading: checking } = useResting(useMemo(() => rows.map((r) => r.card), [rows]));
  const kept = useMemo(() => rows.filter((r) => !(r.card && resting.has(r.card))), [rows, resting]);
  const waiting = loading || checking || counting || (online && syncing && rows.length === 0);
  const groups = months.map((m) => ({ month: m, rows: kept.filter((r) => r.month === m && shown(r, filter)) })).filter((g) => g.rows.length > 0);
  const words = dialect(kept);

  return (
    <Screen title="Shelf" subtitle={words.length === 3 ? <span role="img" aria-label={`Your dialect: ${words.map(labelOf).join(', ')}`}>Your dialect: {words.join(' ')}</span> : undefined}>
      <div className="flex flex-col gap-4">
        {tallies && tallies.rounds > 0 && <RunCard tallies={tallies} full />}
        {(rows.length > 0 || filter !== 'solved') && (
          <FilterChips<ShelfFilter> single label="Which glyphs" value={[filter]} options={FILTERS} onChange={(v) => { lastFilter = v[0] ?? 'all'; setFilter(lastFilter); }} />
        )}
        {waiting && <div className="grid grid-cols-2 gap-3" role="status" aria-label="Fetching the shelf">{[0, 1, 2, 3].map((i) => <Skeleton key={i} variant="card" className="aspect-square w-full" />)}</div>}
        {!waiting && groups.map((g) => (
          <section key={g.month} aria-label={monthTitle(g.month)}>
            <h2 className="mb-2 font-display text-lg text-ink">{monthTitle(g.month)}</h2>
            <ul className="grid grid-cols-2 gap-3">{g.rows.map((r) => <li key={r.id} className="relative min-w-0"><Tile row={r} onOpen={() => nav.go(`/g/${r.month}/${r.id}`)} /></li>)}</ul>
          </section>
        ))}
        {!waiting && groups.length === 0 && (kept.length === 0
          ? <EmptyState icon="🐚" title="Solved glyphs wash up here." action={<Button onClick={() => nav.go('/make')}>Make a glyph</Button>} />
          : <EmptyState compact icon="🔍" title="Nothing under that one yet." />)}
        {!waiting && size < all.length && kept.length > 0 && <Button variant="ghost" block onClick={() => setSize((n) => n + 1)}>Load earlier</Button>}
      </div>
    </Screen>
  );
}

function Tile({ row, onOpen }: { row: ShelfRow; onOpen(): void }) {
  const hearted = Object.values(row.hearts ?? {}).some(Boolean);
  return (
    <div data-testid="tile" data-outcome={row.outcome}>
      <KeepsakeTile kind="glyph" title={titleOf(row)} subtitle={hearted ? 'Hearted' : undefined} onOpen={onOpen}
        preview={<span className="flex max-w-full flex-wrap justify-center gap-0.5 px-2 text-[1.75rem] leading-tight">{row.glyph.map((e, i) => <span key={i}>{e}</span>)}</span>} />
      {hearted && <span className="pointer-events-none absolute top-2 right-2 grid size-6 place-items-center rounded-full bg-surface text-accent shadow-card"><Heart size={13} fill="currentColor" aria-hidden="true" /></span>}
    </div>
  );
}
