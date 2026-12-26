// What the writer may see of the story: one strip of paper under a fold (spec 3.3, 4.4).
import { useEffect, useRef } from 'react';
import type { ReactNode } from 'react';
import { Skeleton, cx } from '@/core/ui';
import type { Who } from '@/kits/party-stage-kit';
import type { Kept, SliverView } from '../logic/text';
import type { MemberId, Vis } from '../logic/types';

/** A strip of paper whose upper part is folded back. */
export function Paper({ label, folded = true, children, className }: { label?: string; folded?: boolean; children: ReactNode; className?: string }) {
  return (
    <section aria-label={label} className={cx('relative overflow-hidden rounded-card bg-surface shadow-card', className)}>
      {folded ? (
        <div aria-hidden="true" className="h-4 bg-surface-2" style={{ clipPath: 'polygon(0 0, 100% 0, calc(100% - 0.9rem) 100%, 0.9rem 100%)' }} />
      ) : null}
      <div className="flex flex-col gap-1.5 px-5 pb-5 pt-3">
        {label ? <p className="text-xs font-bold uppercase tracking-wide text-ink-3">{label}</p> : null}
        {children}
      </div>
    </section>
  );
}

/** A 3 px stripe in the writer's colour, never without the initial. */
export function Signed({ who, children, small }: { who: Who | undefined; children: ReactNode; small?: boolean }) {
  return (
    <div className="flex gap-2.5 border-l-[3px] pl-3" style={{ borderColor: who?.color || 'var(--color-line-strong)' }}>
      <div className={cx('min-w-0 flex-1 [overflow-wrap:anywhere]', small ? 'text-base' : 'text-[1.0625rem] leading-relaxed')}>{children}</div>
      <span className="shrink-0 pt-0.5 text-xs font-bold text-ink-3" aria-label={who ? `by ${who.name}` : 'the opener'}>{who ? Array.from(who.name)[0]?.toUpperCase() : '✶'}</span>
    </div>
  );
}

const LABELS: Record<Vis, string> = { line: 'The last line', words: 'The last five words', all: 'The story so far' };
const big = 'font-display text-[1.375rem] leading-snug [overflow-wrap:anywhere]';

export function Sliver({ view, vis, turn, waiting, who }: {
  view: SliverView; vis: Vis; turn: number;
  /** the line before this one is still on its way */
  waiting: boolean;
  who: (id: MemberId | null) => Who | undefined;
}) {
  if (waiting) return <Paper label={LABELS[vis]}><div role="status" aria-label="The last line is on its way"><Skeleton variant="text" lines={2} /></div></Paper>;
  if (view.kind === 'blank') return <Paper folded={false} label="Your opener"><p className={cx(big, 'text-ink-2')}>A blank page. Begin anywhere.</p></Paper>;
  if (view.kind === 'all') return <Paper label={LABELS.all}><SoFar pages={view.pages} who={who} /></Paper>;
  const label = turn === 1 ? 'Your opener' : LABELS[vis];
  return (
    <Paper label={label} folded={turn > 1}>
      <p className={big}>{view.kind === 'words' && view.clipped ? <span className="text-ink-3">… </span> : null}{view.text}</p>
    </Paper>
  );
}

function SoFar({ pages, who }: { pages: Kept[]; who: (id: MemberId | null) => Who | undefined }) {
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => { const el = box.current; if (el) el.scrollTop = el.scrollHeight; }, [pages.length]);
  return (
    // eslint-disable-next-line jsx-a11y/no-noninteractive-tabindex -- a scrolling region has to be reachable by keyboard
    <div ref={box} tabIndex={0} role="group" aria-label="The story so far" className="-mr-3 flex max-h-[40dvh] flex-col gap-3 overflow-y-auto overscroll-contain pr-3">
      {pages.map((p) => <Signed key={p.turn} who={who(p.by)}><p>{p.text}</p></Signed>)}
    </div>
  );
}
