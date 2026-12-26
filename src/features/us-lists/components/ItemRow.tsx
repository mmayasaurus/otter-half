// One row of a list. The whole row is the tick target; ⋯ (or a long press) opens the sheet; a swipe to the left
// uncovers Remove. The outer element belongs to drag-reorder, the inner ones to folding and swiping.
import { useRef, useState } from 'react';
import type { PointerEvent, ReactNode } from 'react';
import { AnimatePresence, animate, motion, useMotionValue } from 'motion/react';
import { Check, EllipsisVertical, Flag, Trash2 } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { IconButton, cx } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { nice } from '../content/copy';
import { useListsApp } from '../hooks';
import { holderOf } from '../logic/dibs';
import type { ItemRow as Row } from '../logic/itemState';
import { qtyLabel } from '../logic/itemState';
import { now } from '@/core/sdk';
import { Holder, PawDots, QtyChip, useName } from './bits';

const REVEAL = 92;

export interface ItemRowProps {
  row: Row;
  checked: boolean;
  onToggle(): void;
  onMore(): void;
  onRemove(): void;
  /** a second line of chips (due day, dibs button); lives outside the tick button */
  meta?: ReactNode;
  /** paw prints of the fresh adders (shared lists with a partner) */
  paws?: boolean;
  tag?: string;
  /** a one-off bubble, coming out of the paw prints */
  bubble?: string;
}

