import type { JSX } from 'react';
import { Skeleton } from '@/core/ui';
import { DepthBadge } from './DepthBadge';
import { BottleGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { promptStep } from './logic';
import { cx, tintStyle } from './parts';
import type { PromptCardProps } from './types';

/** The card on the table: one prompt, its depth, an optional bottle label, small print and an actions row. */
export function PromptCard(p: PromptCardProps): JSX.Element {
  const labels = useStageLabels();
  const step = promptStep(p.text, p.size ?? 'lg');
  const loading = p.text.trim() === '';
  const centred = step.align === 'center';
  return (
    <article data-stage="PromptCard" aria-busy={loading || undefined}
      className="psk-driftwood rounded-card bg-surface p-5 text-ink shadow-card">
      {p.from || p.eyebrow || p.depth ? (
        <header className="mb-3 flex flex-wrap-reverse items-start justify-end gap-x-3 gap-y-2">
          <div className="flex min-w-[min(100%,8.5rem)] flex-1 flex-col items-start gap-2">
            {p.from ? (
              <span className="inline-flex max-w-full items-center gap-1.5 rounded-r-pill rounded-l-[0.375rem] border-l-[3px] bg-surface-2 py-1.5 pl-2 pr-3 text-[0.8125rem] font-bold leading-tight text-ink"
                style={tintStyle(p.from, 'borderColor')}>
                <BottleGlyph size={18} className="flex-none text-primary" />
                <span className="min-w-0 [overflow-wrap:break-word]">{labels.bottleFrom(p.from.name)}</span>
              </span>
            ) : null}
            {p.eyebrow ? (
              <p className="max-w-full py-1 [overflow-wrap:anywhere] text-[0.75rem] font-extrabold uppercase leading-snug tracking-[0.09em] text-ink-3">{p.eyebrow}</p>
            ) : null}
          </div>
          {p.depth ? <span className="flex-none"><DepthBadge depth={p.depth} /></span> : null}
        </header>
      ) : null}
      {loading ? (
        <div className="flex min-h-[4rem] items-center"><Skeleton variant="text" width="82%" height="1.5rem" /></div>
      ) : (
        <h2 className={cx('whitespace-pre-line font-display font-semibold [overflow-wrap:anywhere]', centred ? 'py-2 text-center' : 'text-left')}
          style={{ fontSize: `${step.rem}rem`, lineHeight: 1.25 }}>
          {p.text}
        </h2>
      )}
      {p.note ? (
        <p className={cx('mt-4 border-t border-line pt-3 text-[0.875rem] leading-snug text-ink-2', centred && 'text-center')}>{p.note}</p>
      ) : null}
      {p.actions ? <div className="mt-4 flex flex-wrap items-center justify-end gap-2">{p.actions}</div> : null}
    </article>
  );
}
