// Small drawings: the shell you tick, a bulb for lanterns, and one glyph per way of growing (always beside its word).
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { MODES } from '../content/copy';
import type { HoldfastMode } from '../logic/types';

const SHELL = 'M9.5 20.4h5l.6-2.2c3.6-1.4 6-4.2 6-7.5C21.1 6.5 17 3.6 12 3.6S2.9 6.5 2.9 10.7c0 3.3 2.4 6.1 6 7.5z';
export function Shell({ filled, size = 30 }: { filled: boolean; size?: number }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={SHELL} fill={filled ? 'var(--oh-shell-soft)' : 'none'} stroke={filled ? 'var(--oh-shell)' : 'var(--oh-line-strong)'} strokeWidth={1.7} strokeLinejoin="round" strokeDasharray={filled ? undefined : '2.6 2.4'} />
      {filled && <path d="M12 17.8V6.4M10.6 17.8 7.2 7.6M13.4 17.8l3.4-10.2M9.6 17.4l-4.6-6M14.4 17.4l4.6-6" fill="none" stroke="var(--oh-shell)" strokeWidth={1.2} strokeLinecap="round" opacity={0.75} />}
    </svg>
  );
}

const BULB = 'M12 3.2C15.6 4.8 19 8.6 19 13a7 7 0 0 1-14 0C5 8.6 8.4 4.8 12 3.2Z';
export function LanternGlyph({ state, size = 26 }: { state: 'lit' | 'half'; size?: number }): ReactNode {
  return (
    <svg className="hg-lamp" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false">
      <path d={state === 'lit' ? BULB : 'M5.1 12.4h13.8A7 7 0 0 1 5 13Z'} fill="var(--oh-select)" opacity={state === 'lit' ? 1 : 0.8} />
      {state === 'lit' && <ellipse cx={9.6} cy={11} rx={1.5} ry={2.5} fill="var(--hg-gleam)" opacity={0.9} />}
      <path d={BULB} fill="none" stroke="var(--oh-shell)" strokeWidth={1.7} strokeLinejoin="round" strokeDasharray={state === 'half' ? '2.6 2.2' : undefined} />
    </svg>
  );
}

const GLYPH: Record<HoldfastMode, ReactNode> = {
  parallel: <path d="M5.5 14V6.5C5.5 4.5 4.5 3.5 3 3M10.5 14V6.5c0-2 1-3 2.5-3.5M5.5 9.5C4 9.5 3 9 2.5 8M10.5 9.5c1.5 0 2.5-.5 3-1.5" />,
  either: <path d="M8 14V6M8 9C5.5 9 4 7.500 3.600 5.500M8 7.500c2.500 0 4-1.500 4.400-3.500M4.500 14h7" />,
  'side-by-side': <path d="M5 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM11 9.500a3 3 0 1 0 0-6 3 3 0 0 0 0 6ZM2.500 13.500c3.500-1.500 7.500-1.500 11 0" />,
};
export function ModeTag({ mode, className }: { mode: HoldfastMode; className?: string }): ReactNode {
  return (
    <span className={cx('inline-flex items-center gap-1 whitespace-nowrap', className)}>
      <svg width={14} height={14} viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{GLYPH[mode]}</svg>
      {MODES[mode].name}
    </span>
  );
}
