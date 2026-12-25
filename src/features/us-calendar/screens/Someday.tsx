// The Someday tray: plans without a date, in the order you two like (spec 3.5, 4.5).
import { useMemo, useState, type ReactElement } from 'react';
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors, type DragEndEvent } from '@dnd-kit/core';
import { SortableContext, arrayMove, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { ArrowUpToLine, CalendarPlus, ChevronDown, GripVertical, Pencil, Trash2 } from 'lucide-react';
import { Button, Chip, EmojiPicker, EmptyState, ListRow, Menu, Screen, Sheet, TextArea, TextField, cx, toast } from '@/core/ui';
import { haptics, sfx } from '@/core/fx';
import { useNav } from '@/core/nav';
import { RefChip, WhoDot } from '@/kits/us-common-kit';
import { DRAG_HOLD_MS, IDEA_NOTE_MAX, TITLE_MAX, routes, type Row, type SomedayIdea } from '../model';
import { COPY } from '../content/copy';
import { STARTER_IDEAS } from '../content/ideas';
import { dayText } from '../logic/time';
import { addIdea, editIdea, ideaToTop, moveIdea, removeIdea } from '../data/store';
import { useCalendar } from '../data/hooks';
import { PickDaySheet } from '../ui/PickDaySheet';
import { AddIdeaField } from '../ui/SomedayPanel';

type Idea = Row<SomedayIdea>;

export function Someday(): ReactElement {
  const c = useCalendar();
  const nav = useNav();
  const [picking, setPicking] = useState<Idea | null>(null);
  const [editing, setEditing] = useState<Idea | null>(null);
  const [showPlaced, setShowPlaced] = useState(false);
  const [starters] = useState(() => [...STARTER_IDEAS].map((s) => ({ s, r: Math.random() })).sort((a, b) => a.r - b.r).slice(0, 6).map((x) => x.s));
  // The order while a dropped row is on its way to the store.
  const ids = useMemo(() => c.ideas.map((i) => i.id), [c.ideas]);
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: DRAG_HOLD_MS, tolerance: 6 } }),
  );
  const drop = ({ active, over }: DragEndEvent): void => {
    const from = ids.indexOf(String(active.id));
    const to = over ? ids.indexOf(String(over.id)) : -1;
    if (from < 0 || to < 0 || from === to) return;
    const next = arrayMove(c.ideas, from, to);
    moveIdea(String(active.id), next[to - 1]?.data.pos ?? null, next[to + 1]?.data.pos ?? null);
    sfx.play('pop', { volume: 0.5 });
    haptics.light();
  };
  const remove = (i: Idea): void => {
    const undo = removeIdea(i.id, c);
    toast(`${i.data.title} left the tray`, { icon: '🫧', duration: 6000, action: { label: 'Undo', onClick: undo } });
  };

  return (
    <Screen title="Someday" subtitle="Plans that haven't picked a day" footer={<AddIdeaField />}>
      {c.ideas.length === 0 ? (
        <>
          <EmptyState icon="🫙" title={COPY.trayTitle} body={COPY.trayBody} />
          <p className="mb-2 text-center text-sm font-bold text-ink-2">Or start with one of these</p>
          <div className="flex flex-wrap justify-center gap-2">
            {starters.map((s) => (
              <Chip key={s.title} icon={s.emoji} onClick={() => {
                addIdea({ title: s.title, emoji: s.emoji }, c);
                sfx.play('pop');
                haptics.light();
              }}>{s.title}</Chip>
            ))}
          </div>
        </>
      ) : (
        <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[({ transform }) => ({ ...transform, x: 0 })]} onDragStart={() => haptics.medium()} onDragEnd={drop}>
          <SortableContext items={ids} strategy={verticalListSortingStrategy}>
            <ul className="space-y-2">
              {c.ideas.map((i) => <IdeaRow key={i.id} idea={i} onPick={() => setPicking(i)} onEdit={() => setEditing(i)} onRemove={() => remove(i)} />)}
            </ul>
          </SortableContext>
        </DndContext>
      )}

      {c.placed.length > 0 && (
        <section className="mt-6">
          <button type="button" aria-expanded={showPlaced} onClick={() => setShowPlaced((v) => !v)} className="flex min-h-11 w-full items-center justify-between px-1 text-left font-display text-lg">
            Made it onto the calendar ({c.placed.length})<ChevronDown aria-hidden="true" className={cx('size-5 transition-transform', showPlaced && 'rotate-180')} />
          </button>
          {showPlaced && c.placed.map((i) => (
            <ListRow
              key={i.id} leading={<span aria-hidden="true" className="text-xl">{i.data.emoji ?? '🗓️'}</span>} title={i.data.title}
              subtitle={i.data.scheduledOn ? dayText(i.data.scheduledOn, c.today) : undefined} chevron onClick={() => nav.go(routes.event(i.data.scheduledAs!))}
            />
          ))}
        </section>
      )}

      <PickDaySheet
        open={picking !== null} title={picking?.data.title ?? ''} onClose={() => setPicking(null)}
        onPick={(day) => {
          const id = picking?.id;
          setPicking(null);
          nav.go(routes.create({ day, someday: id }));
        }}
      />
      <EditIdeaSheet key={editing?.id ?? 'none'} idea={editing} onClose={() => setEditing(null)} />
    </Screen>
  );
}

