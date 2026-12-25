// The wall (spec 3.5): every settled doodle by month, and one doodle with a scrubber.
import { useEffect, useMemo, useState } from 'react';
import { Check, Circle, Heart } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, useConnection, useMe, usePartner } from '@/core/sdk';
import { Button, EmptyState, Screen, Skeleton } from '@/core/ui';
import { DrawingThumb } from '@/kits/party-canvas-kit';
import { FilterChips } from '@/kits/party-stage-kit';
import { RESTING_LINE, useResting } from '../hooks/useResting';
import { monthBefore, utcMonth } from '../logic/views';
import { useMonths } from '../store/gallery';
import type { GalleryRow } from '../store/gallery';
import { DriftedAway } from '../ui/Page';
import { DoodleCard } from './DoodleCard';

type Filter = 'all' | 'hearted' | 'me' | 'partner';
const monthTitle = (m: string): string =>
  new Date(`${m}-15T12:00:00Z`).toLocaleDateString(undefined, { month: 'long', year: 'numeric', timeZone: 'UTC' });

export function Gallery() {
  const nav = useNav();
  const me = useMe();
  const partner = usePartner();
  const [back, setBack] = useState(1);
  const [filter, setFilter] = useState<Filter>('all');
  const { syncing } = useConnection();
  const months = useMemo(() => {
    const m = utcMonth(now());
    return Array.from({ length: back + 1 }, (_, i) => monthBefore(m, i));
  }, [back]);
  const { rows, byMonth, loading } = useMonths(months);
  const { resting, loading: checking } = useResting(useMemo(() => rows.map((r) => r.cardId), [rows]));
  const shown = (r: GalleryRow): boolean => !(r.cardId && resting.has(r.cardId)) && (
    filter === 'all' || (filter === 'hearted' ? Object.keys(r.hearts ?? {}).length > 0 : filter === 'me' ? r.drawer === me.id : r.drawer !== me.id));
  const waiting = loading || checking;
  const visible = months.map((m) => ({ month: m, rows: (byMonth[m] ?? []).filter(shown) })).filter((g) => g.rows.length > 0);
  // two empty months in a row at the end: there is nothing further back
  const more = waiting || syncing || !months.slice(-2).every((m) => (byMonth[m] ?? []).length === 0);

  return (
    <Screen title="Gallery" subtitle="Every doodle you two make">
      <div className="flex flex-col gap-5">
        {(rows.length > 0 || filter !== 'all') && (
          <FilterChips<Filter> single value={[filter]} onChange={(v) => setFilter(v[0] ?? 'all')} options={[
            { id: 'all', label: 'All' }, { id: 'hearted', label: 'Hearted' }, { id: 'me', label: 'By me' }, { id: 'partner', label: `By ${partner?.name ?? 'your partner'}` },
          ]} />
        )}
        {waiting && <div className="grid grid-cols-3 gap-3" role="status" aria-label="Hanging the pictures">{Array.from({ length: 6 }, (_, i) => <Skeleton key={i} variant="card" className="aspect-square w-full" />)}</div>}
        {!waiting && visible.map((g) => (
          <section key={g.month} aria-label={monthTitle(g.month)}>
            <h2 className="mb-2 font-display text-lg text-ink">{monthTitle(g.month)}</h2>
            <ul className="grid grid-cols-3 gap-3">{g.rows.map((r) => <li key={r.id} className="min-w-0"><Tile row={r} onOpen={() => nav.go(`/d/${r.month}/${r.id}`)} /></li>)}</ul>
          </section>
        ))}
        {!waiting && visible.length === 0 && (rows.length === 0 ? (
          <EmptyState icon="🖼️" title="Nothing on the wall yet" body="Every doodle you two make lands here." action={<Button onClick={() => nav.go('/draw')}>Draw a doodle</Button>} />
        ) : <EmptyState compact icon="🔍" title="Nothing here under that filter" action={<Button variant="secondary" onClick={() => setFilter('all')}>Show all</Button>} />)}
        {!waiting && more && rows.length > 0 && <Button variant="ghost" block onClick={() => setBack((n) => n + 1)}>Show earlier</Button>}
      </div>
    </Screen>
  );
}

function Tile({ row, onOpen }: { row: GalleryRow; onOpen(): void }) {
  const solved = row.outcome === 'solved';
  const hearted = Object.keys(row.hearts ?? {}).length > 0;
  return (
    <button type="button" onClick={onOpen} data-testid="tile" aria-label={`${row.word}, ${solved ? 'solved' : 'not solved'}${hearted ? ', hearted' : ''}`}
      className="flex w-full flex-col items-stretch gap-1.5 text-left">
      <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-surface-2 [&_canvas]:!h-full [&_canvas]:!w-full [&_svg]:max-w-full">
        {row.kind === 'ink' && row.thumb ? <TileThumb thumb={row.thumb} />
          : <span className="grid h-full place-items-center p-1.5 text-center text-xs leading-snug font-bold break-words text-ink-2">{row.clue?.join(' · ') ?? 'Ink still drying'}</span>}
        {hearted && <span className="absolute top-1 right-1 grid size-6 place-items-center rounded-full bg-surface text-accent shadow-card"><Heart size={13} fill="currentColor" aria-hidden="true" /></span>}
      </span>
      <span className="flex items-start gap-1 text-xs font-bold text-ink">
        {solved ? <Check size={14} strokeWidth={3.2} className="mt-px flex-none text-good" aria-hidden="true" /> : <Circle size={12} strokeWidth={3} className="mt-0.5 flex-none text-ink-3" aria-hidden="true" />}
        <span className="min-w-0 break-words">{row.word}</span>
      </span>
    </button>
  );
}

function TileThumb({ thumb }: { thumb: string }) {
  const [size, setSize] = useState(0);
  return (
    <span className="block h-full w-full" ref={(el) => { if (el && !size) setSize(Math.round(el.getBoundingClientRect().width)); }}>
      {size > 0 && <DrawingThumb drawing={thumb} size={size} alt="" />}
    </span>
  );
}

export function GalleryDetail({ month, id }: { month: string; id: string }) {
  const nav = useNav();
  const valid = /^\d{4}-\d{2}$/.test(month);
  const { rows, loading } = useMonths(useMemo(() => (valid ? [month] : []), [valid, month]));
  const { online, syncing } = useConnection();
  const row = rows.find((r) => r.id === id);
  const { resting, loading: checking } = useResting([row?.cardId]);
  const [settled, setSettled] = useState(false);
  const busy = loading || (online && syncing);
  useEffect(() => { if (!busy) setSettled(true); }, [busy]);
  return (
    <Screen title="From the gallery">
      {row && !checking ? (
        row.cardId && resting.has(row.cardId) ? <DriftedAway title={RESTING_LINE} />
          : <DoodleCard key={row.id} row={row} onRemoved={() => nav.go('/gallery', { replace: true })} />
      ) : !row && settled ? <DriftedAway /> : <Skeleton variant="card" height={360} />}
    </Screen>
  );
}
