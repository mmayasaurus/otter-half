import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { categoryOf } from '../content';
import { difficultyName } from '../decks';
import type { StepItem } from '../logic/types';

/** The question itself: where it comes from, how hard it is, and the stem. */
export function QuestionCard({ step, eyebrow, badge, children, className }: {
  step: StepItem; eyebrow?: string; badge?: ReactNode; children?: ReactNode; className?: string;
}) {
  const category = categoryOf(step.cat);
  const long = step.q.length > 90;
  return (
    <section data-question={step.id} className={cx('flex flex-col gap-4', className)}>
      <div className="rounded-card bg-surface p-4 shadow-card">
        <div className="flex items-start justify-between gap-3">
          <p className="text-sm font-bold leading-snug text-ink-2">
            {eyebrow ?? <><span aria-hidden="true">{category.glyph}</span> {category.title} · {difficultyName(step.d)}</>}
          </p>
          {badge}
        </div>
        <h2 className={cx('mt-2 font-display font-semibold text-ink [overflow-wrap:anywhere]', long ? 'text-xl leading-snug' : 'text-2xl leading-tight')}>{step.q}</h2>
      </div>
      {children}
    </section>
  );
}
