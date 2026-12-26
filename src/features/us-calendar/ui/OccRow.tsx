// One plan in a list (spec 3.4). The whole row opens it; its thread has its own small button.
import type { ReactElement } from 'react';
import { Repeat2 } from 'lucide-react';
import { cx } from '@/core/ui';
import { useNav } from '@/core/nav';
import { SyncWave, ThreadButton, useThreadCount, whoName } from '@/kits/us-common-kit';
import { isWrapped, occRef, occRoute, type LocalDay, type Occ } from '../model';
import { fill, SURPRISE } from '../content/copy';
import { apartLine, dayText, rangeText, rowTime, shownUntil } from '../logic/time';
import { useCalendar } from '../data/hooks';
import { OwnerMark } from './Marks';

/** "keep 7 to 10 pm free" or "keep the day free". */
export function keepFree(o: Pick<Occ, 'allDay' | 'start' | 'end' | 'day' | 'endDay'>): string {
  if (o.allDay || !o.start) return o.endDay > o.day ? SURPRISE.days : SURPRISE.day;
  return fill(SURPRISE.hours, { range: o.end ? rangeText(o.start, o.end) : `from ${rangeText(o.start, o.start).split(' to ')[0]}` });
}

export function OccRow({ occ, onDay, until = false }: { occ: Occ; onDay: LocalDay; /** say when a multi-day plan ends */ until?: boolean }): ReactElement {
  const { me, partner, face, apart, today } = useCalendar();
  const nav = useNav();
  const f = face(occ);
  const target = occRef(occ);
  const comments = useThreadCount(target);
  const apartText = apartLine(occ, apart);
  const second = f.sealed || (isWrapped(occ) && !f.secret)
    ? [keepFree(occ), occ.surprise?.dress && fill(SURPRISE.dress, { dress: occ.surprise.dress })].filter(Boolean).join(' · ')
    : [f.place, until && shownUntil(occ) !== occ.day ? `until ${dayText(occ.endDay, today)}` : ''].filter(Boolean).join(' · ');
  const time = rowTime(occ, onDay);
  return (
    <div className="flex min-w-0 items-center gap-1" data-occ={occ.key}>
      <button
        type="button" onClick={() => nav.go(occRoute(occ))}
        className="flex min-h-14 min-w-0 flex-1 items-center gap-3 rounded-control px-2 py-2 text-left transition-colors duration-150 active:bg-surface-2"
      >
        <span className={cx('nums w-15 shrink-0 text-sm font-bold text-ink-2', time.length > 7 && 'text-xs')}>{time}</span>
        <OwnerMark who={occ.who} wrapped={isWrapped(occ)} size={12} />
        <span className="min-w-0 flex-1">
          <span className="flex min-w-0 items-baseline gap-1.5">
            {f.emoji && <span aria-hidden="true" className="shrink-0">{f.emoji}</span>}
            <span className="line-clamp-2 min-w-0 font-bold break-words">{f.title}</span>
          </span>
          {second && <span className="line-clamp-1 text-sm text-ink-2">{second}</span>}
          {apartText && <span className="block text-sm text-ink-2">{apartText}</span>}
          <span className="sr-only">, {whoName(occ.who, me, partner)}{f.secret ? `, ${SURPRISE.secret}` : ''}</span>
        </span>
        {f.secret && <span role="img" aria-label="A secret" className="shrink-0">🤫</span>}
        {occ.repeat && <Repeat2 className="size-4 shrink-0 text-ink-3" role="img" aria-label="Repeats" />}
        <SyncWave pending={occ.pending} size={18} />
      </button>
      {comments > 0 && <ThreadButton target={target} compact />}
    </div>
  );
}
