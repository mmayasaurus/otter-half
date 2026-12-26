// My own waters by month. There is no route that shows anyone else's (spec 3.5).
import { useMemo, useRef } from 'react';
import type { ReactNode } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { day, useToday } from '@/core/services';
import { Button, Card, IconButton, Screen, Sheet, Skeleton, Stack, cx } from '@/core/ui';
import { byDay, dayMain, monthGrid, pips, weekdayHeads } from '../calendar';
import { STATES, STATE_LIST } from '../content/states';
import { addMonths, monthOf, weekdayOf } from '../days';
import { useMonthEntries, useMyEntries } from '../store';
import type { Who } from '../store';
import type { EntryRow, LocalDay } from '../types';
import { SeaGlyph } from '../ui/SeaGlyph';
import { EntryListRow } from '../ui/rows';
import '../ui/fluff.css';

const LONG = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];

/** 0 = Sunday … 6 = Saturday, from the phone's own language settings. */
export function localeWeekStart(locale = typeof navigator === 'undefined' ? 'en-GB' : navigator.language): number {
  try {
    const l = new Intl.Locale(locale) as Intl.Locale & { getWeekInfo?(): { firstDay: number }; weekInfo?: { firstDay: number } };
    return ((l.getWeekInfo?.() ?? l.weekInfo)?.firstDay ?? 1) % 7;
  } catch {
    return 1;
  }
}
const monthName = (month: string): string => new Date(Number(month.slice(0, 4)), Number(month.slice(5)) - 1, 1).toLocaleDateString(undefined, { month: 'long', year: 'numeric' });
const dayName = (d: LocalDay): string => `${LONG[weekdayOf(d)]} ${Number(d.slice(8))}`;

function DayCell({ date, entries, today, index, still, onOpen }: { date: LocalDay; entries: EntryRow[] | undefined; today: boolean; index: number; still: boolean; onOpen(): void }): ReactNode {
  const main = entries ? dayMain(entries) : null;
  const number = <span className={cx('text-sm leading-none', today ? 'font-extrabold text-ink underline decoration-2 underline-offset-4' : 'font-semibold text-ink-2')}>{Number(date.slice(8))}</span>;
  const box = 'flex min-h-14 w-full flex-col items-center justify-start gap-1 rounded-control pb-1 pt-1.5';
  if (!main || !entries) {
    return today
      ? <button type="button" aria-label={`${dayName(date)}, today`} className={box} onClick={onOpen}>{number}</button>
      : <div className={box}>{number}</div>;
  }
  return (
    <button type="button" onClick={onOpen} aria-label={`${dayName(date)}, ${STATES[main].name}, ${entries.length} ${entries.length === 1 ? 'entry' : 'entries'}`}
      className={cx(box, STATES[main].soft, STATES[main].text, 'transition-transform active:scale-95')}>
      {number}
      <span className={still ? undefined : 'fu-pop'} style={{ animationDelay: `${index * 12}ms` }}><SeaGlyph state={main} size={22} /></span>
      <span aria-hidden="true" className="flex gap-0.5">{Array.from({ length: pips(entries.length) }, (_, i) => <span key={i} className="size-1 rounded-pill bg-current" />)}</span>
    </button>
  );
}

