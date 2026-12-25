// One pin on the board: its place, its face, and the small marks around it.
import { memo, useEffect, useRef, useState, type CSSProperties, type ReactElement } from 'react';
import { MoveDiagonal2, Pencil } from 'lucide-react';
import { cx } from '@/core/ui';
import { SyncWave, useReactions } from '@/kits/us-common-kit';
import { Bow, ItemFace, WrappedFace } from './cards';
import { itemHeight } from './layout';
import { itemRef, spokenName } from './items';
import type { Item } from './types';

export type Move = 'drop' | 'wiggle' | 'settle' | null;

export interface BoardItemProps {
  item: Item;
  scale: number;
  /** Paint order among the pins on the board. */
  rank: number;
  near: boolean;
  fresh: boolean;
  wrapped: boolean;
  untying: boolean;
  selected: boolean;
  lifted: boolean;
  move: Move;
  /** Who pinned it, and in which colour the pin is. */
  by: string;
  color: string;
  /** The partner's name while they are drawing in it. */
  drawing: string | null;
  still: boolean;
  /** Archive and miniature: look, no marks. */
  quiet?: boolean;
  onOpen(id: string): void;
  onMoved?(id: string): void;
}

export const BoardItem = memo(function BoardItem({
  item, scale, rank, near, fresh, wrapped, untying, selected, lifted, move, by, color, drawing, still, quiet = false, onOpen, onMoved,
}: BoardItemProps): ReactElement {
  const width = item.w * scale;
  const height = itemHeight(item) * scale;
  const place: CSSProperties = { left: item.x * scale - width / 2, top: item.y * scale - height / 2, width, height, zIndex: selected || lifted ? 200 : rank };
  return (
    <div className="usb-item" style={place} data-item={item.id} data-kind={item.kind} data-lift={lifted} data-selected={selected}>
      <div className={cx('h-full w-full', move && `usb-${move}`)} onAnimationEnd={(e) => e.target === e.currentTarget && onMoved?.(item.id)}>
        <button
          type="button" className="usb-body" style={{ rotate: `${lifted ? 0 : item.rot}deg` }} onClick={() => onOpen(item.id)}
          aria-label={spokenName(item, by, { fresh, wrapped })} aria-pressed={selected ? true : undefined}
        >
          {wrapped ? <WrappedFace width={width} from={by} untying={untying} /> : <ItemFace item={item} width={width} near={near} />}
          {item.kind !== 'sticker' && <span className="usb-pin" style={{ '--pin': color } as CSSProperties} aria-hidden="true" />}
          {item.kind === 'doodle' && item.gift && !wrapped && (
            <Bow size={Math.max(24, width * 0.2)} className="absolute -left-2 -top-2 z-[2] -rotate-[18deg]" />
          )}
          {!quiet && <NewDot on={fresh} still={still} />}
          {drawing && (
            <span className="absolute inset-x-1 bottom-1 z-[2] flex items-center justify-center gap-1 rounded-control bg-surface/95 px-1.5 py-1 text-center text-[0.7rem] font-bold leading-tight text-ink shadow-card">
              <Pencil aria-hidden="true" className="h-3.5 w-3.5 shrink-0 text-primary" /> {drawing} is drawing here
            </span>
          )}
          {!quiet && !wrapped && !drawing && <Reactions item={item} />}
          {item.pending && !quiet && (
            <span className="absolute -bottom-2 -right-1.5 z-[2] grid h-6 w-6 place-items-center rounded-full bg-surface shadow-card">
              <SyncWave pending size={15} />
            </span>
          )}
        </button>
      </div>
      {selected && !lifted && (
        <span data-resize={item.id} className="absolute -bottom-5 -right-5 z-[4] grid h-11 w-11 touch-none place-items-center" style={{ cursor: 'nwse-resize' }} aria-hidden="true">
          <span className="grid h-6 w-6 place-items-center rounded-full bg-primary text-primary-ink shadow-pop">
            <MoveDiagonal2 className="h-3.5 w-3.5" strokeWidth={2.8} />
          </span>
        </span>
      )}
    </div>
  );
});

/** Stays for the length of its fade after the pin has been seen. */
function NewDot({ on, still }: { on: boolean; still: boolean }): ReactElement | null {
  const [shown, setShown] = useState(on);
  const was = useRef(on);
  useEffect(() => {
    const left = was.current && !on;
    was.current = on;
    if (on) return setShown(true);
    if (!left) return;
    const timer = setTimeout(() => setShown(false), still ? 0 : 400);
    return () => clearTimeout(timer);
  }, [on, still]);
  if (!on && !shown) return null;
  return <span className={cx('usb-dot', on ? 'usb-dot-live' : 'usb-dot-out')} data-new={on ? 'true' : undefined} aria-hidden="true" />;
}

function Reactions({ item }: { item: Item }): ReactElement | null {
  const { mine, theirs } = useReactions(itemRef(item));
  if (!mine && !theirs) return null;
  return (
    <span className="absolute -bottom-2.5 left-1 z-[2] flex h-6 items-center gap-0.5 rounded-pill bg-surface px-1.5 text-sm leading-none shadow-card" aria-hidden="true">
      {theirs && <span>{theirs}</span>}
      {mine && <span>{mine}</span>}
    </span>
  );
}
