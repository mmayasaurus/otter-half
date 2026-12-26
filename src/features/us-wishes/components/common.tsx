// Small pieces several screens share.
import { useEffect, useRef, useState, useSyncExternalStore, type ReactElement, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, ArrowUpToLine, ImagePlus, X } from 'lucide-react';
import { DndContext, PointerSensor, closestCenter, useSensor, useSensors, type DragEndEvent, type Modifier } from '@dnd-kit/core';
import { SortableContext, useSortable, verticalListSortingStrategy } from '@dnd-kit/sortable';
import { AnimatePresence, motion } from 'motion/react';
import { haptics, useReducedMotion } from '@/core/fx';
import { useNav } from '@/core/nav';
import { blobs, useConnection } from '@/core/sdk';
import { Button, EmptyState, IconButton, OtterAvatar, Screen, TextField, cx, toast, type MenuItem } from '@/core/ui';
import { isLocalDay } from '@/kits/us-plan-kit';
import { UNDO_MS } from '../constants';
import { COPY } from '../copy';
import { useWishesApp } from '../hooks';
import type { LocalDay } from '../types';

// ── saying things out loud ───────────────────────────────────────────────────────────────────────────────

let said = '';
const hearers = new Set<() => void>();
export function announce(text: string): void {
  said = said === text ? `${text}\u00a0` : text;
  hearers.forEach((fn) => fn());
}
export function LiveRegion(): ReactElement {
  const text = useSyncExternalStore((fn) => (hearers.add(fn), () => void hearers.delete(fn)), () => said);
  useEffect(() => () => void (said = ''), []);
  return <div role="status" aria-live="polite" className="sr-only">{text}</div>;
}

export const undoToast = (message: string, undo: () => void): void => void toast(message, { duration: UNDO_MS, action: { label: 'Undo', onClick: undo } });

export function Redirect({ to }: { to: string }): null {
  const { go } = useNav();
  useEffect(() => go(to, { replace: true }), [go, to]);
  return null;
}

/** An address that leads nowhere any more. */
export function Gone({ to, label }: { to: string; label: string }): ReactElement {
  const { go } = useNav();
  const { me } = useWishesApp();
  return (
    <Screen title="Wishes">
      <EmptyState icon={<OtterAvatar look={me.otter} mood="calm" size={96} />} title={COPY.gone.title} body={COPY.gone.body} action={<Button onClick={() => go(to, { replace: true })}>{label}</Button>} />
    </Screen>
  );
}

export const LinkButton = ({ children, onClick, className }: { children: ReactNode; onClick(): void; className?: string }): ReactElement => (
  <button type="button" onClick={onClick} className={cx('min-h-11 rounded-control px-2 text-sm font-bold text-tone underline decoration-2 underline-offset-4 active:opacity-70', className)}>{children}</button>
);

// ── stars as marks ───────────────────────────────────────────────────────────────────────────────────────

export const STAR = 'M12 1.6c.9 5.2 3.6 8.4 10 10.4-6.400 2-9.100 5.200-10 10.400-.9-5.200-3.600-8.400-10-10.400 6.400-2 9.100-5.200 10-10.400Z';
export function StarShape({ size, color, lit, className }: { size: number; color: string; /** in the night sky: a cream rim, so every member colour shows */ lit?: boolean; className?: string }): ReactElement {
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true" className={className}>
      <path d={STAR} fill={color} stroke={lit ? '#fff4d6' : 'var(--oh-ink)'} strokeOpacity={lit ? 1 : 0.35} strokeWidth={lit ? 1.4 : 0.8} strokeLinejoin="round" />
    </svg>
  );
}
/** One star for one of us, two for both. Never by colour alone. */
export function WantMarks({ wants }: { wants: Record<string, number> }): ReactElement | null {
  const { me, partner, name } = useWishesApp();
  const mine = wants[me.id] !== undefined;
  const theirs = partner !== null && wants[partner.id] !== undefined;
  if (!mine && !theirs) return null;
  const label = mine && theirs ? COPY.both(name) : mine ? 'You want this' : `${name} wants this`;
  return (
    <span role="img" aria-label={label} data-marks={mine && theirs ? 2 : 1} className="flex shrink-0 items-center">
      {mine && <StarShape size={20} color={me.color} />}
      {theirs && partner && <StarShape size={20} color={partner.color} className={mine ? 'usw-second -ml-2 mt-2' : ''} />}
    </span>
  );
}

