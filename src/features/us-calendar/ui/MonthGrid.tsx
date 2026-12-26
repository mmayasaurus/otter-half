// The month: 42 real buttons with dots, joined bars and corner marks (spec 3.2, 8, 9).
import { useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent, type PointerEvent, type ReactElement, type Ref } from 'react';
import { AnimatePresence, motion, useIsPresent } from 'motion/react';
import { useDroppable } from '@dnd-kit/core';
import { ChevronLeft, ChevronRight, Star } from 'lucide-react';
import { Chip, IconButton, Skeleton, cx } from '@/core/ui';
import { haptics, sfx, useReducedMotion } from '@/core/fx';
import { addDays, weekdayOf } from '@/kits/us-plan-kit';
import { FIRST_DAY, LAST_DAY, type LocalDay } from '../model';
import { cellLabel, clampDay, gridStart, layoutMonth, shiftMonth, type Cell, type Dot } from '../logic/month';
import { marksByDay, type DayMark } from '../logic/shelf';
import { monthTitle, weekdayName } from '../logic/time';
import { useCalendar, useOccs } from '../data/hooks';
import { BarPiece, OwnerMark } from './Marks';

const SWIPE_PX = 48;
const NO_MARKS: DayMark[] = [];
export const cellId = (day: LocalDay): string => `day:${day}`;

export interface MonthGridProps {
  /** any day of the month that is shown */
  month: LocalDay;
  selected: LocalDay | null;
  onMonth(day: LocalDay): void;
  onSelect(day: LocalDay): void;
  /** a day was chosen with a finger, not with the arrow keys */
  onPicked?(): void;
  /** the selected day was tapped again */
  onAdd?(day: LocalDay): void;
  /** the cell a dragged idea hovers over */
  hovered?: LocalDay | null;
  /** days before this one cannot be picked */
  min?: LocalDay;
  /** a second grid on the same screen (the day picker) must not take part in dragging */
  picker?: boolean;
}

export function MonthGrid(p: MonthGridProps): ReactElement {
  const { month, selected, onMonth, onSelect } = p;
  const { today, profile, loading } = useCalendar();
  const reduced = useReducedMotion();
  const [direction, setDirection] = useState(1);
  const root = useRef<HTMLDivElement>(null);
  const refocus = useRef(false);

  const move = useCallback((by: number): void => {
    const next = shiftMonth(month, by);
    if (next.slice(0, 7) === month.slice(0, 7)) return;
    setDirection(by > 0 ? 1 : -1);
    sfx.play('slide', { volume: 0.4 });
    onMonth(next);
  }, [month, onMonth]);

  const choose = (day: LocalDay): void => {
    if (p.min && day < p.min) return;
    haptics.tap();
    if (day === selected && p.onAdd) return p.onAdd(day);
    if (day.slice(0, 7) !== month.slice(0, 7)) setDirection(day > month ? 1 : -1);
    onSelect(day);
    p.onPicked?.();
  };

  const onKeyDown = (e: KeyboardEvent): void => {
    const at = selected ?? month;
    const steps: Record<string, LocalDay> = {
      ArrowLeft: addDays(at, -1), ArrowRight: addDays(at, 1), ArrowUp: addDays(at, -7), ArrowDown: addDays(at, 7),
      PageUp: shiftMonth(at, -1), PageDown: shiftMonth(at, 1),
    };
    const next = steps[e.key];
    if (!next) return;
    e.preventDefault();
    refocus.current = true;
    const day = clampDay(next);
    if (day.slice(0, 7) !== month.slice(0, 7)) setDirection(day > month ? 1 : -1);
    onSelect(day);
  };
  useEffect(() => {
    if (!refocus.current) return;
    refocus.current = false;
    const cells = root.current?.querySelectorAll<HTMLElement>(`[data-day="${selected}"]`);
    cells?.[cells.length - 1]?.focus();
  }, [selected]);

  // A sideways swipe turns the page; the tap that would follow it is swallowed.
  const from = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);
  const onPointerDown = (e: PointerEvent): void => {
    swiped.current = false;
    from.current = { x: e.clientX, y: e.clientY };
  };
  const onPointerUp = (e: PointerEvent): void => {
    const start = from.current;
    from.current = null;
    if (!start) return;
    const dx = e.clientX - start.x;
    if (Math.abs(dx) <= SWIPE_PX || Math.abs(dx) <= Math.abs(e.clientY - start.y)) return;
    swiped.current = true;
    move(dx < 0 ? 1 : -1);
  };

  const away = month.slice(0, 7) !== today.slice(0, 7) || (selected !== null && selected !== today);
  return (
    <div ref={root}>
      <div className="mb-1 flex min-h-11 items-center gap-1">
        <h2 className="min-w-0 flex-1 truncate pl-1 font-display text-xl" aria-live="polite">{monthTitle(month)}</h2>
        {away && !p.picker && (
          <Chip size="sm" onClick={() => {
            setDirection(today > month ? 1 : -1);
            onSelect(today);
          }}>Today</Chip>
        )}
        <IconButton label="Previous month" icon={<ChevronLeft />} variant="plain" disabled={month.slice(0, 7) <= FIRST_DAY.slice(0, 7)} onClick={() => move(-1)} />
        <IconButton label="Next month" icon={<ChevronRight />} variant="plain" disabled={month.slice(0, 7) >= LAST_DAY.slice(0, 7)} onClick={() => move(1)} />
      </div>
      <div className="mb-1 grid grid-cols-7" aria-hidden="true">
        {Array.from({ length: 7 }, (_, i) => {
          const name = weekdayName(i + profile.weekStartsOn);
          return <span key={name} className="text-center text-xs font-bold text-ink-2">{name.slice(0, 2)}</span>;
        })}
      </div>
      <div
        className="relative touch-pan-y overflow-hidden rounded-card border border-line bg-surface"
        onPointerDown={onPointerDown} onPointerUp={onPointerUp} onPointerCancel={() => { from.current = null; }} onKeyDown={onKeyDown}
        onClickCapture={(e) => {
          if (!swiped.current) return;
          swiped.current = false;
          e.stopPropagation();
          e.preventDefault();
        }}
      >
        {loading ? <GridSkeleton /> : (
          <AnimatePresence initial={false} mode="popLayout" custom={direction}>
            <Page key={month.slice(0, 7)} {...p} month={month} choose={choose} reduced={reduced} direction={direction} />
          </AnimatePresence>
        )}
      </div>
    </div>
  );
}

