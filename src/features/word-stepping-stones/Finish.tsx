// How a crossing ended (spec 3.7): the grade, our route beside the otter's, and a shortcut when there was one.
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { ChevronDown } from 'lucide-react';
import { celebrate, haptics, sfx, useReducedMotion } from '@/core/fx';
import { useMe } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { cx } from '@/core/ui';
import { useDictionary } from '@/kits/word-kit';
import type { Word } from '@/kits/word-kit';
import { GRADE_LINES, pickLine, t, up } from './copy';
import { Arrival, GradeBadge, HelpBadges, Route, StepLine } from './parts';
import { gradeOf, shortestPath } from './rules';
import type { Crossing } from './rules';
import { useDistances } from './store';

/** The otter's everyday way, and a shorter one if the deep water has it (spec 4.5). */
export function useWays(x: Crossing): { otter: Word[] | null; shortcut: Word[] | null; status: 'loading' | 'ready' | 'error' } {
  const { dict, status } = useDictionary();
  const known = x.route.length > 0;
  const needed = !known || x.par < x.route.length;
  const D = useDistances(needed ? dict : null, needed ? x.target : null, 300);
  const best = dict && D ? shortestPath(dict, D, x.start) : null;
  if (!known) return { otter: best, shortcut: null, status };
  return { otter: x.route, shortcut: best && best.length < x.route.length ? best : null, status };
}

export function OtterWay({ x, play }: { x: Crossing; play?: boolean }) {
  const { otter, status } = useWays(x);
  if (otter) return <Route start={x.start} path={otter} target={x.target} play={play} />;
  return <p className="py-6 text-center text-sm text-ink-2">{t(status === 'error' ? 'dictError' : 'dictLoading')}</p>;
}

export function Shortcut({ x }: { x: Crossing }) {
  const [open, setOpen] = useState(false);
  const { shortcut } = useWays(x);
  if (!shortcut) return null;
  return (
    <div className="w-full rounded-card bg-surface-2">
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left text-sm font-bold text-ink">
        <span className="min-w-0 flex-1">A shortcut through deep water ({shortcut.length} steps)</span>
        <ChevronDown className={cx('size-5 flex-none transition-transform motion-reduce:transition-none', open && 'rotate-180')} aria-hidden="true" />
      </button>
      {open && <div className="mx-auto max-w-44 px-3 pb-3"><Route start={x.start} path={shortcut} target={x.target} /></div>}
    </div>
  );
}

export interface FinishProps {
  thing: string;
  x: Crossing;
  crossed: boolean;
  steps: number;
  path: readonly Word[];
  ears: boolean;
  gifts?: number;
  /** Whose route it is. */
  heading: string;
  partner: Member | null;
  /** Otters on the far bank: me, or the two of us. */
  both?: boolean;
  /** Somebody else's crossing: their otter arrives. */
  walker?: Member | null;
  owners?: readonly string[];
  linkAt?: number;
  tail?: readonly Word[];
  /** It ended just now (or I have not watched it yet): play it. */
  fresh: boolean;
  /** Said above the grade line, for the tide or a round put away. */
  note?: string | null;
  children?: ReactNode;
}

const STEP_MS = 80;

export function Finish({ thing, x, crossed, steps, path, ears, gifts = 0, heading, partner, both, walker, owners, linkAt, tail, fresh, note, children }: FinishProps) {
  const me = useMe();
  const still = useReducedMotion();
  const [play] = useState(fresh);
  const grade = gradeOf(steps, x.par, crossed);
  const stones = path.length;
  useEffect(() => {
    if (!play) return;
    if (!crossed) {
      sfx.play('splash');
      return;
    }
    const timer = setTimeout(() => {
      sfx.play('win');
      haptics.success();
      celebrate(linkAt !== undefined ? 'hearts' : grade === 'dry' ? 'pearls' : 'stars');
    }, still ? 0 : stones * STEP_MS + 200);
    return () => clearTimeout(timer);
  }, [play, crossed, grade, stones, still, linkAt]);
  const moving = play && !still;
  return (
    <section aria-label="How it went" className="flex w-full flex-col items-center gap-3 text-center" data-testid="finish">
      <Arrival grade={grade} who={both ? [me, partner] : [walker ?? me]} play={play} />
      {note && <p role="status" className="text-sm font-bold text-balance text-ink">{note}</p>}
      <GradeBadge grade={grade} />
      <p className="font-display text-lg leading-snug text-balance text-ink">{pickLine(thing, GRADE_LINES[grade])}</p>
      <StepLine steps={steps} par={x.par} />
      {crossed && steps < x.par && <p className="font-bold text-balance text-good">{t('underPar')}</p>}
      <HelpBadges ears={ears} gifts={gifts} partner={partner?.name ?? 'your partner'} />
      <div className="grid w-full grid-cols-[repeat(auto-fit,minmax(8.5rem,1fr))] gap-3">
        <section aria-label={`${heading}, ${up(x.start)} to ${up(x.target)}`} className="flex min-w-0 flex-col gap-2 rounded-card border border-line bg-surface p-2.5">
          <h3 className="text-sm font-bold text-ink-2">{heading}</h3>
          <Route start={x.start} path={path} target={x.target} owners={owners} linkAt={linkAt} tail={tail} play={moving} />
        </section>
        <section aria-label={t('otterRoute')} className="flex min-w-0 flex-col gap-2 rounded-card border border-line bg-surface p-2.5">
          <h3 className="text-sm font-bold text-ink-2">{t('otterRoute')}</h3>
          <OtterWay x={x} play={moving} />
        </section>
      </div>
      <Shortcut x={x} />
      {children}
    </section>
  );
}