// ── moving rows ──────────────────────────────────────────────────────────────────────────────────────────

export function moveItems(index: number, count: number, move: (to: number) => void): (MenuItem | false)[] {
  const to = (i: number) => () => {
    move(i);
    announce(`Moved to ${i + 1} of ${count}`);
  };
  return [
    index > 0 && { label: 'Move up', icon: ArrowUp, onSelect: to(index - 1) },
    index < count - 1 && { label: 'Move down', icon: ArrowDown, onSelect: to(index + 1) },
    index > 1 && { label: 'Move to top', icon: ArrowUpToLine, onSelect: to(0) },
  ];
}

const upAndDown: Modifier = ({ transform }) => ({ ...transform, x: 0 });
// The row menu moves things by keyboard and screen reader and says where they went, so the library stays quiet.
const QUIET = {
  screenReaderInstructions: { draggable: '' },
  announcements: { onDragStart: () => undefined, onDragOver: () => undefined, onDragEnd: () => undefined, onDragCancel: () => undefined },
};
export function SortableList<R extends { id: string }>({ rows, onMove, render, label }: {
  rows: readonly R[];
  /** without it the list cannot be reordered (a filter is on) */
  onMove?(id: string, index: number): void;
  render(row: R, index: number, grip: ReactNode): ReactNode;
  label: string;
}): ReactElement {
  const sensors = useSensors(useSensor(PointerSensor, { activationConstraint: { distance: 4 } }));
  const ids = rows.map((r) => r.id);
  const end = ({ active, over }: DragEndEvent): void => {
    const to = over ? ids.indexOf(String(over.id)) : -1;
    if (to < 0 || active.id === over?.id) return;
    haptics.light();
    onMove?.(String(active.id), to);
    announce(`Moved to ${to + 1} of ${ids.length}`);
  };
  return (
    <DndContext sensors={sensors} collisionDetection={closestCenter} modifiers={[upAndDown]} accessibility={QUIET} onDragStart={() => haptics.light()} onDragEnd={end}>
      <SortableContext items={ids} strategy={verticalListSortingStrategy}>
        <ul aria-label={label} className="flex flex-col gap-2">
          <AnimatePresence initial={false}>
            {rows.map((r, i) => <Slot key={r.id} id={r.id} fixed={!onMove}>{(grip) => render(r, i, grip)}</Slot>)}
          </AnimatePresence>
        </ul>
      </SortableContext>
    </DndContext>
  );
}
function Slot({ id, fixed, children }: { id: string; fixed: boolean; children(grip: ReactNode): ReactNode }): ReactElement {
  const { setNodeRef, listeners, transform, transition, isDragging } = useSortable({ id, disabled: fixed });
  const reduced = useReducedMotion();
  const grip = fixed ? null : (
    // The row's menu does the same by name; this one is for a finger or a mouse.
    <span aria-hidden="true" data-grip {...listeners} className="-mr-1 flex h-11 w-8 shrink-0 cursor-grab touch-none items-center justify-center text-ink-3 active:cursor-grabbing">
      <svg width="12" height="20" viewBox="0 0 12 20" fill="currentColor"><circle cx="3" cy="4" r="1.700" /><circle cx="9" cy="4" r="1.700" /><circle cx="3" cy="10" r="1.700" /><circle cx="9" cy="10" r="1.700" /><circle cx="3" cy="16" r="1.700" /><circle cx="9" cy="16" r="1.700" /></svg>
    </span>
  );
  return (
    <li ref={setNodeRef} data-row={id} style={{ transform: transform ? `translate3d(0, ${transform.y}px, 0)` : undefined, transition }} className={cx('relative', isDragging && 'z-10')}>
      <motion.div
        initial={reduced ? { opacity: 0 } : { opacity: 0, y: -18 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, transition: { duration: 0.12 } }} transition={{ duration: reduced ? 0.15 : 0.26 }}
        className={cx('rounded-card', isDragging && 'shadow-pop')}
      >
        {children(grip)}
      </motion.div>
    </li>
  );
}