export default function Calendar({ who }: { who: Who }): ReactNode {
  const nav = useNav();
  const reduced = useReducedMotion();
  const today = useToday();
  const last = monthOf(today);
  const joined = monthOf(day.key(who.me.joinedAt));
  const first = joined < last ? joined : last;
  const asked = nav.query.get('m') ?? nav.query.get('d')?.slice(0, 7) ?? last;
  const month = !/^\d{4}-(0[1-9]|1[0-2])$/.test(asked) || asked > last ? last : asked < first ? first : asked;
  const { entries, loading } = useMonthEntries(month);
  const recent = useMyEntries();
  const days = useMemo(() => byDay(entries), [entries]);
  const start = localeWeekStart();
  const picked = nav.query.get('d');
  const open = picked && monthOf(picked) === month ? picked : null;
  const list = open ? days.get(open) ?? [] : [];
  const swipe = useRef<{ x: number; y: number } | null>(null);

  const show = (m: string, d?: string): void => nav.go(`/calendar?m=${m}${d ? `&d=${d}` : ''}`, { replace: true });
  const page = (n: number): void => {
    const next = addMonths(month, n);
    if (next >= first && next <= last) show(next);
  };
  const none = !loading && !recent.loading && !entries.length && !recent.entries.length && first >= addMonths(last, -2);
  let index = 0;
  return (
    <Screen title="Calendar" subtitle="Only you can see this">
      <Stack gap={4}>
        <Card padded="sm">
          {/* In large text the month takes a line of its own, above the arrows. */}
          <div className="@container mb-2"><div className="flex flex-wrap items-center justify-between gap-1">
            <IconButton label="Earlier month" icon={<ChevronLeft size={22} strokeWidth={2.6} />} disabled={month <= first} onClick={() => page(-1)} />
            <h2 aria-live="polite" className="order-first w-full text-balance @min-[13.5rem]:order-none @min-[13.5rem]:w-auto @min-[13.5rem]:min-w-0 @min-[13.5rem]:flex-1 text-center font-display text-lg font-semibold leading-tight text-ink">{monthName(month)}</h2>
            <IconButton label="Later month" icon={<ChevronRight size={22} strokeWidth={2.6} />} disabled={month >= last} onClick={() => page(1)} />
          </div></div>
          <div key={month} className="@container" role="group" aria-label={monthName(month)} style={{ touchAction: 'pan-y' }}
            onPointerDown={(e) => { swipe.current = { x: e.clientX, y: e.clientY }; }}
            onPointerCancel={() => { swipe.current = null; }}
            onPointerUp={(e) => {
              const s = swipe.current;
              swipe.current = null;
              if (s && Math.abs(e.clientX - s.x) > 50 && Math.abs(e.clientY - s.y) < 60) page(e.clientX < s.x ? 1 : -1);
            }}>
            <div aria-hidden="true" className="mb-1 grid grid-cols-7 gap-1 text-center text-xs font-bold text-ink-3">{weekdayHeads(start).map((w) => <span key={w}>{w[0]}<span className="hidden @min-[13.5rem]:inline">{w.slice(1)}</span></span>)}</div>
            <div className="grid grid-cols-7 gap-1">
              {monthGrid(month, start).flat().map((d, i) => {
                if (!d) return <span key={`blank-${i}`} />;
                if (loading) return <Skeleton key={d} className="min-h-14 rounded-control" />;
                const inDay = days.get(d);
                return <DayCell key={d} date={d} entries={inDay} today={d === today} index={inDay ? index++ : 0} still={reduced} onOpen={() => show(month, d)} />;
              })}
            </div>
          </div>
          <ul aria-label="What the marks mean" className="mt-3 flex flex-wrap justify-center gap-x-4 gap-y-1 border-t border-line pt-3">
            {STATE_LIST.map((s) => <li key={s} className="flex items-center gap-1 text-xs font-bold text-ink-2"><SeaGlyph state={s} size={16} className={STATES[s].text} />{STATES[s].name}</li>)}
          </ul>
        </Card>
        {none && <p className="text-center text-ink-2">Your waters will collect here, one day at a time.</p>}
      </Stack>
      <Sheet open={open !== null && !loading && (list.length > 0 || open === today)} onClose={() => show(month)} title={open ? dayName(open) : ''}>
        {list.length ? <div>{list.map((e) => <EntryListRow key={e.id} entry={e} detail onClick={() => nav.go(`/entry/${e.id}?m=${month}`)} />)}</div> : (
          <div className="grid gap-4 pb-2"><p className="text-ink-2">Nothing noted yet today. Twenty seconds is plenty.</p><Button block size="lg" onClick={() => nav.go('/new')}>Fluff up</Button></div>
        )}
      </Sheet>
    </Screen>
  );
}
