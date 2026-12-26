// One story die. Drawn glyphs and icons share one stroke, one square and four pips, so sixty of them read as one set.
import { motion } from 'motion/react';
import { useEffect } from 'react';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import type { DieGlyph } from '../content/row';
import type { Die } from '../hooks/useDice';
import { DIE_ICONS } from './dieIcons';

const STAR = 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9-4.3-4.1 5.9-.8z';

function Glyph({ glyph, className }: { glyph: DieGlyph | 'wild'; className: string }) {
  if (glyph !== 'wild' && 'lucide' in glyph) {
    const Icon = DIE_ICONS[glyph.lucide];
    if (Icon) return <Icon className={className} strokeWidth={2} aria-hidden="true" />;
  }
  const paths = glyph === 'wild' || 'lucide' in glyph ? [STAR] : glyph.d;
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      {paths.map((d) => <path key={d} d={d} />)}
    </svg>
  );
}

/** The bare face: a small one for a book's margin, filled when it was worked in. */
export function DieFace({ die, size = 'sm', on = false }: { die: Die | undefined; size?: 'sm' | 'lg'; on?: boolean }) {
  const lg = size === 'lg';
  return (
    <span aria-hidden="true" className={cx(
      'relative grid shrink-0 place-items-center border-2 transition-colors',
      lg ? 'size-16 rounded-[1.1rem]' : 'size-7 rounded-[0.5rem] border-[1.5px]',
      on ? 'border-primary bg-primary-soft text-primary' : lg ? 'border-line-strong bg-surface text-ink-2' : 'border-line bg-transparent text-ink-3',
    )}>
      {lg ? ['left-1.5 top-1.5', 'right-1.5 top-1.5', 'left-1.5 bottom-1.5', 'right-1.5 bottom-1.5'].map((at) => (
        <span key={at} className={cx('absolute size-1 rounded-pill', at, on ? 'bg-primary' : 'bg-line-strong')} />
      )) : null}
      {die ? <Glyph glyph={die.glyph} className={lg ? 'size-9' : 'size-4'} /> : null}
    </span>
  );
}

/** A die to tap. It tumbles in from the same side on both phones. */
export function DieButton({ die, index, on, disabled, spin, onToggle }: { die: Die | undefined; index: 0 | 1; on: boolean; disabled?: boolean; spin: number; onToggle: () => void }) {
  const reduced = useReducedMotion();
  const there = die !== undefined;
  useEffect(() => { if (there) sfx.play('place', { delay: index * 0.12, pitch: 1 + index * 0.12, volume: 0.6 }); }, [there, index]);
  return (
    <button type="button" aria-pressed={on} disabled={disabled || !die} aria-label={die ? `Story die: ${die.label}` : 'A story die is rolling in'}
      onClick={() => { haptics.tap(); onToggle(); }}
      className="flex min-w-24 flex-1 flex-col items-center gap-1.5 rounded-card px-2 py-2 text-center transition-transform active:scale-95 disabled:active:scale-100">
      <motion.span key={die?.id ?? 'rolling'} initial={reduced || !die ? false : { rotate: spin, scale: 0.6, y: -18 }} animate={{ rotate: 0, scale: on ? 0.94 : 1, y: 0 }}
        transition={{ duration: 0.3, delay: index * 0.08, ease: [0.2, 1.3, 0.4, 1] }} className="block">
        <DieFace die={die} size="lg" on={on} />
      </motion.span>
      <span className={cx('text-sm font-bold leading-tight [overflow-wrap:anywhere]', on ? 'text-primary' : 'text-ink-2')}>{die?.label ?? ' '}</span>
    </button>
  );
}