function IdeaRow({ idea, onPick, onEdit, onRemove }: { idea: Idea; onPick(): void; onEdit(): void; onRemove(): void }): ReactElement {
  const { setNodeRef, setActivatorNodeRef, listeners, transform, transition, isDragging } = useSortable({ id: idea.id });
  const { title, emoji, note, from, who } = idea.data;
  return (
    <li
      ref={setNodeRef} data-idea={idea.id} style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cx('flex min-h-14 items-center gap-1 rounded-card border border-line bg-surface py-1.5 pr-1', isDragging ? 'relative z-10 shadow-pop' : 'shadow-card')}
    >
      {/* Not a button: "Move to top" in the menu is the way without dragging. */}
      <span ref={setActivatorNodeRef} {...listeners} aria-hidden="true" className="grid min-h-11 w-9 shrink-0 cursor-grab touch-none place-items-center text-ink-3 select-none"><GripVertical className="size-5" /></span>
      <div className="min-w-0 flex-1">
        <p className="flex items-center gap-1.5 font-bold">{emoji && <span aria-hidden="true">{emoji}</span>}<span className="min-w-0 break-words">{title}</span>{who && <WhoDot who={who} />}</p>
        {note && <p className="line-clamp-1 text-sm text-ink-2">{note}</p>}
        {from && <span className="mt-1 inline-flex max-w-full"><RefChip target={from} size="sm" /></span>}
      </div>
      <Menu label={`More for ${title}`} items={[
        { label: 'Pick a day', icon: <CalendarPlus />, onSelect: onPick },
        { label: 'Edit', icon: <Pencil />, onSelect: onEdit },
        { label: 'Move to top', icon: <ArrowUpToLine />, onSelect: () => ideaToTop(idea.id) },
        { label: 'Remove', icon: <Trash2 />, danger: true, onSelect: onRemove },
      ]} />
    </li>
  );
}

function EditIdeaSheet({ idea, onClose }: { idea: Idea | null; onClose(): void }): ReactElement {
  const [title, setTitle] = useState(idea?.data.title ?? '');
  const [note, setNote] = useState(idea?.data.note ?? '');
  const [emoji, setEmoji] = useState(idea?.data.emoji ?? '');
  const [choosing, setChoosing] = useState(false);
  const save = (): void => {
    if (!idea || !title.trim()) return;
    editIdea(idea.id, { title: title.trim(), note: note.trim(), emoji });
    sfx.play('pop');
    onClose();
  };
  return (
    <Sheet open={idea !== null} onClose={onClose} title="Edit idea" footer={<Button block disabled={!title.trim()} onClick={save}>Save</Button>}>
      <div className="space-y-4">
        <TextField label="Title" value={title} onChange={setTitle} onSubmit={save} maxLength={TITLE_MAX} leading={emoji || undefined} />
        <TextArea label="Note" optional value={note} onChange={setNote} maxLength={IDEA_NOTE_MAX} showCount minRows={2} />
        <Button size="sm" variant="secondary" aria-expanded={choosing} onClick={() => setChoosing((v) => !v)}>{emoji ? `${emoji} Change the emoji` : 'Give it an emoji'}</Button>
        {choosing && <EmojiPicker label="Emoji" value={emoji} onChange={(e) => {
          setEmoji(e);
          setChoosing(false);
        }} />}
      </div>
    </Sheet>
  );
}
