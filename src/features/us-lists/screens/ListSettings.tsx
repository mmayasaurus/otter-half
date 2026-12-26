// One list's settings (spec 3.7), plus the two personal ones that follow you across lists.
import { useState } from 'react';
import { DndContext, PointerSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ArrowDown, ArrowUp, GripVertical } from 'lucide-react';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { OfflineError } from '@/core/sdk';
import { useMySetting } from '@/core/services';
import { Button, Card, EmptyState, IconButton, Row, Screen, Section, SegmentedControl, Stack, Switch, TextField, confirmDialog, cx, promptDialog, toast } from '@/core/ui';
import { IconPick } from '../components/IconPick';
import { QUIET, upAndDown } from '../components/SortableRows';
import { MAX_LIST_TITLE, SETTING } from '../constants';
import { COPY } from '../content/copy';
import { useList, useListItems, useListsApp } from '../hooks';
import type { ListRowData } from '../hooks';
import { SECTION_META, mergeSectionOrder, moveSection } from '../logic/sections';
import { routes } from '../refs';
import type { SectionId } from '../types';

export function ListSettings({ listId }: { listId: string }) {
  const { list } = useList(listId);
  if (!list || list.data.deletedAt != null) return <Screen title="List settings"><EmptyState icon="🌊" title="This list has drifted off" /></Screen>;
  return <Settings list={list} />;
}

function Settings({ list }: { list: ListRowData }) {
  const { act, partner } = useListsApp();
  const nav = useNav();
  const { rows } = useListItems(list.id);
  const [title, setTitle] = useState<string | null>(null);
  const [style, setStyle] = useMySetting<'basket' | 'in-place'>(SETTING.checkStyle, 'basket');
  const [awake, setAwake] = useMySetting(SETTING.keepAwake, true);
  const [sharing, setSharing] = useState(false);
  const { kind } = list.data;
  const saveTitle = (): void => {
    const clean = title?.trim();
    if (clean && clean !== list.data.title) act.patchList(list.id, { title: clean });
    setTitle(null);
  };
  const share = async (): Promise<void> => {
    if (!partner || !await confirmDialog({ title: `Share with ${partner.name}?`, body: 'Once shared it stays shared.', confirmLabel: 'Share it' })) return;
    setSharing(true);
    try {
      await act.share(list);
      sfx.play('success');
      toast(`${partner.name} can see it now`, { icon: '🌊' });
    } catch (error) {
      toast(error instanceof OfflineError ? COPY.shareOffline : 'That didn’t go through. Try again in a moment.');
    } finally {
      setSharing(false);
    }
  };
  const template = async (): Promise<void> => {
    const name = await promptDialog({ title: 'Save as template', label: 'Name', initialValue: list.data.title, maxLength: MAX_LIST_TITLE });
    if (name === null) return;
    act.saveTemplate(list, name);
    toast('Saved to Templates', { icon: '📎' });
  };
  const remove = (): void => {
    const undo = act.removeList(list.id);
    nav.go(routes.home, { replace: true });
    toast(`${list.data.title} removed`, { icon: '🫧', action: { label: 'Undo', onClick: undo } });
  };
  return (
    <Screen title="List settings" subtitle={`${list.data.emoji} ${list.data.title}`}>
      <Stack gap={6}>
        <Row gap={3} align="end">
          <IconPick value={list.data.emoji} onChange={(emoji) => act.patchList(list.id, { emoji })} />
          <TextField label="Name" value={title ?? list.data.title} onChange={setTitle} onBlur={saveTitle} onSubmit={saveTitle} maxLength={MAX_LIST_TITLE} className="min-w-0 flex-1" />
        </Row>
        {(partner || list.isPrivate) && (
          <Section title="Who sees it">
            <Card>
              <p className="mb-3 font-semibold text-ink">{list.isPrivate ? '🔒 Just you' : `Shared with ${partner?.name ?? 'your partner'}`}</p>
              {list.isPrivate
                ? partner && <Button size="sm" loading={sharing} onClick={() => void share()}>Share with {partner.name}</Button>
                : (
                  <Button
                    size="sm" variant="secondary" disabled={rows.length === 0}
                    onClick={() => {
                      const id = act.duplicatePrivate(list);
                      toast('A copy, just for you', { icon: '🔒' });
                      nav.go(routes.list(id));
                    }}
                  >
                    Duplicate as a private list
                  </Button>
                )}
            </Card>
          </Section>
        )}
        {kind === 'groceries' && <Arrange list={list} />}
        {(kind === 'groceries' || kind === 'checklist') && (
          <Section title="When I tick something" description="Just for you, on every list.">
            <SegmentedControl
              label="When I tick something" value={style} onChange={(v) => void setStyle(v)} block
              options={[{ value: 'basket', label: 'Move it down' }, { value: 'in-place', label: 'Keep it in place' }]}
            />
          </Section>
        )}
        {kind === 'groceries' && <Switch label="Keep the screen awake" description="While a run is open on this phone." value={awake} onChange={(v) => void setAwake(v)} />}
        <Stack gap={2}>
          <Button variant="secondary" block disabled={rows.length === 0} onClick={() => void template()}>Save as template</Button>
          {(kind === 'checklist' || kind === 'packing') && list.data.archivedAt == null && (
            <Button
              variant="secondary" block
              onClick={() => {
                act.archive(list);
                nav.go(routes.home, { replace: true });
                toast(`${list.data.title} archived`, { icon: '📦', action: { label: 'Undo', onClick: () => act.patchList(list.id, { archivedAt: null }) } });
              }}
            >
              Archive
            </Button>
          )}
          <Button variant="ghost" block onClick={remove}>Remove list</Button>
        </Stack>
      </Stack>
    </Screen>
  );
}

