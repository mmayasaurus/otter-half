// The next weeks as plain rows, page by page (spec 3.3). Days off screen are skipped by the browser (calendar.css).
import { useEffect, useMemo, useRef, useState, type ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { Button, EmptyState } from '@/core/ui';
import { useNav } from '@/core/nav';
import { addDays } from '@/kits/us-plan-kit';
import { AGENDA_EARLIER_DAYS, AGENDA_EARLIER_MAX, AGENDA_MAX_DAYS, AGENDA_PAGE_DAYS, routes } from '../model';
import { COPY } from '../content/copy';
import { groupAgenda } from '../logic/agenda';
import { useCalendar, useOccs } from '../data/hooks';
import { MarkRow } from './DayPanel';
import { OccRow } from './OccRow';

/** Three years of a daily plan at most: the whole range the agenda can reach. */
const CAP = AGENDA_MAX_DAYS + AGENDA_EARLIER_MAX + 1;

export function AgendaList(): ReactElement {
  const { today, marks, ideas, loading } = useCalendar();
  const nav = useNav();
  const [ahead, setAhead] = useState<number>(AGENDA_PAGE_DAYS);
  const [earlier, setEarlier] = useState(0);
  const from = addDays(today, -earlier);
  const to = addDays(today, ahead);
  const occs = useOccs(from, to, CAP);
  const days = useMemo(() => groupAgenda(occs, marks(from, to), from, to, today), [occs, marks, from, to, today]);

  const more = ahead < AGENDA_MAX_DAYS;
  const empty = days.length === 0;
  const end = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const el = end.current;
    if (!el || !more || loading || empty) return;
    const watch = new IntersectionObserver(([e]) => {
      if (e.isIntersecting) setAhead((n) => Math.min(AGENDA_MAX_DAYS, n + AGENDA_PAGE_DAYS));
    }, { rootMargin: '400px' });
    watch.observe(el);
    return () => watch.disconnect();
    // `ahead` re-arms the watcher: a page that added nothing must ask for the next one.
  }, [more, loading, ahead, empty]);

  if (loading) return <div className="h-40" />;
  return (
    <div>
      <div className="flex flex-wrap items-center justify-between gap-2 pb-2">
        {earlier < AGENDA_EARLIER_MAX
          ? <Button size="sm" variant="ghost" onClick={() => setEarlier((n) => Math.min(AGENDA_EARLIER_MAX, n + AGENDA_EARLIER_DAYS))}>Earlier</Button> : <span />}
        {ideas.length > 0 && (
          <Button size="sm" variant="secondary" onClick={() => nav.go(routes.someday)}>
            <span className="inline-flex items-center gap-1">Someday · {ideas.length} {ideas.length === 1 ? 'idea' : 'ideas'}<ChevronRight className="size-4" aria-hidden="true" /></span>
          </Button>
        )}
      </div>
      {empty && (
        <>
          <EmptyState icon="🌊" title={COPY.agendaTitle} body={COPY.agendaBody} action={<Button onClick={() => nav.go(routes.create())}>Add something</Button>} />
          {more && <Button variant="ghost" size="sm" block onClick={() => setAhead(AGENDA_MAX_DAYS)}>Look further ahead</Button>}
        </>
      )}
      {days.map((g) => (
        <section key={g.day} aria-label={g.heading} className="us-cal-day relative">
          {g.month && <p className="pt-5 pb-1 font-display text-2xl">{g.month}</p>}
          <h3 className="sticky top-0 z-2 bg-bg py-2 text-sm font-bold text-ink-2">{g.heading}</h3>
          <ul className="space-y-1 rounded-card bg-surface p-1.5 shadow-card">
            {g.marks.map((m) => <li key={m.key}><MarkRow mark={m} /></li>)}
            {g.occs.map((o) => <li key={o.key}><OccRow occ={o} onDay={g.day} until /></li>)}
          </ul>
        </section>
      ))}
      {more ? <div ref={end} className="h-8" /> : empty ? null : <p className="py-6 text-center text-sm text-ink-3">That's two years ahead. Plenty of water.</p>}
    </div>
  );
}
