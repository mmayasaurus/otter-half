// Rows used on the page and on its own screens: a milestone, a key date.
import type { ReactElement, ReactNode } from 'react';
import { ListRow } from '@/core/ui';
import { WhoDot, type KeyDate, type Milestone } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { useReducedMotion } from '@/core/fx';

const GLYPHS: Record<Milestone['kind'], string> = { days: '◷', months: '◐', years: '★', fun: '✦' };

export function MilestoneRow({ m, subtitle, trailing, onClick, highlight }: {
  m: Milestone; subtitle: ReactNode; trailing: ReactNode; onClick?(): void; highlight?: boolean;
}): ReactElement {
  return (
    <ListRow
      clamp={false}
      selected={highlight}
      chevron={false}
      leading={
        <span role="img" aria-label={COPY.milestones.kinds[m.kind]} className="grid size-10 place-items-center rounded-control bg-tone-soft text-xl leading-none text-tone">
          {GLYPHS[m.kind]}
        </span>
      }
      title={m.label}
      subtitle={subtitle}
      trailing={trailing}
      onClick={onClick}
    />
  );
}

/** The emoji of a key date; today it gets a ring. */
export function DateEmoji({ emoji, today }: { emoji: string | undefined; today: boolean }): ReactElement {
  const reduced = useReducedMotion();
  return (
    <span aria-hidden="true" className="relative grid size-10 place-items-center rounded-control bg-tone-soft text-xl leading-none">
      {today ? <span className={`absolute -inset-1 rounded-[1.1rem] border-2 border-tone ${reduced ? '' : 'animate-pulse'}`} /> : null}
      {emoji || '📌'}
    </span>
  );
}

export function DateTitle({ date }: { date: KeyDate }): ReactElement {
  return (
    <span className="inline-flex max-w-full items-center gap-2">
      <span className="min-w-0 break-words">{date.title}</span>
      <WhoDot who={date.who} />
    </span>
  );
}
