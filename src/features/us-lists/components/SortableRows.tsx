// Rows with headings between them, as one flat sortable list: dragging a row past a heading moves it into that
// group. Holding a row without moving it opens its sheet instead, so one gesture serves both.
import type { ReactNode } from 'react';
import { AnimatePresence } from 'motion/react';
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import type { DragEndEvent, Modifier } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { cx } from '@/core/ui';
import type { ItemRow } from '../logic/itemState';
import { Fold, pickUp } from './ItemRow';

export type Entry =
  | { type: 'head'; id: string; node: ReactNode }
  | { type: 'row'; row: ItemRow; fixed?: boolean; /** place in a multi-add, for the cascade */ delay?: number; node: ReactNode };

const HOLD_MS = 450;
// Moving by keyboard and screen reader lives in the row's sheet, so the library's own instructions would mislead.
export const QUIET = {
  screenReaderInstructions: { draggable: '' },
  announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined },
};
export const upAndDown: Modifier = ({ transform }) => ({ ...transform, x: 0 });
const idOf = (e: Entry): string => (e.type === 'head' ? `head:${e.id}` : e.row.id);

export function SortableRows({ entries, onHold, onDrop, bare = false }: {
  entries: readonly Entry[];
  onHold(row: ItemRow): void;
  /** `group` is the target group in display order without the moved row; `head` its heading (null in a flat list) */
  onDrop(row: ItemRow, head: string | null, group: ItemRow[], index: number): void;
  /** no card behind the rows */
  bare?: boolean;
}) {
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: HOLD_MS, tolerance: 8 } }),
  );
  const ids = entries.map(idOf);
  const end = ({ active, over, delta }: DragEndEvent): void => {
    const from = ids.indexOf(String(active.id));
    const entry = entries[from];
    if (!entry || entry.type !== 'row') return;
    if (Math.abs(delta.y) < 6) return onHold(entry.row);
    const to = over ? ids.indexOf(String(over.id)) : -1;
    if (to < 0 || to === from) return;
    const moved = arrayMove([...entries], from, to);
    let at = moved.indexOf(entry);
    if (at === 0 && moved[1]?.type === 'head') [moved[0], moved[1], at] = [moved[1], moved[0], 1];
    let start = at;
    while (start > 0 && moved[start - 1].type === 'row') start--;
    const head = start > 0 ? moved[start - 1] : null;
    const group: ItemRow[] = [];
    for (let i = start; i < moved.length && moved[i].type === 'row'; i++) {
      const e = moved[i];
      if (e.type === 'row' && e !== entry) group.push(e.row);
    }
    onDrop(entry.row, head?.type === 'head' ? head.id : null, group, at - start);
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[upAndDown]} accessibility={QUIET} onDragStart={pickUp} onDragEnd={end}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <AnimatePresence initial={false}>
          {entries.map((e, i) => (
            <Slot
              key={idOf(e)}
              id={idOf(e)}
              head={e.type === 'head'}
              fixed={e.type === 'head' || e.fixed === true}
              first={entries[i - 1]?.type !== 'row'}
              last={entries[i + 1]?.type !== 'row'}
              bare={bare}
              delay={e.type === 'row' ? (e.delay ?? 0) * 0.04 : 0}
            >
              {e.node}
            </Slot>
          ))}
        </AnimatePresence>
      </SortableContext>
    </DndContext>
  );
}

function Slot({ id, head, fixed, first, last, bare, delay, children }: { id: string; head: boolean; fixed: boolean; first: boolean; last: boolean; bare: boolean; delay: number; children: ReactNode }) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id, disabled: { draggable: fixed, droppable: false } });
  return (
    <div
      ref={setNodeRef}
      {...(fixed ? undefined : listeners)}
      data-anchor={head ? undefined : id}
      style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cx('relative', isDragging && 'z-10')}
    >
      <Fold delay={delay}>
        {head ? children : (
          <div
            className={cx(
              'overflow-hidden', !bare && 'border-x border-line bg-surface', !bare && first && 'rounded-t-card border-t', !bare && last && 'rounded-b-card border-b',
              !first && 'border-t border-line', isDragging && 'rounded-card border shadow-pop',
            )}
          >
            {children}
          </div>
        )}
      </Fold>
    </div>
  );
}