export function ItemRow({ row, checked, onToggle, onMore, onRemove, meta, paws = false, tag, bubble }: ItemRowProps) {
  const { partner, large } = useListsApp();
  const name = useName();
  const reduced = useReducedMotion();
  const x = useMotionValue(0);
  const [open, setOpen] = useState(false);
  const swipe = useRef<{ id: number; x: number; y: number; from: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  const mouse = useRef(false);
  const { data, view } = row;
  const title = nice(data.title);
  const holder = holderOf(data.dibs, now());
  const settle = (to: number): void => {
    setOpen(to !== 0);
    void animate(x, to, { duration: reduced ? 0 : 0.18, ease: [0.2, 0.8, 0.2, 1] });
  };
  const down = (e: PointerEvent): void => {
    swiped.current = false;
    mouse.current = e.pointerType === 'mouse';
    if (mouse.current) return;
    swipe.current = { id: e.pointerId, x: e.clientX, y: e.clientY, from: x.get(), on: false };
  };
  const move = (e: PointerEvent): void => {
    const s = swipe.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    if (!s.on) {
      if (Math.abs(dx) < 12 || Math.abs(dx) < Math.abs(e.clientY - s.y) * 1.5) return;
      s.on = true;
      swiped.current = true;
    }
    x.set(Math.max(-REVEAL - 24, Math.min(0, s.from + dx)));
  };
  const up = (): void => {
    const s = swipe.current;
    swipe.current = null;
    if (s?.on) settle(x.get() < -REVEAL / 2 ? -REVEAL : 0);
  };

  const spoken = [
    title, qtyLabel(view), data.note, tag,
    paws && !checked && view.paws.length ? `added by ${view.paws.map(name).join(' and ')}` : null,
    data.flare && !checked ? 'flared' : null, checked ? 'ticked' : 'not ticked',
  ].filter(Boolean).join(', ');

  // Who and what, beside the name; with large text they move below it, or the name would break into letters.
  const signed = !checked && (data.flare != null || holder !== null || (paws && partner !== null && view.paws.length > 0));
  const signs = (
    <>
      {data.flare && !checked && <Flag role="img" aria-label="Flared" className="size-5 fill-accent text-accent" />}
      {paws && partner && !checked && (
        <span className="relative inline-flex">
          <PawDots ids={view.paws} stamp={bubble !== undefined} />
          <AnimatePresence>
            {bubble !== undefined && (
              <motion.span
                role="status"
                initial={reduced ? { opacity: 0 } : { opacity: 0, x: 10, scale: 0.8 }}
                animate={{ opacity: 1, x: 0, scale: 1 }}
                exit={{ opacity: 0 }}
                className={cx('pointer-events-none absolute top-1/2 z-10 -mt-4 rounded-pill bg-together px-3 py-1.5 text-sm leading-5 font-extrabold whitespace-nowrap text-together-ink shadow-pop', large ? 'left-full ml-1.5 origin-left' : 'right-full mr-1.5 origin-right')}
              >
                {bubble}
              </motion.span>
            )}
          </AnimatePresence>
        </span>
      )}
      <AnimatePresence initial={false}>{holder && !checked && <Holder key={holder} id={holder} />}</AnimatePresence>
      <SyncWave pending={row.pending} />
    </>
  );

  return (
    <div className="relative overflow-hidden" data-item={data.title}>
      <div className="absolute inset-y-0 right-0 grid w-[92px] place-items-center bg-bad-soft" aria-hidden={!open}>
        <button type="button" tabIndex={open ? 0 : -1} className="grid size-full place-items-center gap-0.5 text-xs font-extrabold text-ink" onClick={onRemove}>
          <span className="grid justify-items-center gap-1"><Trash2 aria-hidden="true" className="size-5" />Remove</span>
        </button>
      </div>
      <motion.div
        style={{ x }}
        className="relative touch-pan-y bg-surface select-none [-webkit-touch-callout:none]"
        onPointerDown={down}
        onPointerMove={move}
        onPointerUp={up}
        onPointerCancel={up}
        onContextMenu={(e) => {
          e.preventDefault();
          if (mouse.current) onMore(); // a finger's long press is the drag layer's to judge
        }}
      >
        <div className="flex min-h-14 items-center pr-1">
          <button
            type="button"
            role="checkbox"
            aria-checked={checked}
            aria-label={spoken}
            className="flex min-h-14 min-w-0 flex-1 items-center text-left outline-offset-[-3px]"
            onClick={() => {
              if (swiped.current) return;
              if (open) return settle(0);
              onToggle();
            }}
          >
            <span className={cx('grid h-14 shrink-0 place-items-center', large ? 'w-9' : 'w-14')}>
              <span className={cx('grid place-items-center rounded-full border-2 transition-colors duration-150', large ? 'size-5' : 'size-7', checked ? 'border-good bg-good text-good-ink' : 'border-line-strong bg-surface')}>
                <AnimatePresence>
                  {checked && (
                    <motion.span initial={reduced ? false : { scale: 0, rotate: -30 }} animate={{ scale: 1, rotate: 0 }} exit={{ scale: 0 }} transition={{ type: 'spring', stiffness: 600, damping: 20 }}>
                      <Check aria-hidden="true" className="size-4.5" strokeWidth={3.4} />
                    </motion.span>
                  )}
                </AnimatePresence>
              </span>
            </span>
            <span className={cx('min-w-0 flex-1 py-2 pr-2 transition-opacity', checked && 'opacity-60')}>
              <span className={cx('font-bold break-words text-ink', checked && 'line-through')}>{title}</span>
              <QtyChip view={view} />
              {tag && <span className="ml-1.5 inline-block rounded-pill bg-cove-soft px-2 py-0.5 align-middle text-xs font-bold text-ink">{tag}</span>}
              {data.note && <span className="line-clamp-2 text-sm font-semibold break-words text-ink-2">{data.note}</span>}
            </span>
          </button>
          <span className="flex shrink-0 items-center gap-1.5">
            {!large && signs}
            <IconButton label={`More about ${title}`} icon={<EllipsisVertical />} onClick={onMore} />
          </span>
        </div>
        {large && (signed || row.pending) && <div className="-mt-1 flex items-center gap-2 pb-2 pl-9">{signs}</div>}
        {meta && <div className={cx('-mt-1.5 flex flex-wrap items-center gap-x-2 pr-2 pb-2.5', large ? 'pl-9' : 'pl-14', checked && 'opacity-60')}>{meta}</div>}
      </motion.div>
    </div>
  );
}

/** Folds a row in and out; instant under reduced motion. */
export function Fold({ children, delay = 0 }: { children: ReactNode; delay?: number }) {
  const reduced = useReducedMotion();
  const duration = reduced ? 0 : 0.18;
  return (
    <motion.div
      className="overflow-hidden"
      initial={{ height: 0, opacity: 0 }}
      animate={{ height: 'auto', opacity: 1, transition: { duration: reduced ? 0 : 0.14, delay } }}
      exit={{ height: 0, opacity: 0, transition: { duration } }}
    >
      {children}
    </motion.div>
  );
}

export const pickUp = (): void => haptics.medium();
