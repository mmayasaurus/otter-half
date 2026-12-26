// The two-line card that shows what a message answers (spec 4.4).
import type { ReactElement } from 'react';
import { X } from 'lucide-react';
import { blobs } from '@/core/sdk';
import type { Member } from '@/core/sdk';
import { cx } from '@/core/ui';
import { isUnsent } from '../model';
import type { Msg, ReplyRef } from '../model';
import { t } from '../content/copy';
import { snippetOf } from '../logic/preview';
import { labels } from '../data/env';

/** Live words while the original is loaded, the stored snippet otherwise, never anything that was unsent. */
export function quoteText(r: ReplyRef, live: Msg | undefined): { text: string; thumb: string | null; gone: boolean } {
  if (live ? isUnsent(live.d) : r.snippet === null || r.snippet === undefined) return { text: t('quote.unsent'), thumb: null, gone: true };
  return { text: live ? snippetOf(live.d, labels) : r.snippet ?? '', thumb: (live ? live.d.photos?.[0]?.thumb : r.thumb) ?? null, gone: false };
}

function Body({ r, live, author }: { r: ReplyRef; live: Msg | undefined; author: Member | null }): ReactElement {
  const q = quoteText(r, live);
  return (
    <>
      <span aria-hidden="true" className="w-[3px] shrink-0 self-stretch rounded-pill" style={{ background: author?.color ?? 'var(--oh-line-strong)' }} />
      <span className="min-w-0 flex-1 text-left leading-snug">
        <span className="block truncate text-xs font-extrabold text-ink">{author?.name ?? 'Your partner'}</span>
        <span className={cx('line-clamp-2 text-[0.8125rem] text-ink-2 [overflow-wrap:anywhere]', q.gone && 'italic')}>{q.text}</span>
      </span>
      {q.thumb ? <img src={blobs.url(q.thumb)} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : null}
    </>
  );
}

export function Quote({ r, live, author, onJump }: { r: ReplyRef; live: Msg | undefined; author: Member | null; onJump(): void }): ReactElement {
  return (
    <button
      type="button" onClick={onJump} aria-label={`In reply to ${author?.name ?? 'your partner'}: ${quoteText(r, live).text}. Go to it`}
      className="mb-1.5 flex min-h-11 w-full min-w-[128px] items-center gap-2 rounded-xl bg-bg/70 px-2 py-1.5 active:bg-surface-2"
    >
      <Body r={r} live={live} author={author} />
    </button>
  );
}

/** Above the message box while answering. */
export function ReplyBar({ r, live, author, onCancel }: { r: ReplyRef; live: Msg | undefined; author: Member | null; onCancel(): void }): ReactElement {
  return (
    <div className="flex items-center gap-2 rounded-control bg-surface-2 py-1 pl-2.5" role="group" aria-label={t('composer.replyingTo', { name: author?.name ?? 'your partner' })}>
      <Body r={r} live={live} author={author} />
      <button type="button" aria-label={t('composer.cancelReply')} onClick={onCancel} className="grid size-11 shrink-0 place-items-center text-ink-2">
        <X className="size-5" aria-hidden="true" />
      </button>
    </div>
  );
}
