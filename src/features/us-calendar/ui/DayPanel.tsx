// What a day holds (spec 3.2): key dates and milestones, then plans; or a quiet line when it is free.
import type { ReactElement } from 'react';
import { ChevronRight } from 'lucide-react';
import { EmptyState, OtterAvatar } from '@/core/ui';
import { useFeature } from '@/core/registry';
import { useNav } from '@/core/nav';
import { routes, type LocalDay } from '../model';
import { COPY, FLOAT_DAYS, pick } from '../content/copy';
import type { DayMark } from '../logic/shelf';
import { shownUntil } from '../logic/time';
import { useCalendar, useOccs } from '../data/hooks';
import { OccRow } from './OccRow';

export function MarkRow({ mark }: { mark: DayMark }): ReactElement {
  const nav = useNav();
  const { feature: almanac } = useFeature('us-almanac');
  const go = mark.dateId ? () => nav.go(routes.date(mark.dateId!)) : almanac ? () => nav.open('us-almanac') : undefined;
  const body = (
    <>
      <span aria-hidden="true" className="w-15 shrink-0 text-center text-xl leading-none">{mark.emoji}</span>
      <span className="min-w-0 flex-1"><span className="font-bold break-words">{mark.title}</span>{mark.detail && <span className="text-sm text-ink-2"> · {mark.detail}</span>}</span>
      {go && <ChevronRight aria-hidden="true" className="size-4 shrink-0 text-ink-3" />}
    </>
  );
  const look = 'flex min-h-12 w-full min-w-0 items-center gap-3 rounded-control bg-accent-soft px-2 py-1.5 text-left';
  return go ? <button type="button" onClick={go} className={`${look} active:opacity-80`}>{body}</button> : <div className={look}>{body}</div>;
}

/** My otter, on its back, going nowhere. */
function FloatingOtter(): ReactElement {
  const { me } = useCalendar();
  return (
    <span className="relative mb-2 grid h-16 w-28 place-items-center" aria-hidden="true">
      <span className="us-cal-ripple absolute inset-x-1 bottom-1 h-5 rounded-pill bg-primary-soft" />
      <span className="us-cal-float relative"><OtterAvatar look={me.otter} size={58} mood="sleepy" /></span>
    </span>
  );
}

export function DayList({ day }: { day: LocalDay }): ReactElement {
  const { marks, today, loading, events, ideas, dates } = useCalendar();
  const occs = useOccs(day, day).filter((o) => shownUntil(o) >= day);
  const dayMarks = marks(day, day);
  if (loading) return <div className="h-24" />;
  if (occs.length === 0 && dayMarks.length === 0) {
    const fresh = events.every((e) => e.data.deletedAt != null) && ideas.length === 0 && dates.length === 0;
    if (fresh) return <EmptyState compact icon="🗓️" title={COPY.freshTitle} body={COPY.freshBody} />;
    return (
      <div className="flex flex-col items-center py-3 text-center text-ink-2">
        {day === today && <FloatingOtter />}
        <p>{pick(FLOAT_DAYS, day)}</p>
      </div>
    );
  }
  return (
    <ul className="space-y-1">
      {dayMarks.map((m) => <li key={m.key}><MarkRow mark={m} /></li>)}
      {occs.map((o) => <li key={o.key}><OccRow occ={o} onDay={day} /></li>)}
    </ul>
  );
}
