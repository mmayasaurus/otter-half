// Everything that drifted off: washed boards, and pins taken down one by one (spec 3.9).
import { useMemo, useState, type ReactElement } from 'react';
import { ChevronDown } from 'lucide-react';
import { useNav } from '@/core/nav';
import { now } from '@/core/sdk';
import { Button, EmptyState, ListRow, Screen, Section, cx, formatDay } from '@/core/ui';
import { ItemFace } from './cards';
import { useBoard } from './context';
import { KIND_EMOJI } from './content/copy';
import { DAY_MS } from './housekeeping';
import { itemTitle, nameOf } from './items';
import { itemHeight } from './layout';
import { labelOf } from './store';
import type { Item } from './types';
import { canUndo, listWashes, washedItems } from './wash';

/** A handful of the washed pins, where they roughly hung. */
function Miniature({ items }: { items: Item[] }): ReactElement {
  const few = [...items].sort((a, b) => b.z - a.z).slice(0, 5).reverse();
  return (
    <span className="usb-planks relative block h-[4.5rem] w-[4.75rem] shrink-0 overflow-hidden rounded-control" aria-hidden="true">
      {few.map((item, i) => {
        const w = item.kind === 'sticker' ? 18 : 27;
        const h = (itemHeight(item) / item.w) * w;
        return (
          <span key={item.id} className="absolute block" style={{ width: w, height: h, left: [6, 38, 20, 44, 8][i], top: [6, 4, 24, 36, 38][i], rotate: `${item.rot * 1.6}deg` }}>
            <ItemFace item={item} width={w} near={false} />
          </span>
        );
      })}
    </span>
  );
}

export function Archive(): ReactElement {
  const nav = useNav();
  const { me, partner, items, washes, loading, washesLoading, online, store } = useBoard();
  const [showUnpinned, setShowUnpinned] = useState(true);
  const boards = useMemo(() => listWashes(washes, items), [washes, items]);
  const unpinned = useMemo(
    () => items.filter((i) => i.deletedAt !== undefined && i.deletedAt > now() - 30 * DAY_MS).sort((a, b) => (b.deletedAt ?? 0) - (a.deletedAt ?? 0)),
    [items],
  );
  const empty = !loading && !washesLoading && boards.length === 0 && unpinned.length === 0;
  return (
    <Screen title="Archive">
      {empty && <EmptyState icon="🌊" title="Nothing has drifted off yet" body="When the board gets crowded, let the tide take it. Everything lands here." />}
      {boards.length > 0 && (
        <Section title="Washed boards">
          <ul className="flex flex-col gap-3">
            {boards.map((w) => {
              const pins = washedItems(items, w.id);
              return (
                <li key={w.id} className="rounded-card bg-surface p-3 shadow-card" data-wash={w.id}>
                  <button type="button" className="flex w-full items-center gap-3.5 text-left" onClick={() => nav.go(`/wash/${w.id}`)}>
                    <Miniature items={pins} />
                    <span className="min-w-0">
                      <span className="block font-display text-lg font-semibold leading-tight text-ink">{labelOf(w)}</span>
                      <span className="text-sm text-ink-2">{pins.length} {pins.length === 1 ? 'pin' : 'pins'}</span>
                    </span>
                  </button>
                  {canUndo(w, now()) && <Button className="mt-3" block variant="secondary" disabled={!online} onClick={() => void store.undoWash(w.id)}>Bring it back</Button>}
                </li>
              );
            })}
          </ul>
        </Section>
      )}
      {unpinned.length > 0 && (
        <Section
          title="Recently unpinned" description="Kept for 30 days"
          action={
            <Button size="sm" variant="ghost" aria-expanded={showUnpinned} onClick={() => setShowUnpinned(!showUnpinned)} iconRight={<ChevronDown className={cx('transition-transform', showUnpinned && 'rotate-180')} />}>
              {showUnpinned ? 'Hide' : `Show ${unpinned.length}`}
            </Button>
          }
        >
          {showUnpinned && (
            <div className="overflow-hidden rounded-card bg-surface shadow-card">
              {unpinned.map((item) => (
                <ListRow
                  key={item.id} leading={KIND_EMOJI[item.kind]} title={itemTitle(item)} subtitle={`${nameOf(item.by, me, partner)} · ${formatDay(item.pinnedAt)}`}
                  trailing={<Button size="sm" variant="secondary" aria-label={`Pin back ${itemTitle(item)}`} onClick={() => store.pinBack(item)}>Pin back</Button>}
                />
              ))}
            </div>
          )}
        </Section>
      )}
    </Screen>
  );
}
