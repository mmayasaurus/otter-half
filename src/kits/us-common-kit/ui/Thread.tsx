// Comments on anything (spec 3.6, 4.6): the button with its count and dot, and the sheet.
import { useEffect, useLayoutEffect, useRef, useState, type ReactElement, type RefObject } from 'react';
import { Ellipsis, MessageCircle, SendHorizontal, Smile, X } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { now, onSyncError, setPresence, usePresence, type Json, type Member } from '@/core/sdk';
import { notify, useInbox } from '@/core/services';
import { Avatar, EmptyState, IconButton, Menu, Sheet, TextArea, TimeAgo, cx, toast } from '@/core/ui';
import { usePeople } from '../ctx';
import { refKey } from '../ids';
import { COPY } from '../content/copy';
import { COLL, THREAD_PRESENCE, background } from '../platform';
import { Sticker } from '../art/stickers';
import { SyncWave } from '../art/SyncWave';
import { COMMENT_COUNTER_AT, COMMENT_MAX, canEditComment, hasNew, type CommentDoc } from '../threadRules';
import {
  editComment, postComment, removeComment, restoreComment, setPartnerThread, threadNoticeKey, useThread, useThreadSeen,
} from '../threads';
import { Overlay } from './Overlay';
import { StickerGrid } from './StickerGrid';
import './kit.css';
import { useLongPress } from './a11y';
import { RefChip, openRef, takeOpenThread } from './refs';
import type { Comment, UsRef } from '../types';

export function ThreadButton({ target, compact = false, onOpen }: { target: UsRef; compact?: boolean; onOpen?(): void }): ReactElement {
  const { me, partner } = usePeople();
  const key = refKey(target);
  const comments = useThread(target);
  const [seen] = useThreadSeen();
  const [open, setOpen] = useState(false);
  const count = comments.length;
  const fresh = !open && hasNew(comments, me.id, seen[key] ?? 0);

  const show = (): void => {
    if (onOpen) onOpen();
    else setOpen(true);
  };
  const latest = useRef(show);
  latest.current = show;
  // openRef(ref, { thread: true }) lands here.
  useEffect(() => {
    if (takeOpenThread(key)) latest.current();
  }, [key]);

  return (
    <>
      <button
        type="button"
        className="group relative inline-flex min-h-11 min-w-11 items-center justify-center"
        aria-label={`Comments on ${target.title}, ${count}${fresh ? `, new from ${partner?.name ?? 'your partner'}` : ''}`}
        aria-haspopup="dialog"
        onClick={show}
      >
        <span className={cx(
          'relative inline-flex items-center justify-center gap-1.5 rounded-pill font-bold text-ink-2 transition-transform duration-150 group-active:scale-90 motion-reduce:transition-none',
          compact ? 'text-[0.8125rem]' : 'min-h-9 min-w-11 border border-line-strong/60 bg-surface px-2.5 text-sm',
        )}>
          <MessageCircle className={compact ? 'size-[1.125rem]' : 'size-5'} strokeWidth={2.2} aria-hidden="true" />
          {count > 0 ? <span className="nums">{count}</span> : null}
          {fresh ? (
            <span
              role="img"
              aria-label={`new from ${partner?.name ?? 'your partner'}`}
              className={cx('absolute size-2.5 rounded-pill bg-accent ring-2 ring-surface', compact ? '-right-1.5 -top-1.5' : '-right-0.5 -top-0.5')}
            />
          ) : null}
        </span>
      </button>
      {onOpen ? null : <Overlay><ThreadSheet target={target} open={open} onClose={() => setOpen(false)} /></Overlay>}
    </>
  );
}

/** Words not sent yet, kept while the app is open so closing the sheet by accident loses nothing. */
interface Draft { text: string; sticker: string | null; editing: string | null }
const EMPTY: Draft = { text: '', sticker: null, editing: null };
const drafts = new Map<string, Draft>();

const NEAR_END_PX = 80;
const UNDO_MS = 6000;

