// The way in (spec 3.1): what is due today, every list, and nothing else.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { DndContext, MouseSensor, TouchSensor, closestCenter, useSensor, useSensors } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { Archive, ArrowDown, ArrowUp, ChevronDown, EllipsisVertical, Flag, Lock, Plus, Settings2, Trash2 } from 'lucide-react';
import { haptics } from '@/core/fx';
import { useNav } from '@/core/nav';
import { db, now } from '@/core/sdk';
import { Button, Card, Chip, EmptyState, Fab, ListRow, Menu, Screen, Skeleton, Stack, cx, toast } from '@/core/ui';
import { SyncWave } from '@/kits/us-common-kit';
import { keyAt } from '@/kits/us-plan-kit';
import { later } from '../actions';
import { BlockHead, OfflineLine, PawDots } from '../components/bits';
import { ItemRow } from '../components/ItemRow';
import { WaveTrack, shopperOf } from '../components/RunCard';
import { QUIET, upAndDown } from '../components/SortableRows';
import { tickSound, untickSound } from '../components/juice';
import { COLL, DAY_MS, SETTLE_MS } from '../constants';
import { count, nice } from '../content/copy';
import { useAllItems, useLists, useListsApp, useRun, useRunRows } from '../hooks';
import type { ListRowData } from '../hooks';
import { isOpen } from '../logic/itemState';
import type { ItemRow as Row } from '../logic/itemState';
import { runProgress } from '../logic/run';
import { dueLabel, todayStrip } from '../logic/todo';
import { routes } from '../refs';

const NONE: Row[] = [];
const rowsIn = (map: Map<string, Row[]>, id: string): Row[] => (map.get(id) ?? NONE).filter((r) => r.view.visible);

/** What a list has to say in one line. */
export function tally(list: ListRowData, rows: readonly Row[]): string {
  const open = rows.filter(isOpen).length;
  if (list.data.kind === 'packing') return rows.length === 0 ? 'nothing packed yet' : open === 0 ? 'All packed' : `${rows.length - open} of ${rows.length} packed`;
  if (open === 0) return rows.length === 0 && list.data.kind === 'checklist' ? 'nothing yet' : list.data.kind === 'todo' ? 'All clear' : 'All in';
  return list.data.kind === 'groceries' ? `${open} to get` : `${open} open`;
}

export function useTodayRows(): { row: Row; list: ListRowData }[] {
  const { me, today } = useListsApp();
  const { lists } = useLists();
  const { byList } = useAllItems();
  return useMemo(() => {
    const todo = lists.filter((l) => l.data.kind === 'todo' && l.data.archivedAt == null);
    const at = new Map(todo.map((l) => [l.id, l]));
    return todayStrip(todo.flatMap((l) => byList.get(l.id) ?? NONE), me.id, today).map((row) => ({ row, list: at.get(row.data.listId)! }));
  }, [lists, byList, me.id, today]);
}

