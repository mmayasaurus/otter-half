// Rows used on the page and on its own screens: a milestone, a key date.
import type { ReactElement } from 'react';
import { ListRow } from '@/core/ui';
import { WhoDot, type KeyDate, type Milestone } from '@/kits/us-common-kit';
import { COPY } from '../content/copy';
import { useReducedMotion } from '@/core/fx';

// Drawn, not typed: phones disagree about how the characters ◷ ◐ ★ ✦ look, and some lack them.
const GLYPHS: Record<Milestone['kind'], ReactElement> = {
  days: <><circle cx="12" cy="12" r="8" fill="none" /><path d="M12 7.5V12h4.5" fill="none" /></>,
  months: <><circle cx="12" cy="12" r="8" fill="none" /><path d="M12 4a8 8 0 0 0 0 16z" /></>,
  years: <path d="m12 4 2.4 5.2 5.6.7-4.1 3.9 1 5.6-4.9-2.7-4.9 2.7 1-5.6L4 9.9l5.6-.7z" />,
  fun: <path d="M12 3.5c.9 5 3.5 7.6 8.5 8.5-5 .9-7.6 3.5-8.5 8.5-.9-5-3.5-7.6-8.5-8.5 5-.9 7.6-3.5 8.5-8.5z" />,
};

export function MilestoneRow({ m, subtitle, countdown, onClick, highlight, className }: {
  m: Milestone; subtitle: string; countdown?: string; onClick?(): void; highlight?: boolean; className?: string;
}): ReactElement {
  return (
    <ListRow
      clamp={false}
      selected={highlight}
      chevron={false}
      leading={
        <span role="img" aria-label={COPY.milestones.kinds[m.kind]} className="grid size-10 place-items-center rounded-control bg-tone-soft text-tone">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="size-6" fill="currentColor" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" strokeLinecap="round">{GLYPHS[m.kind]}</svg>
        </span>
      }
      title={m.label}
      subtitle={subtitle}
      trailing={countdown ? <span className="nums whitespace-nowrap">{countdown}</span> : undefined}
      className={className}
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