function Arrange({ list }: { list: ListRowData }) {
  const { act } = useListsApp();
  const order = mergeSectionOrder(list.data.sectionOrder);
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }), useSensor(TouchSensor));
  const write = (next: SectionId[]): void => {
    haptics.light();
    act.patchList(list.id, { sectionOrder: next });
  };
  return (
    <Section title="Arrange sections" description="In the order your shop has them. Only for this list.">
      <Card padded={false} className="overflow-hidden">
        <DndContext
          sensors={sensors} collisionDetection={closestCenter} modifiers={[upAndDown]} accessibility={QUIET}
          onDragEnd={({ active, over }) => {
            const to = over ? order.indexOf(over.id as SectionId) : -1;
            const from = order.indexOf(active.id as SectionId);
            if (to >= 0 && to !== from) write(arrayMove(order, from, to));
          }}
        >
          <SortableContext items={order} strategy={verticalListSortingStrategy}>
            {order.map((id, i) => <Aisle key={id} id={id} first={i === 0} last={i === order.length - 1} onMove={(by) => write(moveSection(order, id, by))} />)}
          </SortableContext>
        </DndContext>
      </Card>
    </Section>
  );
}

function Aisle({ id, first, last, onMove }: { id: SectionId; first: boolean; last: boolean; onMove(by: -1 | 1): void }) {
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } = useSortable({ id });
  const { label, emoji } = SECTION_META[id];
  return (
    <div
      ref={setNodeRef} data-aisle={id} style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cx('flex min-h-13 items-center bg-surface not-first:border-t not-first:border-line', isDragging && 'relative z-10 shadow-pop')}
    >
      {/* The two buttons do the same for keyboards and screen readers. */}
      <span ref={setActivatorNodeRef} {...listeners} aria-hidden="true" className="grid size-12 shrink-0 cursor-grab touch-none place-items-center text-ink-2"><GripVertical className="size-5" /></span>
      <span className="min-w-0 flex-1 py-1 leading-snug font-bold text-ink"><span aria-hidden="true">{emoji} </span>{label}</span>
      <IconButton label={`Move ${label} up`} icon={<ArrowUp />} disabled={first} onClick={() => onMove(-1)} />
      <IconButton label={`Move ${label} down`} icon={<ArrowDown />} disabled={last} onClick={() => onMove(1)} />
    </div>
  );
}