export function ThreadSheet({ target, open, onClose }: { target: UsRef; open: boolean; onClose(): void }): ReactElement {
  const key = refKey(target);
  const body = useRef<HTMLDivElement>(null);
  const [draft, setDraftState] = useState<Draft>(() => drafts.get(key) ?? EMPTY);
  const [stickers, setStickers] = useState(false);
  useEffect(() => {
    if (!open) setStickers(false);
  }, [open]);
  const setDraft = (next: Draft): void => {
    drafts.set(key, next);
    setDraftState(next);
  };
  useEffect(() => setDraftState(drafts.get(key) ?? EMPTY), [key]);

  // A refused comment rolls back; the platform says so in a toast. Its words go back in the box if that is empty.
  useEffect(() => {
    if (!open) return;
    return onSyncError((error) => {
      for (const op of error.ops) {
        if (op.op !== 'set' || op.coll !== COLL.comments) continue;
        const lost = op.data as unknown as CommentDoc;
        const current = drafts.get(key) ?? EMPTY;
        if (lost.key !== key || current.text || current.sticker) continue;
        const back = { text: lost.text ?? '', sticker: lost.sticker ?? null, editing: null };
        drafts.set(key, back);
        setDraftState(back);
      }
    });
  }, [open, key]);

  return (
    <Sheet
      open={open}
      onClose={onClose}
      title="Comments"
      description={(
        <RefChip
          target={target}
          size="sm"
          onPress={() => {
            openRef(target);
            onClose();
          }}
        />
      )}
      bodyRef={body}
      footer={<Composer target={target} draft={draft} setDraft={setDraft} stickers={stickers} setStickers={setStickers} />}
    >
      <Conversation target={target} threadKey={key} scroller={body} short={stickers} onEdit={(c) => setDraft({ text: c.text ?? '', sticker: null, editing: c.id })} />
    </Sheet>
  );
}

function Conversation({ target, threadKey, scroller, short, onEdit }: {
  target: UsRef;
  threadKey: string;
  scroller: RefObject<HTMLDivElement | null>;
  /** give up height for the sticker grid, so the sheet stays the size it was */
  short: boolean;
  onEdit(c: Comment): void;
}): ReactElement {
  const { me, partner } = usePeople();
  const comments = useThread(target);
  const [, markRead] = useThreadSeen();
  const presence = usePresence();
  const count = comments.length;
  const last = comments.at(-1);

  // Tell the partner's phone this thread is open here, so it does not announce what I am already reading.
  useEffect(() => {
    setPresence({ [THREAD_PRESENCE]: threadKey } as { [key: string]: Json });
    return () => setPresence({ [THREAD_PRESENCE]: null });
  }, [threadKey]);

  const partnerThread = presence.online ? ((presence.state as { usThread?: unknown } | null | undefined)?.usThread ?? null) : null;
  useEffect(() => {
    setPartnerThread(typeof partnerThread === 'string' ? partnerThread : null);
    return () => setPartnerThread(null);
  }, [partnerThread]);

  const lastId = last?.id;
  useEffect(() => markRead(threadKey), [threadKey, lastId, markRead]);

  // Only the line in my own inbox: notify.clear() would also take the partner's, who may not have read mine.
  const { items } = useInbox();
  const noticeKey = threadNoticeKey(threadKey);
  const noticeId = items.find((item) => item.key === noticeKey)?.id;
  useEffect(() => {
    if (noticeId) background('clearing a comment notice', notify.dismiss(noticeId));
  }, [noticeId]);

  // To the newest on open; afterwards only when already near the end, or when the new one is mine.
  const opened = useRef(false);
  const nearEnd = useRef(true);
  const lastMine = last?.by === me.id;
  useLayoutEffect(() => {
    const el = scroller.current;
    if (!el) return;
    if (!opened.current || nearEnd.current || lastMine) el.scrollTop = el.scrollHeight;
    opened.current = true;
  }, [lastId, lastMine, scroller]);
  useEffect(() => {
    const el = scroller.current;
    if (!el) return;
    const track = (): void => {
      nearEnd.current = el.scrollHeight - el.scrollTop - el.clientHeight < NEAR_END_PX;
    };
    el.addEventListener('scroll', track, { passive: true });
    // The keyboard and the sticker grid take room from the bottom, which is where the newest comment is.
    const resized = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(() => {
      if (nearEnd.current) el.scrollTop = el.scrollHeight;
    });
    resized?.observe(el);
    return () => {
      el.removeEventListener('scroll', track);
      resized?.disconnect();
    };
  }, [scroller]);

  const firstIds = useRef<Set<string> | null>(null);
  firstIds.current ??= new Set(comments.map((c) => c.id));

  return (
    <div className={cx('flex flex-col justify-end', short ? 'min-h-[14dvh]' : 'min-h-[46dvh]')}>
      {count === 0 ? (
        <div className="my-auto"><EmptyState icon="💬" title={COPY.threadEmptyTitle} body={COPY.threadEmptyBody} compact /></div>
      ) : (
        <ol className="flex flex-col gap-3" aria-label="Comments">
          {comments.map((c) => (
            <Bubble key={c.id} c={c} me={me} author={c.by === me.id ? me : partner} isNew={!firstIds.current?.has(c.id)} onEdit={onEdit} />
          ))}
        </ol>
      )}
    </div>
  );
}

