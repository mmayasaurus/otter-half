// One bottle in "Washed up lately", and one card in "Waiting for you" (spec 3.4, 4.4).
import { Check } from 'lucide-react';
import { useEffect, useRef } from 'react';
import { Button, cx, Menu } from '@/core/ui';
import { LABEL } from '@/core/copy';
import { useReducedMotion } from '@/core/fx';
import { viewFor } from '../logic/notice';
import { useNotifyPrefs } from '../store/hooks';
import { useKit } from '../store/KitContext';
import { t } from '../strings';
import type { Notice } from '../types';
import { NoticePicture, Pulse, Times, softDate, SwipeAway } from './parts';

/** The words for a notice on an inbox surface; the sealed ones name nobody but the sender. */
export function useNoticeWords(notice: Notice, surface: 'row' | 'tray'): { title: string; body?: string; sealed: boolean } {
  const { platform } = useKit();
  const [prefs] = useNotifyPrefs();
  const view = viewFor(notice, surface, prefs);
  if (view.title !== null) return { title: view.title, body: view.body, sealed: view.sealed };
  const partner = platform.partner()?.name;
  const title = surface === 'tray' || notice.cls === 'app' || notice.from === notice.to || !partner
    ? t('sealed.you') : t('sealed.partner', { partner });
  return { title, sealed: true };
}

/** Bring the row a link points at into view, once. */
function useScrollTo(active: boolean) {
  const ref = useRef<HTMLLIElement>(null);
  const still = useReducedMotion();
  useEffect(() => {
    if (active) ref.current?.scrollIntoView({ block: 'center', behavior: still ? 'auto' : 'smooth' });
  }, [active, still]);
  return ref;
}

export interface NoticeRowProps {
  notice: Notice;
  onOpen(): void;
  /** Tuck away, or set adrift for a waiting card. */
  onAway(): void;
  /** A link pointed here. */
  highlight?: boolean;
  /** Say the day too: for groups whose heading spans several. */
  dated?: boolean;
}

export function NoticeRow({ notice, onOpen, onAway, highlight = false, dated = false }: NoticeRowProps) {
  const { platform } = useKit();
  const { title, body, sealed } = useNoticeWords(notice, 'row');
  const ref = useScrollTo(highlight);
  const done = notice.resolvedAt !== undefined;
  const unread = notice.readAt === undefined && !done;
  const tall = Boolean(body) || done || dated;
  return (
    <li ref={ref} className="relative border-b border-line last:border-b-0" data-notice={notice.id}>
      <SwipeAway onAway={onAway} label={t('inbox.row.tuck')}>
        <div className={cx('flex', tall ? 'items-start' : 'items-center')}>
          <button type="button" onClick={onOpen} className={cx('flex min-h-16 min-w-0 flex-1 gap-3 py-3 pl-3 text-left', tall ? 'items-start' : 'items-center')}>
            <NoticePicture notice={notice} sealed={sealed} />
            <span className="min-w-0 flex-1">
              <span className={cx('line-clamp-2 leading-snug text-pretty break-words text-ink', unread ? 'font-extrabold' : 'font-semibold')}>
                {unread && <span className="mr-2 inline-block size-2 rounded-full bg-accent align-middle"><span className="sr-only">{t('inbox.unread')}</span></span>}
                {title}
                {!sealed && notice.count > 1 && notice.titleMany === undefined && <Times n={notice.count} />}
              </span>
              {body && <span className="mt-0.5 line-clamp-2 text-sm leading-snug break-words text-ink-2">{body}</span>}
              {(done || dated) && (
                <span className="mt-1 flex items-center gap-1.5 text-sm text-ink-3">
                  {done && <Check aria-hidden="true" size={15} strokeWidth={3} className="text-good" />}
                  <span>{[done && t('inbox.done'), dated && softDate(platform, notice.at)].filter(Boolean).join(' · ')}</span>
                </span>
              )}
            </span>
          </button>
          <div className={cx('pr-1', tall && 'pt-1.5')}>
            <Menu label={t('inbox.row.menu')} items={[{ label: t('inbox.row.tuck'), onSelect: onAway }]} />
          </div>
        </div>
      </SwipeAway>
      {highlight && <Pulse />}
    </li>
  );
}

/** Something that wants an answer. No age, no date, no counter. */
export function WaitingCard({ notice, onOpen, onAway, highlight = false }: NoticeRowProps) {
  const { title, body, sealed } = useNoticeWords(notice, 'row');
  const ref = useScrollTo(highlight);
  return (
    <li ref={ref} className="relative overflow-hidden rounded-card bg-surface shadow-card" data-notice={notice.id}>
      <SwipeAway onAway={onAway} label={t('inbox.row.adrift')}>
        <div className="flex items-start gap-3 p-3.5">
          <NoticePicture notice={notice} sealed={sealed} size={44} />
          <div className="min-w-0 flex-1">
            {/* A convenience for thumbs that aim at the words; the button is the real control. */}
            <div onClick={onOpen}>
              <h3 className="line-clamp-2 pt-0.5 leading-snug font-extrabold break-words text-ink">{title}</h3>
              {body && <p className="mt-0.5 line-clamp-2 text-sm leading-snug break-words text-ink-2">{body}</p>}
            </div>
            <Button size="sm" className="mt-2.5" onClick={onOpen} aria-label={`${LABEL.open}: ${title}`}>{LABEL.open}</Button>
          </div>
          <div className="-mt-1.5 -mr-1.5">
            <Menu label={t('inbox.row.menu')} items={[{ label: t('inbox.row.adrift'), onSelect: onAway }]} />
          </div>
        </div>
      </SwipeAway>
      {highlight && <Pulse />}
    </li>
  );
}
