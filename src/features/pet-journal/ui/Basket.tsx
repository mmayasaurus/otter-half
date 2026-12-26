// A little reed basket: lid on while a set is sealed. It says that something is there and nothing about what.
import type { CSSProperties, ReactNode } from 'react';
import { cx } from '@/core/ui';
import './reeds.css';

const REED = 'color-mix(in oklab, var(--oh-good) 72%, var(--oh-surface))';
export function Basket({ size = 120, curl, className }: { size?: number; /** the leaves curl shut now */ curl?: boolean; className?: string }): ReactNode {
  const leaf = (d: string, open: string, i: number): ReactNode => (
    <path d={d} fill={i === 1 ? REED : 'color-mix(in oklab, var(--oh-good) 50%, var(--oh-surface))'} stroke="var(--oh-surface)" strokeWidth={1.5}
      className={curl ? 'rn-curl' : undefined} style={{ '--open': open, '--late': `${i * 0.12}s` } as CSSProperties} />
  );
  return (
    <svg width={size} height={size * 0.8} viewBox="0 0 120 96" className={cx('shrink-0', className)} aria-hidden="true" focusable="false">
      <ellipse cx={60} cy={88} rx={44} ry={5} fill="var(--oh-line)" opacity={0.7} />
      <path d="M20 50H100L92 84Q60 92 28 84Z" fill="var(--oh-warn-soft)" stroke="var(--oh-warn)" strokeWidth={2.5} strokeLinejoin="round" />
      <path d="M24 60Q60 67 96 60M27 71Q60 78 93 71M40 52L43 86M60 53V88M80 52L77 86" fill="none" stroke="var(--oh-warn)" strokeWidth={1.8} opacity={0.6} />
      {leaf('M18 52Q24 22 58 14Q48 34 50 54Z', '-38deg', 0)}
      {leaf('M102 52Q96 22 62 14Q72 34 70 54Z', '38deg', 1)}
      {leaf('M34 54Q42 26 60 10Q78 26 86 54Q60 60 34 54Z', '0deg', 2)}
      <path d="M14 46Q60 58 106 46" fill="none" stroke="var(--oh-accent)" strokeWidth={3.5} strokeLinecap="round" pathLength={1} className={curl ? 'rn-tie' : undefined} />
      <path d="M60 52q-12-12-14-3 2 6 14 3 12-12 14-3-2 6-14 3" fill="var(--oh-accent-soft)" stroke="var(--oh-accent)" strokeWidth={2.4} />
    </svg>
  );
}
