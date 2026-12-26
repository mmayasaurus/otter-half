// The fact on the table, with its missing word: empty, filling up as I type, or answered with the truth (spec 3.3, 3.6).
import type { JSX, ReactNode } from 'react';
import { Check } from 'lucide-react';
import { Card, cx } from '@/core/ui';
import { Typed } from './motion';

export const BLANK = '____';

/** Sentence with the blank read out, for screen readers and plain lists. */
export const spoken = (stem: string, filled = 'blank'): string => stem.replace(BLANK, filled);

function Blank(p: { words: string }): JSX.Element {
  const words = p.words.trim();
  return (
    <span data-blank={words ? 'typing' : 'empty'}
      className={cx('underline decoration-primary decoration-wavy decoration-2 underline-offset-[0.28em] [overflow-wrap:anywhere]', words ? 'text-primary' : 'text-transparent')}>
      {words || '\u00a0'.repeat(11)}
    </span>
  );
}

export function StemCard(p: {
  stem: string; eyebrow?: string;
  /** What I am typing. */
  typing?: string;
  /** The truth, once it is out. `fresh` writes it letter by letter. */
  truth?: string; fresh?: boolean;
  corner?: ReactNode; children?: ReactNode; size?: 'md' | 'lg';
}): JSX.Element {
  const at = p.stem.indexOf(BLANK);
  const before = p.stem.slice(0, at);
  const after = p.stem.slice(at + BLANK.length);
  const long = p.stem.length > 95;
  return (
    <Card padded="lg" className="relative overflow-hidden" data-testid="stem">
      <svg viewBox="0 0 200 12" preserveAspectRatio="none" aria-hidden="true" className="absolute inset-x-0 top-0 h-2 w-full text-primary opacity-25">
        <path d="M0 0h200v5c-8 5-17 5-25 0s-17-5-25 0-17 5-25 0-17-5-25 0-17 5-25 0-17-5-25 0-17 5-25 0S8 0 0 5z" fill="currentColor" />
      </svg>
      {p.eyebrow || p.corner ? (
        <div className="mb-2 flex min-h-6 items-center justify-between gap-3">
          <p className="text-[0.75rem] font-extrabold uppercase leading-snug tracking-[0.09em] text-ink-3">{p.eyebrow}</p>
          {p.corner}
        </div>
      ) : null}
      <h2 className={cx('font-display font-semibold leading-[1.45] text-ink [overflow-wrap:anywhere]', p.size === 'md' || long ? 'text-[1.1875rem]' : 'text-[1.375rem]')}>
        {p.truth === undefined ? <span className="sr-only">{spoken(p.stem)}</span> : null}
        <span aria-hidden={p.truth === undefined ? true : undefined}>
          {before}
          {p.truth === undefined ? <Blank words={p.typing ?? ''} /> : (
            <span data-blank="truth" className="rounded-md bg-good-soft px-1.5 py-0.5 text-good [box-decoration-break:clone] [-webkit-box-decoration-break:clone]">
              {p.fresh ? <Typed text={p.truth} /> : p.truth}
            </span>
          )}
          {after}
        </span>
      </h2>
      {p.truth !== undefined ? (
        <p className="mt-3 flex items-center gap-1.5 text-sm font-extrabold text-good"><Check size={16} strokeWidth={3.5} aria-hidden="true" />The truth</p>
      ) : null}
      {p.children}
    </Card>
  );
}
