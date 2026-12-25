// One pin up close: read it, react, talk about it, keep it, change it (spec 3.5).
import { useEffect, useMemo, useState, type ReactElement } from 'react';
import { Move, Pencil, Undo2 } from 'lucide-react';
import { useNav } from '@/core/nav';
import { Button, IconButton, Menu, Sheet, TextField, cx, formatDay } from '@/core/ui';
import { ReactionRow, Sticker, SyncWave, ThreadButton, canHandoff, handoff, useIsKept } from '@/kits/us-common-kit';
import { BoardPhoto } from './cards';
import { useBoard, useSettleInbox } from './context';
import { COPY, noteColor } from './content/copy';
import { DoodleCard } from './DoodleCard';
import { send, useInk } from './inkStore';
import { itemRef, itemTitle, nameOf } from './items';
import { CAPTION_MAX, isOnBoard } from './layout';
import { hasInkBy } from './strokes';
import type { Item, ItemOf } from './types';

export interface ViewerProps {
  item: Item | null;
  onClose(): void;
  /** Close, and once the sheet is gone go on with this. */
  onLeave(then: () => void): void;
  /** Close and hand the pin to the board, selected. */
  onArrange(id: string): void;
}

export function ItemViewer({ item, onClose, onLeave, onArrange }: ViewerProps): ReactElement {
  // The last pin stays drawn while the sheet slides away.
  const [shown, setShown] = useState(item);
  if (item && item !== shown) setShown(item);
  const open = item !== null;
  const { see } = useBoard();
  const id = item?.id;
  const freshAt = item?.freshAt;
  useEffect(() => {
    if (id) see(id);
  }, [id, freshAt, see]);
  useSettleInbox(false, id ?? null);
  return (
    <Sheet open={open} onClose={onClose} size="full" title={shown ? (shown.kind === 'note' ? 'Note' : shown.kind === 'doodle' ? 'Doodle' : shown.kind === 'photo' ? 'Photo' : 'Sticker') : ''}>
      {shown && <ViewerBody key={shown.id} item={shown} onClose={onClose} onLeave={onLeave} onArrange={onArrange} />}
    </Sheet>
  );
}

function ViewerBody({ item, onClose, onLeave, onArrange }: ViewerProps & { item: Item }): ReactElement {
  const nav = useNav();
  const { me, partner, online, partnerAt, store } = useBoard();
  const ref = useMemo(() => itemRef(item), [item]);
  const kept = useIsKept(ref);
  const [keeping, setKeeping] = useState(false);
  const here = isOnBoard(item);
  const by = nameOf(item.by, me, partner);
  const joined = item.kind === 'doodle' && partnerAt === `doodle:${item.id}`;

  const toggleKeep = (): void => {
    setKeeping(true);
    send(store.toggleKeep(item, kept, online).finally(() => setKeeping(false)));
  };

  return (
    <div className="flex flex-col gap-4 pb-2">
      <Face item={item} />
      <div className="flex flex-col items-center gap-1 text-center">
        {(item.kind === 'doodle' || item.kind === 'photo') && <Caption key={item.caption ?? ''} item={item} onSave={(text) => store.setCaption(item.id, text)} />}
        <p className="flex items-center gap-1.5 text-sm text-ink-2">
          {item.kind === 'doodle' ? <DoodleLine item={item} by={by} /> : `Pinned by ${by} · ${formatDay(item.pinnedAt)}`}
          <SyncWave pending={item.pending} />
        </p>
        {!here && <p className="text-sm font-semibold text-ink-2">{item.deletedAt ? 'Unpinned' : 'In the archive'}</p>}
      </div>

      <div className="flex flex-col gap-2.5">
        {!here ? (
          <Button block icon={<Undo2 />} onClick={() => store.pinBack(item) && onLeave(() => undefined)}>Pin back on the board</Button>
        ) : item.kind === 'doodle' ? (
          <Button block icon={<Pencil />} onClick={() => onLeave(() => nav.go(`/doodle/${item.id}/draw`))}>
            {joined && partner ? `Join ${partner.name}` : 'Draw on it'}
          </Button>
        ) : item.kind === 'note' && item.by === me.id ? (
          <Button block icon={<Pencil />} onClick={() => onLeave(() => nav.go(`/note/${item.id}/edit`))}>Edit</Button>
        ) : null}
        <div className="flex gap-2.5">
          {here && <Button className="flex-1" variant="secondary" icon={<Move />} onClick={() => onArrange(item.id)}>Arrange</Button>}
          <Button className="flex-1" variant="secondary" loading={keeping} aria-pressed={kept} icon={kept ? '🪵' : '🫙'} onClick={toggleKeep}>
            {kept ? 'In Driftwood' : 'Keep in Driftwood'}
          </Button>
          {(here || canHandoff('us-chat', 'compose')) && (
            <Menu
              label="More"
              items={[
                canHandoff('us-chat', 'compose') && { label: 'Share in Chat', icon: '💬', onSelect: () => onLeave(() => handoff({ to: 'us-chat', action: 'compose', draft: { share: ref } })) },
                here && {
                  label: 'Unpin', icon: '📌',
                  onSelect: () => {
                    onClose();
                    store.unpin(item);
                  },
                },
              ]}
            />
          )}
        </div>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-line pt-3">
        <ReactionRow target={ref} />
        <ThreadButton target={ref} />
      </div>
    </div>
  );
}

