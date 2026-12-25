// The four sea states as drawings. The shape carries the meaning; the colour only helps.
import type { ReactNode } from 'react';
import { cx } from '@/core/ui';
import { STATES } from '../content/states';
import type { SeaState } from '../types';

const SHAPES: Record<SeaState, ReactNode> = {
  sparkling: (
    <>
      <path d="M12 1.6 C12.5 5 13.6 6.1 17 6.6 C13.6 7.1 12.5 8.2 12 11.6 C11.5 8.2 10.4 7.1 7 6.6 C10.4 6.1 11.5 5 12 1.6Z" fill="currentColor" strokeWidth={1} />
      <path d="M2.5 19.5 Q6.8 12.4 11.2 19.5 M12.8 19.5 Q17.2 12.4 21.5 19.5" />
    </>
  ),
  still: (
    <>
      <circle cx={12} cy={11.6} r={3.7} />
      <path d="M2.8 17 H21.2" />
    </>
  ),
  choppy: <path d="M2.4 17.4 L6.2 8.4 L9.2 15.2 L12 6.4 L14.8 15.2 L17.8 8.4 L21.6 17.4" />,
  foggy: (
    <>
      <path d="M3 18.4 H21" />
      <path d="M5.8 12.6 H18.2" />
      <path d="M8.6 6.8 H15.6" strokeDasharray="0.1 3.4" />
    </>
  ),
};

/** `label` false = decorative (the state's name stands next to it in text). */
export function SeaGlyph({ state, size = 24, label = false, className }: { state: SeaState; size?: number; label?: boolean; className?: string }): ReactNode {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round"
      className={cx('shrink-0', className)} focusable="false" {...(label ? { role: 'img', 'aria-label': STATES[state].name } : { 'aria-hidden': true })}>
      {SHAPES[state]}
    </svg>
  );
}

/** The glyph on a round tint, for rows and cards. */
export function SeaBadge({ state, size = 40 }: { state: SeaState; size?: number }): ReactNode {
  const s = STATES[state];
  return (
    <span className={cx('inline-grid shrink-0 place-items-center rounded-pill', s.soft, s.text)} style={{ width: size, height: size }}>
      <SeaGlyph state={state} size={Math.round(size * 0.62)} />
    </span>
  );
}
