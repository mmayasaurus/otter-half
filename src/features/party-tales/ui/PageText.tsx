// The words of one page. Real text in reading order, with the page number for anyone who hears it instead.
import type { JSX, Ref } from 'react';
import { cx } from '@/core/ui';
import { pageOf } from '../strings';
import type { TextSize } from '../types';

export const SIZE_CLASS: Record<TextSize, string> = { s: 'text-[1.0625rem]', m: 'text-[1.1875rem]', l: 'text-[1.4375rem]' };

export function PageText({ paragraphs, size, page, first }: {
  paragraphs: readonly string[]; size: TextSize; page?: number; first?: Ref<HTMLParagraphElement>;
}): JSX.Element {
  return (
    <div className={cx('mx-auto flex w-full max-w-[34ch] flex-col gap-4 font-display leading-[1.6] text-ink [overflow-wrap:anywhere]', SIZE_CLASS[size])}>
      {paragraphs.map((text, i) => (
        <p key={i} ref={i === 0 ? first : undefined} tabIndex={i === 0 && first ? -1 : undefined} data-page-text={page} className="outline-none">
          {i === 0 && page !== undefined ? <span className="sr-only">{`${pageOf(page + 1)}. `}</span> : null}
          {text}
        </p>
      ))}
    </div>
  );
}