function Face({ item }: { item: Item }): ReactElement {
  if (item.kind === 'note') {
    const c = noteColor(item.color);
    return (
      <div className={cx('usb-card usb-note mx-auto grid aspect-square w-full max-w-80 place-items-center overflow-y-auto p-6', c.bg, c.edge)}>
        <p className={cx('w-full select-text whitespace-pre-wrap text-center font-display text-ink [overflow-wrap:anywhere]', item.text.length <= 20 ? 'text-4xl' : item.text.length <= 50 ? 'text-3xl' : item.text.length <= 90 ? 'text-2xl' : 'text-xl')}>
          {item.text}
        </p>
      </div>
    );
  }
  if (item.kind === 'photo') return <BoardPhoto item={item} className="mx-auto h-auto max-h-[56vh] w-auto max-w-full rounded-control object-contain" />;
  if (item.kind === 'sticker') return <div className="mx-auto py-4"><Sticker id={item.sticker} size={160} /></div>;
  return (
    <div className="usb-paper mx-auto w-full max-w-[min(100%,44vh)] overflow-hidden rounded-control shadow-card" role="img" aria-label={itemTitle(item)}>
      <DoodleCard id={item.id} width={340} near />
    </div>
  );
}

function DoodleLine({ item, by }: { item: ItemOf<'doodle'>; by: string }): ReactElement {
  const { me, partner } = useBoard();
  const { rows } = useInk(item.id);
  const both = !!partner && hasInkBy(rows, me.id) && hasInkBy(rows, partner.id);
  const who = item.gift ? COPY.giftFrom(by) : both ? 'Drawn by you two' : `Pinned by ${by}`;
  return <>{who} · {formatDay(item.pinnedAt)}{item.gift && both ? ' · drawn on by you two' : ''}</>;
}

function Caption({ item, onSave }: { item: ItemOf<'doodle' | 'photo'>; onSave(text: string): void }): ReactElement {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(item.caption ?? '');
  const save = (): void => {
    setEditing(false);
    if (text.trim() !== (item.caption ?? '')) onSave(text);
  };
  if (editing) {
    return (
      <div className="flex w-full items-end gap-2 text-left">
        <div className="flex-1"><TextField autoFocus label="Caption" value={text} onChange={setText} onSubmit={save} maxLength={CAPTION_MAX} showCount={text.length > 40} /></div>
        <Button onClick={save}>Save</Button>
      </div>
    );
  }
  return (
    <div className="flex items-center gap-1">
      <p className={item.caption ? 'font-display text-lg italic text-ink' : 'text-sm text-ink-2'}>
        {item.caption || (item.kind === 'doodle' ? 'Add a caption so it can be read aloud' : 'No caption')}
      </p>
      <IconButton label="Edit caption" icon={<Pencil />} size="sm" onClick={() => setEditing(true)} />
    </div>
  );
}
