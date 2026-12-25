// A finished story, read together: cover, pages, "The end". Swipe, tap a side, use the arrows or the keyboard.
import { useId, useMemo, useRef, useState } from 'react';
import type { JSX, KeyboardEvent, PointerEvent as ReactPointerEvent } from 'react';
import { Check, ChevronLeft, ChevronRight, X } from 'lucide-react';
import { Button, IconButton } from '@/core/ui';
import { pageAnnouncement } from './a11y';
import { AuthorStripe, KeepsakeGlyph } from './glyphs';
import { useStageLabels } from './labels';
import { authorMark, bookAuthors, bookGesture, bookStart, segmentHighlights } from './logic';
import { Overlay } from './Overlay';
import { PartnerOtter } from './PartnerOtter';
import { cx, SrOnly, tintOf, tintStyle, useMotion } from './parts';
import { partySfx } from './sfx';
import type { ReadAloudBookProps } from './types';

const COVER = -1;

export function ReadAloudBook(p: ReadAloudBookProps): JSX.Element {
  const labels = useStageLabels();
  const motion = useMotion();
  const titleId = useId();
  const total = p.pages.length;
  const end = total;
  const [turn, setTurn] = useState<{ at: number; dir: 'next' | 'prev' | null }>(() => ({ at: bookStart(p.startPage, total), dir: null }));
  const at = Math.min(turn.at, end); // pages may shrink under us
  const nextButton = useRef<HTMLButtonElement | null>(null);
  const press = useRef<{ id: number; x: number; y: number } | null>(null);
  const authors = useMemo(() => bookAuthors(p.pages), [p.pages]);
  const page = at >= 0 && at < total ? p.pages[at]! : null;

  const go = (dir: 'next' | 'prev') => {
    const to = dir === 'next' ? at + 1 : at - 1;
    if (to < COVER || to > end) return;
    setTurn({ at: to, dir });
    partySfx.pageTurn();
  };

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>) => {
    if (e.key === 'ArrowRight') { e.preventDefault(); go('next'); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); go('prev'); }
  };
  const onPointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    press.current = (e.target as Element).closest('button') ? null : { id: e.pointerId, x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    const from = press.current;
    press.current = null;
    if (!from || from.id !== e.pointerId) return;
    const box = e.currentTarget.getBoundingClientRect();
    const dir = bookGesture({ dx: e.clientX - from.x, dy: e.clientY - from.y, x: e.clientX - box.left, width: box.width });
    if (dir) go(dir);
  };

  const slide = motion && turn.dir ? (turn.dir === 'next' ? 'psk-page-next' : 'psk-page-prev') : '';
  const said = page ? pageAnnouncement(page, at, total, labels) : at === end ? labels.book.end : '';

  return (
    <Overlay tone="cover" labelledBy={titleId} onEscape={p.onClose} onKeyDown={onKeyDown} initialFocus={nextButton}>
      <div data-stage="ReadAloudBook" data-book-page={at === COVER ? 'cover' : at === end ? 'end' : at + 1} className="bg-speckle flex min-h-0 flex-1 flex-col">
        <div className="flex min-h-[3.5rem] flex-none items-center gap-2 px-2">
          <IconButton label={labels.book.close} icon={X} onClick={p.onClose} />
          <h2 id={titleId} className={cx('min-w-0 flex-1 truncate pr-11 text-center font-display text-[1rem] font-semibold text-ink-2', !page && 'psk-sr-only')}>{p.title}</h2>
        </div>

        <div onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { press.current = null; }}
          data-book-region="" className="flex min-h-0 flex-1 touch-pan-y overflow-hidden px-4 pb-6 pt-1">
          <SrOnly live="polite" atomic>{said}</SrOnly>
          <div key={at} className={cx('relative mx-auto flex min-h-0 w-full max-w-[26rem] flex-col overflow-hidden rounded-[0.5rem_1.375rem_1.375rem_0.5rem] shadow-card', at === COVER ? 'bg-primary text-primary-ink dark:bg-primary-soft dark:text-ink' : 'bg-surface text-ink', slide)}>
            {/* the spine */}
            <span aria-hidden="true" className={cx('absolute inset-y-0 left-0 w-3 border-r', at === COVER ? 'border-primary-ink/25 bg-primary-ink/10' : 'border-line bg-surface-2')} />

            {at === COVER ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto pl-8 pr-6 py-8">
                <div className="m-auto flex w-full flex-col items-center gap-6 text-center">
                  <KeepsakeGlyph kind="other" size={56} className="opacity-90" />
                  <p aria-hidden="true" className="font-display text-[1.75rem] font-semibold leading-tight [overflow-wrap:anywhere]">{p.title}</p>
                  {authors.length > 0 ? (
                    <ul className="flex w-full flex-col gap-2 rounded-[1rem] bg-surface p-3 text-left text-ink">
                      {authors.map((who) => (
                        <li key={who.id} className="flex items-center gap-3">
                          <AuthorStripe mark={authorMark(authors, who)} color={tintOf(who)} className="h-10" />
                          <PartnerOtter who={who} size={40} silent />
                          <span aria-hidden="true" className={`min-w-0 text-[1rem] font-bold leading-snug [overflow-wrap:anywhere] psk-mark-${authorMark(authors, who)}`}
                            style={tintStyle(who, 'textDecorationColor')}>{who.name}</span>
                        </li>
                      ))}
                    </ul>
                  ) : null}
                </div>
              </div>
            ) : null}

            {page ? (
              <div aria-hidden="true" className="flex min-h-0 flex-1 flex-col">
                {page.by ? <AuthorStripe mark={authorMark(authors, page.by)} color={tintOf(page.by)} className="absolute bottom-5 left-[1.125rem] top-5" /> : null}
                <div className="flex min-h-0 flex-1 flex-col overflow-y-auto py-6 pl-9 pr-6">
                  <p data-book-text="" className="m-auto max-w-[34ch] whitespace-pre-line text-[1.25rem] font-medium leading-[1.5] [overflow-wrap:anywhere]">
                    {segmentHighlights(page.text, page.highlights).map((s, i) => (s.by ? (
                      <mark key={i} data-by={s.by.id} className={`rounded-[0.25rem] bg-primary-soft text-ink psk-mark-${authorMark(authors, s.by)}`}
                        style={tintStyle(s.by, 'textDecorationColor')}>{s.text}</mark>
                    ) : <span key={i}>{s.text}</span>))}
                  </p>
                </div>
                {page.by ? (
                  <p className="flex flex-none items-center justify-end gap-2 pb-4 pl-9 pr-5 text-[0.875rem] font-bold text-ink-2">
                    <PartnerOtter who={page.by} size={24} silent />
                    <span className="min-w-0 [overflow-wrap:anywhere]">{page.by.name}</span>
                  </p>
                ) : null}
              </div>
            ) : null}

            {at === end ? (
              <div className="flex min-h-0 flex-1 flex-col overflow-y-auto py-8 pl-9 pr-6">
                <div className="m-auto flex w-full max-w-[18rem] flex-col items-center gap-3 text-center">
                  <KeepsakeGlyph kind="night" size={64} className="text-primary" />
                  <p aria-hidden="true" className="mb-3 font-display text-[1.75rem] font-semibold leading-tight">{labels.book.end}</p>
                  {p.onSave ? (
                    <Button block size="lg" variant={p.saved ? 'secondary' : 'primary'} aria-disabled={p.saved || undefined}
                      icon={p.saved ? <Check strokeWidth={3} aria-hidden="true" /> : undefined}
                      onClick={() => { if (!p.saved) p.onSave?.(); }}>
                      {p.saved ? labels.book.saved : labels.book.save}
                    </Button>
                  ) : null}
                  <Button block variant="ghost" onClick={p.onClose}>{labels.book.close}</Button>
                </div>
              </div>
            ) : null}
          </div>
        </div>

        {/* aria-disabled, not disabled: a focused arrow at either end must keep the keyboard inside the book. */}
        <div className="flex flex-none items-center justify-between px-4 pb-4">
          <IconButton label={labels.book.prev} icon={ChevronLeft} variant="soft" aria-disabled={at === COVER || undefined}
            className={cx(at === COVER && 'opacity-40')} onClick={() => go('prev')} />
          <span aria-hidden="true" data-book-counter="" className="nums text-[0.9375rem] font-bold text-ink-2">{page ? `${at + 1} / ${total}` : ''}</span>
          <IconButton ref={nextButton} label={labels.book.next} icon={ChevronRight} variant="soft" aria-disabled={at === end || undefined}
            className={cx(at === end && 'opacity-40')} onClick={() => go('next')} />
        </div>
      </div>
    </Overlay>
  );
}