export function Home() {
  const { act } = useListsApp();
  const nav = useNav();
  const { lists, loading } = useLists();
  const { byList } = useAllItems();
  const sensors = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 8 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 450, tolerance: 8 } }),
  );
  const [showArchive, setShowArchive] = useState(false);
  const live = lists.filter((l) => l.data.archivedAt == null);
  const shared = live.filter((l) => !l.isPrivate);
  const own = live.filter((l) => l.isPrivate);
  const archived = lists.filter((l) => l.data.archivedAt != null);

  /** Put a card at an index among its neighbours. */
  const move = (list: ListRowData, among: ListRowData[], to: number): void => {
    if (to < 0 || to >= among.length) return;
    haptics.light();
    const rest = among.filter((l) => l.id !== list.id);
    // Positions run through both groups; only this group's order matters here.
    const { keys, fixes } = keyAt(rest.map((l) => ({ id: l.id, pos: l.data.pos })), to);
    later(db.batch([
      { op: 'merge', coll: COLL.lists, id: list.id, patch: { pos: keys[0] } },
      ...fixes.map((f) => ({ op: 'merge' as const, coll: COLL.lists, id: f.id, patch: { pos: f.pos } })),
    ]));
  };
  const remove = (l: ListRowData): void => {
    const undo = act.removeList(l.id);
    toast(`${l.data.title} removed`, { icon: '🫧', action: { label: 'Undo', onClick: undo } });
  };
  const cards = (among: ListRowData[]): ReactNode => (
    <DndContext
      sensors={sensors} collisionDetection={closestCenter} modifiers={[upAndDown]} accessibility={QUIET} onDragStart={() => haptics.medium()}
      onDragEnd={({ active, over }) => {
        const from = among.findIndex((l) => l.id === active.id);
        const to = among.findIndex((l) => l.id === over?.id);
        if (from >= 0 && to >= 0 && from !== to) move(among[from], among, to);
      }}
    >
      <SortableContext items={among.map((l) => l.id)} strategy={verticalListSortingStrategy}>
        <Stack gap={3}>
          {among.map((l, i) => (
            <Movable key={l.id} id={l.id}>
              <ListCard
                list={l} rows={rowsIn(byList, l.id)} first={i === 0} last={i === among.length - 1}
                onMove={(by) => move(l, among, i + by)} onRemove={() => remove(l)}
              />
            </Movable>
          ))}
        </Stack>
      </SortableContext>
    </DndContext>
  );

  return (
    <Screen
      title="Lists"
      footer={
        <div className="flex items-center gap-1">
          <Button variant="ghost" size="sm" onClick={() => nav.go(routes.templates)}>Templates</Button>
          <Button variant="ghost" size="sm" onClick={() => nav.go(routes.removed)}>Recently removed</Button>
        </div>
      }
    >
      <OfflineLine />
      <TodayStrip />
      {loading && lists.length === 0 ? (
        <Stack gap={3}><Skeleton height={76} /><Skeleton height={76} /></Stack>
      ) : live.length === 0 ? (
        <EmptyState icon="📝" title="A blank page" body="Start a list for groceries, plans or a trip." action={<Button onClick={() => nav.go(routes.newList)}>New list</Button>} />
      ) : cards(shared)}
      {own.length > 0 && <div className="mt-5"><BlockHead emoji="🔒">Just mine</BlockHead>{cards(own)}</div>}
      {archived.length > 0 && (
        <div className="mt-5">
          <button type="button" aria-expanded={showArchive} className="flex min-h-11 w-full items-center gap-2 px-1 text-left text-sm font-extrabold text-ink-2" onClick={() => setShowArchive(!showArchive)}>
            <Archive aria-hidden="true" className="size-4" />Archived · {archived.length}
            <ChevronDown aria-hidden="true" className={cx('size-4 transition-transform', showArchive && 'rotate-180')} />
          </button>
          {showArchive && (
            <Card padded={false}>
              {archived.map((l) => (
                <ListRow
                  key={l.id} leading={<span aria-hidden="true" className="text-2xl">{l.data.emoji}</span>} title={l.data.title} subtitle={tally(l, rowsIn(byList, l.id))}
                  onClick={() => nav.go(routes.list(l.id))}
                  trailing={<Button size="sm" variant="ghost" onClick={() => act.patchList(l.id, { archivedAt: null })}>Bring back</Button>}
                />
              ))}
            </Card>
          )}
        </div>
      )}
      <div aria-hidden="true" className="h-20" />
      <Fab label="New list" icon={<Plus />} extended onClick={() => nav.go(routes.newList)} />
    </Screen>
  );
}

function Movable({ id, children }: { id: string; children: ReactNode }) {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id });
  return (
    <div
      ref={setNodeRef} {...listeners} style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }}
      className={cx('rounded-card select-none [-webkit-touch-callout:none]', isDragging && 'relative z-10 shadow-pop')}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </div>
  );
}