function GridSkeleton(): ReactElement {
  return (
    <div className="grid grid-cols-7" aria-hidden="true">
      {Array.from({ length: 42 }, (_, i) => <div key={i} className="grid min-h-13 place-items-center"><Skeleton className="size-6 rounded-pill" /></div>)}
    </div>
  );
}

const slide = {
  enter: (d: number) => ({ x: `${d * 33}%`, opacity: 0 }),
  rest: { x: '0%', opacity: 1 },
  leave: (d: number) => ({ x: `${d * -33}%`, opacity: 0 }),
};
const fade = { enter: { opacity: 0 }, rest: { opacity: 1 }, leave: { opacity: 0 } };

function Page({ month, selected, choose, reduced, direction, hovered, min, picker, ref }: MonthGridProps & {
  choose(day: LocalDay): void; reduced: boolean; direction: number; ref?: Ref<HTMLDivElement>;
}): ReactElement {
  const { today, profile, marks } = useCalendar();
  const present = useIsPresent();
  const start = gridStart(month, profile.weekStartsOn);
  const end = addDays(start, 41);
  const occs = useOccs(start, end);
  const cells = useMemo(() => layoutMonth(occs, start), [occs, start]);
  const byDay = useMemo(() => marksByDay(marks(start, end)), [marks, start, end]);
  // Dots that were not here when the page opened arrive with a little motion.
  const known = useRef<ReadonlySet<string> | null>(null);
  const before = known.current;
  useEffect(() => {
    known.current = new Set(occs.map((o) => o.key));
  }, [occs]);

  const focusDay = selected && selected >= start && selected <= end ? selected : today >= start && today <= end ? today : `${month.slice(0, 7)}-01`;
  return (
    <motion.div
      ref={ref} role="grid" aria-label={monthTitle(month)} inert={!present} className="w-full"
      variants={reduced ? fade : slide} custom={direction} initial="enter" animate="rest" exit="leave" transition={{ duration: reduced ? 0.15 : 0.18, ease: 'easeOut' }}
    >
      {Array.from({ length: 6 }, (_, row) => (
        <div key={row} role="row" className={cx('grid grid-cols-7', row > 0 && 'border-t border-line')}>
          {cells.slice(row * 7, row * 7 + 7).map((cell) => (
            <DayCell
              key={cell.day} cell={cell} marks={byDay.get(cell.day) ?? NO_MARKS} outside={cell.day.slice(0, 7) !== month.slice(0, 7)}
              today={cell.day === today} selected={cell.day === selected} tabbable={cell.day === focusDay} glowing={hovered === cell.day}
              disabled={min !== undefined && cell.day < min} known={before} reduced={reduced} droppable={!picker && present} onPick={choose}
            />
          ))}
        </div>
      ))}
    </motion.div>
  );
}

