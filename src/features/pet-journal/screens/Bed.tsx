// The reed bed: my pages by month or as a list (spec 3.8). No totals, no gaps pointed out: a day without a page is
// just a day.
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now, useMe, db } from '@/core/sdk';
import { day, useToday } from '@/core/services';
import { Badge, Button, Card, Chip, IconButton, ListRow, Screen, Section, SegmentedControl, Sheet, Skeleton, Stack, cx, formatDay } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import { headlineOf, recentTags } from '../logic/pages';
import { monthGrid } from '../logic/reeds';
import { pagesOf } from '../logic/show';
import { addMonths, isDay, isMonth, monthOf, monthsBetween } from '../logic/weeks';
import { byNewest, listPages } from '../rows';
import { useMonthPages } from '../store';
import type { Who } from '../store';
import type { LocalDay, PageRow } from '../types';
import { PageMark } from '../ui/ShelfGlyph';
import { ReedBed } from '../ui/ReedBed';
import { dayName, firstWeekday, monthName, weekdayName } from '../ui/words';

const STEP = 30;
function grouped<K extends string>(pages: readonly PageRow[], key: (p: PageRow) => K): Map<K, PageRow[]> {
  const out = new Map<K, PageRow[]>();
  for (const p of pages) out.set(key(p), [...(out.get(key(p)) ?? []), p]);
  return out;
}
const NUMBER = ['no', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];

export function PageRowItem({ page, onOpen }: { page: PageRow; onOpen(p: PageRow): void }): ReactNode {
  return <ListRow leading={<PageMark kind={page.kind} shelf={page.shelf} size={40} />} title={headlineOf(page)} subtitle={formatDay(page.day, now())} trailing={page.shownAt ? <Badge tone="accent">Shown</Badge> : undefined} chevron onClick={() => onOpen(page)} />;
}

function Bare(): ReactNode {
  const nav = useNav();
  const me = useMe();
  return (
    <div className="flex flex-col items-center gap-3 py-6 text-center">
      <Otter memberId={me.id} pose="paws-up" size={132} animate label="Your otter, paws up" />
      <p className="font-display text-xl font-semibold text-ink">A bare patch of mud with excellent potential.</p>
      <Button onClick={() => nav.go('/', { replace: true })}>Pick a question</Button>
    </div>
  );
}

function Calendar({ month, joined, setMonth, open, day: chosen, setDay }: { month: string; joined: string; setMonth(m: string): void; open(p: PageRow): void; day: LocalDay | null; setDay(d: LocalDay | null): void }): ReactNode {
  const today = useToday();
  const { pages, loading } = useMonthPages(month);
  const [first] = useState(firstWeekday);
  const byDay = useMemo(() => grouped(pages, (p) => p.day), [pages]);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const turn = (by: 1 | -1): void => {
    const next = addMonths(month, by);
    if (next >= joined && next <= monthOf(today)) setMonth(next);
  };
  const listed = chosen ? byDay.get(chosen) ?? [] : [];
  return (
    <div className="touch-pan-y" onPointerDown={(e) => { drag.current = { x: e.clientX, y: e.clientY }; }} onPointerUp={(e) => {
      const from = drag.current;
      drag.current = null;
      if (from && Math.abs(e.clientX - from.x) > 60 && Math.abs(e.clientY - from.y) < 40) turn(e.clientX < from.x ? 1 : -1);
    }}>
      <div className="flex items-center justify-between">
        <IconButton label="Earlier month" icon={ChevronLeft} disabled={month <= joined} onClick={() => turn(-1)} />
        <h2 className="font-display text-xl font-semibold text-ink" aria-live="polite">{monthName(month, month.slice(0, 4) !== today.slice(0, 4))}</h2>
        <IconButton label="Later month" icon={ChevronRight} disabled={month >= monthOf(today)} onClick={() => turn(1)} />
      </div>
      <div className="mt-2 overflow-hidden rounded-card bg-cove-soft pt-4">
        <ReedBed key={month} pages={pages} label={pages.length ? `Your reed bed, ${monthName(month)}. Reeds for the days you wrote.` : `Your reed bed, ${monthName(month)}. Low grass.`} />
      </div>
      <Card className="mt-4" padded="sm">
        <div className="grid grid-cols-7 text-center text-sm font-bold text-ink-2" aria-hidden="true">{Array.from({ length: 7 }, (_, i) => <span key={i} className="py-1">{weekdayName((first + i) % 7, 'short')}</span>)}</div>
        <div className="grid grid-cols-7">
          {monthGrid(month, first).flat().map((d, i) => {
            if (!d) return <span key={i} />;
            const n = byDay.get(d)?.length ?? 0;
            const number = <span className={cx('grid size-7 place-items-center rounded-pill', d === today && 'bg-surface-2 font-bold')}>{Number(d.slice(8))}</span>;
            if (!n) return <span key={d} className="flex min-h-12 flex-col items-center pt-1 text-ink-2">{number}</span>;
            return (
              <button key={d} type="button" onClick={() => setDay(d)} aria-label={`${dayName(d)}, ${NUMBER[n] ?? 'several'} ${n === 1 ? 'page' : 'pages'}`} className="flex min-h-12 flex-col items-center rounded-control pt-1 font-bold text-ink active:bg-cove-soft">
                {number}
                <svg width={22} height={16} viewBox="0 0 22 16" aria-hidden="true" focusable="false" stroke="var(--oh-good)" strokeWidth={1.8} strokeLinecap="round">
                  {(n > 1 ? [7, 15] : [11]).map((x) => <g key={x}><path d={`M${x} 15V7`} fill="none" /><path d={`M${x} 6V2.5`} stroke="var(--oh-warn)" strokeWidth={4} /></g>)}
                </svg>
              </button>
            );
          })}
        </div>
      </Card>
      {!loading && !pages.length && month === monthOf(today) && <Bare />}
      <Sheet open={listed.length > 0} onClose={() => setDay(null)} title={chosen ? formatDay(chosen, now()) : ''} padded={false}>
        <div className="pb-2">{listed.map((p) => <PageRowItem key={p.id} page={p} onOpen={open} />)}</div>
      </Sheet>
    </div>
  );
}

