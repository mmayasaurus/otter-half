// The Home card (spec 3.11): one pin, from the item list and the pictures already on this phone. Never any strokes.
import { useMemo, type ReactElement } from 'react';
import { Pencil } from 'lucide-react';
import { go, link } from '@/core/nav';
import { blobs, useCollection } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { cx } from '@/core/ui';
import { Sticker, useUs } from '@/kits/us-common-kit';
import { noteColor } from './content/copy';
import { itemPath, itemTitle, newestPinFirst, toItems } from './items';
import { isOnBoard } from './layout';
import { NO_SEEN, isNew, isUnopened } from './seen';
import { useThumb } from './thumbs';
import type { Item, ItemData, Seen } from './types';
import { COLL } from './wash';

function Mini({ item, wrapped }: { item: Item; wrapped: boolean }): ReactElement {
  const thumb = useThumb(item.kind === 'doodle' && !wrapped ? item.id : null);
  const box = 'grid h-14 w-14 shrink-0 -rotate-3 place-items-center overflow-hidden rounded-[4px] shadow-card';
  if (wrapped) return <span className={cx(box, 'bg-accent-soft text-2xl')}>🎁</span>;
  if (item.kind === 'note') return <span className={cx(box, 'p-1', noteColor(item.color).bg)}><span className="line-clamp-3 text-center font-display text-[0.6rem] leading-tight text-ink">{item.text}</span></span>;
  if (item.kind === 'photo') return <span className={cx(box, 'bg-surface-2')}><img src={blobs.url(item.blob)} alt="" loading="lazy" decoding="async" className="h-full w-full object-cover" /></span>;
  if (item.kind === 'sticker') return <span className="grid h-14 w-14 shrink-0 place-items-center"><Sticker id={item.sticker} size={48} /></span>;
  return <span className={cx(box, 'bg-surface-2 text-shell')}>{thumb ? <img src={thumb} alt="" className="h-full w-full object-cover" /> : <Pencil aria-hidden="true" className="h-5 w-5" />}</span>;
}

export default function Widget(): ReactElement {
  const { me, partner } = useUs();
  const { docs } = useCollection<ItemData>(COLL.items);
  const [seen] = useMySetting<Seen>('us-board.seen', NO_SEEN);
  const pins = useMemo(() => toItems(docs).filter(isOnBoard).sort(newestPinFirst), [docs]);
  const fresh = partner ? pins.filter((i) => isNew(i, seen, me.id)).sort((a, b) => b.freshAt - a.freshAt)[0] : undefined;
  const item = fresh ?? pins.find((i) => i.by === me.id);
  const wrapped = !!item && isUnopened(item, seen, me.id);
  const top = fresh && partner ? `From ${partner.name}` : item ? 'On the board' : null;
  const line = !item ? `Pin something for ${partner?.name ?? 'your partner'}` : wrapped ? 'A doodle note, wrapped' : itemTitle(item);
  return (
    <button type="button" className="flex min-h-14 w-full items-center gap-3.5 text-left" onClick={() => go(link('us-board', item ? itemPath(item) : '/'))}>
      {item ? <span aria-hidden="true"><Mini item={item} wrapped={wrapped} /></span> : <span aria-hidden="true" className="text-3xl">📌</span>}
      <span className="min-w-0 flex-1">
        {top && <span className={cx('block text-sm font-semibold', fresh ? 'text-accent' : 'text-ink-2')}>{top}</span>}
        <span className="line-clamp-2 font-semibold text-ink">{line}</span>
      </span>
    </button>
  );
}