function ListCard({ list, rows, first, last, onMove, onRemove }: {
  list: ListRowData; rows: Row[]; first: boolean; last: boolean; onMove(by: -1 | 1): void; onRemove(): void;
}) {
  const { me, partner, large } = useListsApp();
  const nav = useNav();
  const { active } = useRun(list);
  const runRows = useRunRows(list.id, active);
  const { data } = list;
  const recently = now() - DAY_MS;
  const paws = partner && !list.isPrivate ? [me.id, partner.id].filter((m) => rows.some((r) => (r.data.adds[m]?.at ?? 0) > recently)) : [];
  const flared = rows.some((r) => r.data.flare != null && !r.data.done);
  const shopper = active && !list.isPrivate ? shopperOf(active, me, partner) : active ? me : null;
  const progress = active ? runProgress(runRows, active.data) : null;
  return (
    <Card padded={false} className="relative" tone={active ? 'cove' : undefined}>
      <div className="flex items-center">
        <button
          type="button" className={cx('flex min-h-[4.75rem] min-w-0 flex-1 py-3 pl-4 text-left', large ? 'flex-col gap-1' : 'items-center gap-3')} data-card={list.id}
          onClick={() => nav.go(routes.list(list.id))}
        >
          <span aria-hidden="true" className="text-3xl leading-none">{data.emoji}</span>
          <span className={cx('min-w-0', large ? 'w-full' : 'flex-1')}>
            <span className="flex items-center gap-1.5 font-display text-lg leading-tight font-semibold text-ink">
              <span className={cx('min-w-0', large ? 'break-words' : 'truncate')}>{data.title}</span>
              {list.isPrivate && <Lock role="img" aria-label="Just you" className="size-4 shrink-0 text-ink-2" />}
              {flared && <Flag role="img" aria-label="Has a flare" className="size-4 shrink-0 fill-accent text-accent" />}
            </span>
            <span className="nums block text-sm font-bold text-ink-2">
              {shopper && progress ? <>{shopper.id === me.id ? 'You are' : `${shopper.name} is`} on a run · <span className="whitespace-nowrap">{progress.got} of {progress.total}</span></> : tally(list, rows)}
            </span>
          </span>
          <SyncWave pending={list.pending || rows.some((r) => r.pending)} />
          {!active && <PawDots ids={paws} />}
        </button>
        <Menu
          label={`Options for ${data.title}`} icon={<EllipsisVertical />}
          items={[
            !first && { label: 'Move up', icon: <ArrowUp />, onSelect: () => onMove(-1) },
            !last && { label: 'Move down', icon: <ArrowDown />, onSelect: () => onMove(1) },
            { label: 'List settings', icon: <Settings2 />, onSelect: () => nav.go(routes.settings(list.id)) },
            { label: 'Remove list', icon: <Trash2 />, danger: true, onSelect: onRemove },
          ]}
        />
      </div>
      {shopper && progress && <div className="px-4 pb-3"><WaveTrack progress={progress} shopper={shopper} size={36} /></div>}
    </Card>
  );
}

function TodayStrip() {
  const { act, today } = useListsApp();
  const nav = useNav();
  const due = useTodayRows();
  // A ticked row stays, struck through, for a breath: the same forgiving undo as on the list.
  const [done, setDone] = useState<ReadonlyMap<string, { row: Row; list: ListRowData; at: number; undo(): void }>>(new Map());
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);
  // Each goes back to the very place it was ticked in, so nothing moves under the next tap.
  const rows: { row: Row; list: ListRowData }[] = due.filter((d) => !done.has(d.row.id));
  for (const d of [...done.values()].sort((a, b) => a.at - b.at)) rows.splice(d.at, 0, d);
  if (rows.length === 0) return null;
  const toggle = (row: Row, list: ListRowData): void => {
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setDone(new Map()), SETTLE_MS + 1500);
    const was = done.get(row.id);
    if (was) {
      untickSound();
      was.undo();
      setDone((m) => new Map([...m].filter(([k]) => k !== row.id)));
      return;
    }
    tickSound();
    const { undo } = act.complete(list, row);
    setDone((m) => new Map(m).set(row.id, { row, list, at: rows.findIndex((r) => r.row.id === row.id), undo }));
  };
  const shown = rows.slice(0, 3);
  return (
    <section aria-labelledby="us-lists-today" className="mb-5">
      <BlockHead id="us-lists-today" emoji="🌤️" count={due.length || undefined}>For today</BlockHead>
      <Card padded={false} className="divide-y divide-line overflow-hidden">
        {shown.map(({ row, list }) => {
          const label = row.data.due ? dueLabel(row.data.due, today) : null;
          return (
            <ItemRow
              key={row.id} row={row} checked={done.has(row.id)} onToggle={() => toggle(row, list)} onMore={() => nav.go(routes.item(list.id, row.id))}
              onRemove={() => toast(`${nice(row.data.title)} removed`, { action: { label: 'Undo', onClick: act.removeItem(row) } })}
              meta={label && (label.past || row.data.time) ? <span className="text-sm font-bold text-ink-2">{label.past ? label.text : row.data.time}</span> : null}
            />
          );
        })}
        {rows.length > 3 && (
          <div className="p-2"><Chip onClick={() => nav.go(routes.list(rows[3].list.id))}>+{count(rows.length - 3, 'more', 'more')}</Chip></div>
        )}
      </Card>
    </section>
  );
}