/** All my pages from the newest month back to `from`; grows as `from` moves. */
function usePagesSince(from: string, to: string): { pages: PageRow[]; loading: boolean } {
  const months = useMemo(() => monthsBetween(from, to), [from, to]);
  const read = useCallback(() => byNewest(months.flatMap(listPages)), [months]);
  const [state, setState] = useState<{ pages: PageRow[]; loading: boolean }>({ pages: [], loading: true });
  useEffect(() => {
    let alive = true;
    const update = (): void => { if (alive) setState((s) => ({ ...s, pages: read() })); };
    const stops = months.map((m) => db.subscribe(pagesOf(m), update));
    setState((s) => ({ ...s, loading: true }));
    void Promise.allSettled(months.map((m) => db.load(pagesOf(m)))).then(() => { if (alive) setState({ pages: read(), loading: false }); });
    return () => {
      alive = false;
      stops.forEach((stop) => stop());
    };
  }, [months, read]);
  return state;
}

function List({ joined, open, tag, setTag }: { joined: string; open(p: PageRow): void; tag: string | null; setTag(t: string | null): void }): ReactNode {
  const today = useToday();
  const [from, setFrom] = useState(() => [addMonths(monthOf(today), -2), joined].sort()[1]);
  const [limit, setLimit] = useState(STEP);
  const { pages, loading } = usePagesSince(from, monthOf(today));
  const tags = useMemo(() => recentTags(pages), [pages]);
  const found = tag ? pages.filter((p) => p.tags.includes(tag)) : pages;
  const short = !loading && found.length < limit && from > joined;
  // Not enough yet: read further back, a few months at a time, until the list is full or I had not joined yet.
  useEffect(() => {
    if (short) setFrom((f) => [addMonths(f, -3), joined].sort()[1]);
  }, [short, joined]);
  const visible = found.slice(0, limit);
  const groups = [...grouped(visible, (p) => monthOf(p.day))];
  if (loading && !pages.length) return <Skeleton className="h-64 rounded-card" />;
  if (!pages.length && !short) return <Bare />;
  return (
    <Stack gap={5}>
      {tags.length > 0 && (
        <div role="group" aria-label="Tags" className="flex flex-wrap gap-2">{[...new Set([...(tag ? [tag] : []), ...tags])].slice(0, 16).map((t) => <Chip key={t} size="sm" selected={t === tag} onClick={() => setTag(t === tag ? null : t)}>{t}</Chip>)}</div>
      )}
      {tag && !found.length && !loading && <p className="text-ink-2">Nothing with that tag here.</p>}
      {groups.map(([m, rows]) => (
        <Section key={m} className="mt-0" title={monthName(m, true)}><Card padded={false}>{rows.map((p) => <PageRowItem key={p.id} page={p} onOpen={open} />)}</Card></Section>
      ))}
      {(found.length > limit || from > joined) && <Button variant="secondary" className="justify-self-center" loading={loading} onClick={() => setLimit((n) => n + STEP)}>Earlier</Button>}
    </Stack>
  );
}

export default function Bed({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const q = nav.query;
  const today = monthOf(useToday());
  const joined = [monthOf(day.key(who.me.joinedAt)), today].sort()[0];
  const list = q.get('view') === 'list' || q.has('tag');
  const chosen = isDay(q.get('d')) ? q.get('d') : null;
  const asked = chosen ? monthOf(chosen) : q.get('m');
  const month = isMonth(asked) && asked >= joined && asked <= today ? asked : today;
  // The address holds the view, so Back from a page returns to the month and the day it was opened from.
  const show = (params: Record<string, string>): void => {
    const s = new URLSearchParams(params).toString();
    nav.go(s ? `/bed?${s}` : '/bed', { replace: true });
  };
  const open = (p: PageRow): void => nav.go(`/page/${p.id}?m=${monthOf(p.day)}`);
  return (
    <Screen title="The reed bed" subtitle="Only you can see this" headerExtra={(
      <SegmentedControl label="View" options={[{ value: 'calendar', label: 'Calendar' }, { value: 'list', label: 'List' }]} value={list ? 'list' : 'calendar'} onChange={(v) => show(v === 'list' ? { view: 'list' } : { m: month })} />
    )}>
      {list
        ? <List joined={joined} open={open} tag={q.get('tag')} setTag={(t) => show(t ? { view: 'list', tag: t } : { view: 'list' })} />
        : <Calendar month={month} joined={joined} setMonth={(m) => show({ m })} open={open} day={chosen} setDay={(d) => show(d ? { d } : { m: month })} />}
    </Screen>
  );
}
