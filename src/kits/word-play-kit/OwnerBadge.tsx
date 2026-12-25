import type { CSSProperties } from 'react';
import type { MemberId } from '@/kits/word-kit';
import { drawn, useOwnerStyle } from './owner';
import './play.css';

const SIZE = { xs: 16, sm: 22, md: 30 } as const;

export interface OwnerBadgeProps {
  owner: MemberId;
  size?: 'xs' | 'sm' | 'md';
}

/** Who found or placed it: a ring in their colour (solid or dashed) around their initial. */
export function OwnerBadge({ owner, size = 'sm' }: OwnerBadgeProps) {
  const style = useOwnerStyle()(owner);
  const px = SIZE[size];
  const vars = {
    '--wpk-badge': `${px}px`,
    '--wpk-owner': drawn(style.color),
    fontSize: px * (style.initial.length > 1 ? 0.42 : 0.56),
  } as CSSProperties;
  return (
    <span className="wpk-badge" role="img" aria-label={style.name} title={style.name} data-pattern={style.pattern} style={vars}>
      <span aria-hidden="true">{style.initial}</span>
    </span>
  );
}
