import type { JSX } from 'react';
import { DepthWaves } from './glyphs';
import { useStageLabels } from './labels';
import { cx } from './parts';
import type { DepthBadgeProps, DepthLevel } from './types';

const TONE: Record<DepthLevel, string> = {
  1: 'bg-primary-soft text-ink border-transparent',
  2: 'bg-primary-soft text-ink border-primary/40',
  3: 'bg-primary-soft text-ink border-primary',
  4: 'bg-primary text-primary-ink border-primary',
};

/** How personal a card is: 1 to 4 wave marks and the depth word (Splash, Wade, Swim, Dive). */
export function DepthBadge(p: DepthBadgeProps): JSX.Element {
  const labels = useStageLabels();
  const depth = (Math.min(4, Math.max(1, Math.round(p.depth))) || 1) as DepthLevel;
  const name = labels.depth[depth - 1];
  return (
    <span role="img" aria-label={labels.depthAria(name)} data-stage="DepthBadge" data-depth={depth}
      className={cx('inline-flex items-center gap-1.5 rounded-pill border-2 px-2.5 py-1 text-[0.75rem] font-bold leading-none', TONE[depth])}>
      <DepthWaves depth={depth} size={16} />
      <span aria-hidden="true">{name}</span>
    </span>
  );
}