function Bubble({ c, me, author, isNew, onEdit }: { c: Comment; me: Member; author: Member | null; isNew: boolean; onEdit(c: Comment): void }): ReactElement {
  const mine = c.by === me.id;
  const row = useRef<HTMLLIElement>(null);
  const hold = useLongPress(() => {
    haptics.tap();
    row.current?.querySelector<HTMLButtonElement>('[aria-haspopup="menu"]')?.click();
  });
  const copy = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(c.text ?? '');
      toast('Copied', { tone: 'good' });
    } catch {
      toast('Your phone would not let me copy that', { tone: 'warn' });
    }
  };
  const remove = async (): Promise<void> => {
    await removeComment(c.id, { undoMs: UNDO_MS + 500 });
    toast('Comment removed', { duration: UNDO_MS, action: { label: 'Undo', onClick: () => background('restoring a comment', restoreComment(c.id)) } });
  };
  const items = mine
    ? [
        canEditComment(c, me.id, now()) && { label: 'Edit', icon: '✏️', onSelect: () => onEdit(c) },
        { label: 'Remove', icon: '🗑️', danger: true, onSelect: () => background('removing a comment', remove()) },
      ]
    : c.text != null ? [{ label: 'Copy', icon: '📋', onSelect: () => void copy() }] : [];
  const color = author?.color ?? 'var(--oh-line-strong)';

  return (
    <li ref={row} className={cx('flex items-end gap-2', mine && 'flex-row-reverse', isNew && 'uck-rise')} data-comment={mine ? 'mine' : 'theirs'}>
      <span className="mb-5 shrink-0"><Avatar member={author} size={24} /></span>
      <div className={cx('flex min-w-0 max-w-[80%] flex-col', mine && 'items-end')}>
        <div className={cx('flex max-w-full items-center', mine && 'flex-row-reverse')}>
          {c.sticker ? (
            <span {...hold} className={cx('select-none', isNew && mine && 'uck-wobble')}><Sticker id={c.sticker} size={96} /></span>
          ) : (
            <p
              {...hold}
              className={cx('min-w-0 whitespace-pre-wrap rounded-card px-3.5 py-2 text-[0.9375rem] leading-snug text-ink [overflow-wrap:anywhere]', mine ? 'rounded-br-md' : 'rounded-bl-md')}
              style={{ background: `color-mix(in oklab, ${color} 17%, var(--oh-surface))`, boxShadow: `inset 0 0 0 1px color-mix(in oklab, ${color} 34%, transparent)` }}
            >
              {c.text}
            </p>
          )}
          {items.length ? (
            <Menu
              label={mine ? 'Your comment' : `Comment from ${author?.name ?? 'your partner'}`}
              items={items}
              trigger={(p) => (
                <button {...p} type="button" aria-label="More" className="grid size-11 shrink-0 place-items-center rounded-pill text-ink-3">
                  <Ellipsis className="size-4" strokeWidth={2.6} aria-hidden="true" />
                </button>
              )}
            />
          ) : null}
        </div>
        <p className="flex items-center gap-1.5 px-1 pt-1 text-xs text-ink-3">
          <TimeAgo ts={c.at} />
          {c.editedAt != null ? <span>· edited</span> : null}
          {mine ? <SyncWave pending={c.pending} size={14} /> : null}
        </p>
      </div>
    </li>
  );
}

