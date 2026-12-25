import type { ReactElement } from 'react';
import { cx } from '@/core/ui';
import { DEPTHS } from '../text';
import type { Depth } from '../types';
import './prompts.css';

/** One to four ripples; Dive also carries a small lantern. Drawn in the current text colour. */
export function Ripples({ depth, size = 18 }: { depth: Depth; size?: number }): ReactElement {
  const rows = [1, 2, 3, 4].slice(0, depth);
  const top = 12 - (depth - 1) * 2.4;
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" aria-hidden="true">
      {rows.map((row, i) => {
        const half = depth === 4 && i === 3 ? 3 : 9 - i * 1.6;
        const y = top + i * 4.8;
        return <path key={row} d={`M${12 - half} ${y}q${half / 2} -2.6 ${half} 0t${half} 0`} />;
      })}
      {depth === 4 && <circle cx="20" cy="19" r="1.7" fill="currentColor" stroke="none" />}
      {depth === 4 && <path d="M20 14.6v1.4" strokeWidth="1.6" />}
    </svg>
  );
}

export function DepthBadge({ depth, size = 'md' }: { depth: Depth; size?: 'sm' | 'md' }): ReactElement {
  const known = DEPTHS[depth] ? depth : 1;
  return (
    <span className={cx('pk-badge', size === 'sm' ? 'pk-badge--sm' : '')} data-depth={known}>
      <Ripples depth={known} size={size === 'sm' ? 15 : 18} />
      <span className="oh-sr">Depth: </span>
      {DEPTHS[known].label}
    </span>
  );
}
