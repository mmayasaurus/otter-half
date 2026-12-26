// The Want rows in one draggable list. Holding the cover for a moment lifts a row; the menu moves it without dragging.
import type { ReactElement, ReactNode } from 'react';
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Modifier } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { haptics, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { moveInView } from '../actions';
import { useShelf } from '../shelf';
import type { Item } from '../types';
import { ItemRow, type RowProps } from './ItemRow';
import { isMine } from './parts';

const upAndDown: Modifier = ({ transform }) => ({ ...transform, x: 0 });
// Moving by keyboard and screen reader lives in each row's menu, so the library's own instructions would mislead.
const QUIET = {
  screenReaderInstructions: { draggable: '' },
  announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined },
};

export function WantList({ items, sortable, rowOf, after, afterIndex }: {
  items: Item[]; sortable: boolean; rowOf(item: Item, view: string[]): Omit<RowProps, 'item' | 'drag'>; after?: ReactNode; afterIndex: number;
}): ReactElement {
  const shelf = useShelf();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
  );
  const ids = items.map((i) => i.id);
  const drop = ({ active, over }: DragEndEvent): void => {
    const [from, to] = [ids.indexOf(String(active.id)), over ? ids.indexOf(String(over.id)) : -1];
    const item = items[from];
    if (!item || to < 0 || to === from) return;
    moveInView(shelf, item, arrayMove(ids, from, to));
    sfx.play('place', { volume: 0.7 });
    haptics.light();
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[upAndDown]} accessibility={QUIET} onDragStart={() => { sfx.play('slide', { volume: 0.4 }); haptics.medium(); }} onDragEnd={drop}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <div className="flex flex-col divide-y divide-line rounded-card border border-line bg-surface shadow-card" role="list" aria-label="Want">
          {items.map((item, n) => (
            <Slot key={item.id} item={item} sortable={sortable} fixed={!isMine(item, shelf)} row={rowOf(item, ids)}>{n === afterIndex ? after : null}</Slot>
          ))}
        </div>
      </SortableContext>
    </DndContext>
  );
}

function Slot({ item, sortable, fixed, row, children }: { item: Item; sortable: boolean; fixed: boolean; row: Omit<RowProps, 'item' | 'drag'>; children?: ReactNode }): ReactElement {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: item.id, disabled: { draggable: fixed || !sortable, droppable: !sortable } });
  return (
    <div role="listitem">
      <div ref={setNodeRef} style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }} className={cx('relative', isDragging && 'sh-lifted')}>
        <ItemRow item={item} {...row} drag={sortable ? (fixed ? null : listeners ?? null) : undefined} />
      </div>
      {children}
    </div>
  );
}
