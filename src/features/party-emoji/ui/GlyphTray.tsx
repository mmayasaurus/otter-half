// A row of dents in the sand. Tap a filled one to select it, or drag it to another place.
import { useRef, useState } from 'react';
import type { PointerEvent } from 'react';
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { cx } from '@/core/ui';
import { labelOf } from '../content/keyboard';

const DRAG_PX = 8;

export function GlyphTray({ name, list, room, active, selected, onSelect, onReorder, onActivate, compact = false }: {
  name: string;
  list: readonly string[];
  /** how many dents there are */
  room: number;
  /** the keyboard writes here */
  active: boolean;
  selected: number | null;
  onSelect(at: number | null): void;
  onReorder(from: number, to: number): void;
  onActivate(): void;
  compact?: boolean;
}) {
  const still = useReducedMotion();
  const [drag, setDrag] = useState<{ from: number; dx: number; over: number } | null>(null);
  const start = useRef<{ x: number; at: number; id: number } | null>(null);
  const dragged = useRef(false);
  const row = useRef<HTMLDivElement>(null);
  const full = list.length >= room;

  const overAt = (x: number): number => {
    const slots = Array.from(row.current?.querySelectorAll<HTMLElement>('[data-slot]') ?? []).slice(0, list.length);
    let best = 0;
    slots.forEach((s, i) => { if (x > s.offsetLeft + (row.current?.getBoundingClientRect().left ?? 0) - 4) best = i; });
    return best;
  };
  const down = (e: PointerEvent<HTMLElement>, at: number): void => {
    dragged.current = false;
    if (e.button !== 0) return;
    start.current = { x: e.clientX, at, id: e.pointerId };
  };
  const move = (e: PointerEvent<HTMLElement>): void => {
    const s = start.current;
    if (!s || s.id !== e.pointerId) return;
    const dx = e.clientX - s.x;
    if (!dragged.current && Math.abs(dx) < DRAG_PX) return;
    if (!dragged.current) e.currentTarget.setPointerCapture(e.pointerId);
    dragged.current = true;
    setDrag({ from: s.at, dx, over: overAt(e.clientX) });
  };
  const up = (): void => {
    if (dragged.current && drag && drag.over !== drag.from) onReorder(drag.from, drag.over);
    start.current = null;
    setDrag(null);
  };

  return (
    <div ref={row} role="group" aria-label={name} data-testid={compact ? 'spares-tray' : 'tray'} data-full={full || undefined}
      className={cx('relative flex items-center gap-[5px] rounded-card border-2 bg-surface-2 p-1', active ? 'border-tone' : 'border-line')}>
      {Array.from({ length: room }, (_, i) => {
        const e = list[i];
        const size = compact ? 'h-10 w-11' : 'h-12 w-12';
        if (e === undefined) {
          const dent = cx('flex-none rounded-[45%] border-2 border-dashed border-line-strong bg-bg', size);
          return i === list.length
            ? <button key={`empty-${i}`} type="button" data-slot aria-label={`${name}: write here`} aria-pressed={active} onClick={onActivate} className={dent} />
            : <span key={`empty-${i}`} data-slot aria-hidden="true" onClick={onActivate} className={dent} />;
        }
        const on = selected === i;
        const lifted = drag?.from === i;
        return (
          <motion.button key={`${i}-${e}`} type="button" data-slot data-testid="placed" aria-pressed={on} aria-label={`${labelOf(e)}, ${i + 1} of ${list.length}`}
            initial={still ? { opacity: 0 } : { opacity: 0, y: -24, scaleY: 1.15 }} animate={{ opacity: 1, y: 0, scaleY: 1, x: lifted ? drag.dx : 0, scale: lifted ? 1.12 : 1 }}
            transition={lifted ? { duration: 0 } : still ? { duration: 0.12 } : { type: 'spring', stiffness: 600, damping: 22 }}
            onPointerDown={(ev) => down(ev, i)} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { start.current = null; setDrag(null); }}
            onClick={() => { if (!dragged.current) onSelect(on ? null : i); }}
            className={cx('grid flex-none touch-none place-items-center rounded-2xl border-2 bg-surface leading-none select-none', size, compact ? 'text-[1.75rem]' : 'text-[2.1rem]',
              lifted ? 'z-10 border-tone shadow-pop' : on ? 'border-tone shadow-card' : drag && drag.over === i ? 'border-tone border-dashed' : 'border-transparent')}>
            <span aria-hidden="true">{e}</span>
          </motion.button>
        );
      })}
    </div>
  );
}