function DayCell({ cell, marks, outside, today, selected, tabbable, glowing, disabled, known, reduced, droppable, onPick }: {
  cell: Cell; marks: readonly DayMark[]; outside: boolean; today: boolean; selected: boolean; tabbable: boolean; glowing: boolean; disabled: boolean;
  known: ReadonlySet<string> | null; reduced: boolean; droppable: boolean; onPick(day: LocalDay): void;
}): ReactElement {
  const { setNodeRef } = useDroppable({ id: droppable ? cellId(cell.day) : `off:${cell.day}`, disabled: !droppable });
  const star = marks.some((m) => m.kind === 'date');
  const milestone = marks.some((m) => m.kind === 'milestone');
  const weekend = [0, 6].includes(weekdayOf(cell.day));
  return (
    <div role="gridcell" aria-selected={selected} ref={setNodeRef} className="@container min-w-0">
      <button
        type="button" data-day={cell.day} tabIndex={tabbable ? 0 : -1} disabled={disabled} onClick={() => onPick(cell.day)}
        aria-label={cellLabel(cell, marks, { selected, today })}
        className={cx(
          'relative flex min-h-13 w-full flex-col items-stretch pt-0.75 pb-0.75 transition-[background-color,box-shadow] duration-150 focus-visible:z-2',
          weekend && !glowing && 'bg-surface-2/45', disabled && 'opacity-40',
          glowing && 'z-2 rounded-control bg-primary-soft shadow-[inset_0_0_0_2px_var(--oh-primary),0_0_14px_var(--oh-primary)]',
        )}
      >
        <span
          className={cx(
            'nums relative mx-auto grid h-6 min-w-6 place-items-center rounded-pill px-1 text-sm leading-none',
            today ? 'us-cal-breathe bg-primary font-bold text-primary-ink' : outside ? 'text-ink-3' : 'text-ink',
            selected && (today ? 'ring-2 ring-primary ring-offset-2 ring-offset-surface' : 'font-bold ring-2 ring-primary'),
          )}
        >
          {Number(cell.day.slice(8))}
        </span>
        {star && <Star aria-hidden="true" className="absolute top-0.5 right-0.5 size-3 fill-accent text-ink" strokeWidth={1.2} />}
        {milestone && <span aria-hidden="true" className={cx('absolute top-0 text-[0.7rem] leading-none text-together', star ? 'left-0.5' : 'right-0.5')}>✦</span>}
        <span className={cx('mt-0.5 flex h-2.5 items-center justify-center gap-0.5 @max-[2.4rem]:hidden', outside && 'opacity-60')} aria-hidden="true">
          {cell.dots.map((d) => <NewDot key={d.key} dot={d} fresh={known !== null && !known.has(d.key)} reduced={reduced} />)}
          {cell.more > 0 && <span className="nums text-[0.65rem] leading-none font-bold text-ink-2">+{cell.more}</span>}
        </span>
        {cell.count > 0 && <span className="nums hidden text-center text-xs font-bold text-ink-2 @max-[2.4rem]:block" aria-hidden="true">{cell.count}</span>}
        <span className={cx('mt-auto flex flex-col gap-0.5', outside && 'opacity-60')}>
          {cell.bars.map((b, lane) => <BarPiece key={lane} bar={b} />)}
        </span>
      </button>
    </div>
  );
}

/** Mine drops in with a squash; one that arrives from my partner fades in inside a single ripple. */
function NewDot({ dot, fresh, reduced }: { dot: Dot; fresh: boolean; reduced: boolean }): ReactElement {
  const mark = <OwnerMark who={dot.who} wrapped={dot.wrapped} />;
  // Only the first render decides: the dot must not play again when the grid renders a second time.
  const [entrance] = useState(() => (!fresh ? null : reduced ? 'fade' : dot.pending ? 'drop' : 'ripple'));
  if (!entrance) return mark;
  if (entrance === 'fade') return <motion.span className="inline-flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.15 }}>{mark}</motion.span>;
  if (entrance === 'drop') {
    return (
      <motion.span className="inline-flex origin-bottom" initial={{ y: -22, opacity: 0 }} animate={{ y: 0, opacity: 1, scaleX: [1, 1, 1.45, 1], scaleY: [1, 1, 0.6, 1] }} transition={{ duration: 0.42, times: [0, 0.6, 0.78, 1] }}>
        {mark}
      </motion.span>
    );
  }
  return (
    <span className="relative inline-flex">
      <motion.span className="inline-flex" initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.5 }}>{mark}</motion.span>
      <motion.span className="absolute inset-0 rounded-pill border-2 border-primary" initial={{ scale: 0.8, opacity: 0.8 }} animate={{ scale: 3.2, opacity: 0 }} transition={{ duration: 0.9, ease: 'easeOut' }} />
    </span>
  );
}