function Composer({ target, draft, setDraft, stickers, setStickers }: {
  target: UsRef;
  draft: Draft;
  setDraft(d: Draft): void;
  stickers: boolean;
  setStickers(on: boolean): void;
}): ReactElement {
  const field = useRef<HTMLTextAreaElement>(null);
  const { text, sticker, editing } = draft;
  const sendable = (d: Draft): boolean => d.sticker != null || d.text.trim() !== '';
  const ready = sendable(draft);

  useEffect(() => {
    if (editing) field.current?.focus();
  }, [editing]);

  const send = (): void => {
    // Not from the last drawing: two taps in one frame must not post the same words twice.
    const { text, sticker, editing } = drafts.get(refKey(target)) ?? draft;
    if (!sendable({ text, sticker, editing })) return;
    setStickers(false);
    if (editing) {
      background('editing a comment', saveEdit(editing, text));
      return;
    }
    setDraft(EMPTY);
    sfx.play(sticker ? 'pop' : 'tap');
    haptics.tap();
    background('posting a comment', postComment(target, sticker ? { sticker } : { text }));
  };

  /** Too late, or the comment is gone: the words stay in the box, as a new comment nobody has sent yet. */
  const saveEdit = async (id: string, text: string): Promise<void> => {
    const saved = await editComment(id, text);
    setDraft(saved ? EMPTY : { text, sticker: null, editing: null });
    if (!saved) toast(COPY.editTooLate, { key: 'us-common-kit.edit' });
  };

  return (
    <div className="uck-composer flex flex-col gap-2">
      {editing ? (
        <div className="flex flex-wrap items-center justify-between text-sm font-bold text-ink-2">
          <span>Editing your comment</span>
          <button type="button" className="min-h-11 px-3 text-primary" onClick={() => setDraft(EMPTY)}>Cancel</button>
        </div>
      ) : null}
      <div className="uck-composer__row">
        {editing ? null : (
          <IconButton
            label={stickers ? 'Hide stickers' : 'Stickers'}
            icon={Smile}
            variant={stickers ? 'tone' : 'plain'}
            aria-expanded={stickers}
            onClick={() => {
              field.current?.blur();
              setStickers(!stickers);
            }}
          />
        )}
        <div className="uck-composer__field">
          {sticker ? (
            <div className="flex min-h-11 items-center gap-2 rounded-control bg-surface-2 px-2 py-1">
              <Sticker id={sticker} size={56} />
              <span className="flex-1 text-sm text-ink-2">Ready to send</span>
              <IconButton label="Take the sticker out" icon={X} size="sm" onClick={() => setDraft({ ...draft, sticker: null })} />
            </div>
          ) : (
            <TextArea
              ref={field}
              label={`Comment on ${target.title}`}
              hideLabel
              value={text}
              onChange={(next) => setDraft({ ...draft, text: next })}
              placeholder={COPY.threadPlaceholder}
              minRows={1}
              maxRows={4}
              maxLength={COMMENT_MAX}
              showCount={text.length >= COMMENT_COUNTER_AT}
              onFocus={() => setStickers(false)}
              onSubmit={send}
            />
          )}
        </div>
        <IconButton className="uck-composer__send" label={editing ? 'Save' : 'Send'} icon={SendHorizontal} variant="solid" disabled={!ready} onClick={send} />
      </div>
      {stickers ? (
        <div className="max-h-[38dvh] overflow-y-auto overscroll-contain">
          <StickerGrid
            onPick={(id) => {
              haptics.tap();
              setDraft({ ...draft, sticker: id });
            }}
          />
        </div>
      ) : null}
    </div>
  );
}