// ── fields ───────────────────────────────────────────────────────────────────────────────────────────────

/** A day in the past or today. A half-typed date never reaches the form. */
export function DayField({ label, value, onChange }: { label: string; value: LocalDay; onChange(day: LocalDay): void }): ReactElement {
  const { today } = useWishesApp();
  return <TextField label={label} type="date" max={today} value={value} onChange={(v) => { if (isLocalDay(v)) onChange(v > today ? today : v); }} />;
}

/** What a form knows about its photo: one already up, one just picked, or none. */
export type PhotoChoice = { kind: 'none' } | { kind: 'kept'; id: string } | { kind: 'new'; file: File };
export function PhotoField({ label, value, onChange, error }: { label: string; value: PhotoChoice; onChange(p: PhotoChoice): void; error?: string }): ReactElement {
  const { online } = useConnection();
  const input = useRef<HTMLInputElement>(null);
  const file = value.kind === 'new' ? value.file : null;
  const [url, setUrl] = useState<string>();
  useEffect(() => {
    if (!file) return setUrl(undefined);
    const made = URL.createObjectURL(file);
    setUrl(made);
    return () => URL.revokeObjectURL(made);
  }, [file]);
  const src = value.kind === 'kept' ? blobs.url(value.id) : url;
  return (
    <div>
      <input ref={input} type="file" accept="image/*" aria-label={label} className="sr-only" tabIndex={-1} onChange={(e) => {
        const picked = e.target.files?.[0];
        e.target.value = '';
        if (picked) onChange({ kind: 'new', file: picked });
      }} />
      {value.kind !== 'none' ? (
        <div className="relative">
          {src && <img src={src} alt="The photo you picked" className="max-h-72 w-full rounded-card border border-line object-cover" />}
          <IconButton label="Take the photo off" icon={X} variant="solid" className="absolute top-2 right-2" onClick={() => onChange({ kind: 'none' })} />
        </div>
      ) : online ? (
        <button type="button" onClick={() => input.current?.click()} className="flex min-h-16 w-full items-center justify-center gap-2 rounded-card border-2 border-dashed border-line-strong/60 px-4 font-bold text-ink-2 active:scale-[0.99]">
          <ImagePlus aria-hidden="true" className="size-5" /> {label}
        </button>
      ) : <p className="rounded-card bg-surface-2 px-4 py-3 text-sm font-semibold text-ink-2">{COPY.photo.offline}</p>}
      {error && <p role="alert" className="mt-2 text-sm font-bold text-bad">{error}</p>}
    </div>
  );
}

export function Fold({ title, count, children }: { title: string; count: number; children: ReactNode }): ReactElement | null {
  if (count === 0) return null;
  return (
    <details className="group">
      <summary className="flex min-h-11 cursor-pointer list-none items-center gap-2 font-display text-lg font-semibold text-ink [&::-webkit-details-marker]:hidden">
        <span aria-hidden="true" className="text-ink-3 transition-transform group-open:rotate-90 motion-reduce:transition-none">▸</span>{title} <span className="nums text-ink-2">({count})</span>
      </summary>
      <div className="mt-2 flex flex-col gap-2">{children}</div>
    </details>
  );
}
