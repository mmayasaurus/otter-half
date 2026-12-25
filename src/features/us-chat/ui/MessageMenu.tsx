// What can be done with one message (spec 3.3, 4.6): reactions on top, actions below.
import { useState, type ReactElement } from 'react';
import { Bookmark, BookmarkX, Copy, CornerUpLeft, Pencil, Plus, Star, StarOff, Undo2 } from 'lucide-react';
import { now } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { EmojiPicker, ListRow, Sheet, cx } from '@/core/ui';
import type { Msg } from '../model';
import { REACTION_DEFAULTS } from '../content/copy';
import { labels } from '../data/env';
import { SETTING } from '../data/live';
import { menuActions } from '../logic/edit';
import type { MenuAction } from '../logic/edit';
import { snippetOf } from '../logic/preview';
import { palette, pushRecent } from '../logic/reactions';

const RECENT_MAX = 3;

export function MessageMenu({ msg, me, starred, later, onClose, onAction, onReact }: {
  msg: Msg | null;
  me: string;
  starred: boolean;
  later: boolean;
  onClose(): void;
  onAction(action: Exclude<MenuAction, 'react'>, msg: Msg): void;
  onReact(msg: Msg, emoji: string): void;
}): ReactElement {
  // The last message stays drawn while the sheet slides away.
  const [shown, setShown] = useState(msg);
  const [more, setMore] = useState(false);
  if (msg && msg !== shown) {
    setShown(msg);
    if (msg.id !== shown?.id) setMore(false);
  }
  const [recent, setRecent] = useMySetting<string[]>(SETTING.reactions, []);
  const actions = shown ? menuActions(shown, me, now()) : [];
  const mine = shown?.d.rx?.[me];
  const pick = (emoji: string): void => {
    if (!shown) return;
    if (mine !== emoji) setRecent(pushRecent(recent, emoji, RECENT_MAX));
    onReact(shown, emoji);
    onClose();
  };
  const row = palette(REACTION_DEFAULTS, recent);
  const shownRow = mine && !row.includes(mine) ? [mine, ...row.slice(0, 5)] : row;
  const icon = 'size-[22px] text-ink-2';
  const items: Array<{ id: Exclude<MenuAction, 'react'>; label: string; glyph: ReactElement }> = [
    { id: 'reply', label: 'Reply', glyph: <CornerUpLeft className={icon} /> },
    { id: 'copy', label: 'Copy', glyph: <Copy className={icon} /> },
    { id: 'star', label: starred ? 'Unstar' : 'Star', glyph: starred ? <StarOff className={icon} /> : <Star className={icon} /> },
    { id: 'later', label: later ? 'Remove from later' : 'Save for later', glyph: later ? <BookmarkX className={icon} /> : <Bookmark className={icon} /> },
    { id: 'edit', label: 'Edit', glyph: <Pencil className={icon} /> },
    { id: 'unsend', label: 'Unsend', glyph: <Undo2 className="size-[22px] text-bad" /> },
  ];
  return (
    <Sheet open={msg !== null} onClose={onClose} label="Message actions" padded={false}>
      {shown ? (
        <div className="px-3 pb-3">
          <p className="truncate px-2 pb-2 text-sm text-ink-2">{snippetOf(shown.d, labels)}</p>
          {actions.includes('react') ? (
            <div className="mb-1 flex items-center justify-between gap-0.5" role="group" aria-label="React">
              {shownRow.map((emoji) => (
                <button
                  key={emoji} type="button" aria-label={mine === emoji ? `Take back ${emoji}` : `React ${emoji}`} aria-pressed={mine === emoji} onClick={() => pick(emoji)}
                  className={cx('grid size-11 place-items-center rounded-pill text-[1.625rem] leading-none transition-transform duration-150 active:scale-125', mine === emoji && 'bg-primary-soft ring-2 ring-primary')}
                >
                  {emoji}
                </button>
              ))}
              <button type="button" aria-label="More reactions" aria-expanded={more} onClick={() => setMore(!more)} className="grid size-11 place-items-center rounded-pill bg-surface-2 text-ink">
                <Plus className={cx('size-5 transition-transform', more && 'rotate-45')} strokeWidth={2.6} aria-hidden="true" />
              </button>
            </div>
          ) : null}
          {more ? <EmojiPicker label="Pick a reaction" value={mine ?? ''} onChange={pick} /> : (
            <div className="flex flex-col">
              {items.filter((i) => actions.includes(i.id)).map((i) => (
                <ListRow
                  key={i.id} leading={i.glyph} title={i.label} chevron={false} className={i.id === 'unsend' ? 'text-bad' : undefined}
                  onClick={() => {
                    onClose();
                    onAction(i.id, shown);
                  }}
                />
              ))}
            </div>
          )}
        </div>
      ) : null}
    </Sheet>
  );
}
