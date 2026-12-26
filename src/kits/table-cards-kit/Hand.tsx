// The viewer's own hand: fan, two rows or a sliding row; tap-tap first, drag as a shortcut, keyboard throughout.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type JSX, type KeyboardEvent, type PointerEvent } from 'react';
import { ArrowDownUp, ChevronLeft, ChevronRight } from 'lucide-react';
import { haptics, useReducedMotion } from '@/core/fx';
import { getPref, setPref } from '@/core/prefs';
import { Button, IconButton, cx } from '@/core/ui';
import { CardView } from './PlayingCard';
import { animate } from './animate';
import { heightOf, minStrip, widthOf } from './geometry';
import { layoutHand, nearestSlot } from './handLayout';
import { sortHand } from './sort';
import { StyleScope, useCardStyle } from './style';
import { TEXT } from './text';
import { useBoxWidth } from './useBoxWidth';
import { HIDDEN, type CardId, type SortBy, type SortMode } from './types';

export interface HandProps {
  /** Display order, left to right. */
  cards: CardId[];
  /** Lifted cards (controlled). */
  selected?: CardId[];
  /** If given, every other card is dimmed. */
  playable?: CardId[];
  onTap?(c: CardId): void;
  /** Second tap on a lifted card, or drag-up. */
  onPlay?(c: CardId): void;
  /** Enables drag-to-reorder, the nudge buttons and the sort button's effect. */
  onReorder?(cards: CardId[]): void;
  sortButton?: boolean;
  /** Meld groups shown first, bracketed. */
  groups?: CardId[][];
  /** Several cards may be lifted; a second tap lowers instead of playing. */
  multi?: boolean;
  /** Not my turn, or animating: cards can be lifted and arranged, not played. */
  disabled?: boolean;
  /** Shows the 'new' mark. */
  newest?: CardId | null;
  size?: 'md' | 'lg';
  /** Default 'rows'. */
  overflow?: 'rows' | 'scroll';
  /** What the sort button shows and applies. */
  sortMode?: SortMode;
  aceHigh?: boolean;
  /** If absent: onReorder(sortHand(cards, by)). */
  onSort?(by: SortBy): void;
  /** Animator zone name, default 'hand'. */
  zone?: string;
  /** Accessible name, default "Your hand". */
  label?: string;
}

/** Room above the cards for a lifted one. */
const HEADROOM = 26;
const TAP_SLOP = 10;
const PLAY_DISTANCE = 48;
const FINGER_OFFSET = 24;
const GLIDE_MS = 180;
const HINT_PREF = 'table-cards.hint.scroll';

interface Drag {
  /** The hand it started in. When cards come or go under the finger, the drag lets go. */
  hand: string;
  index: number;
  kind: 'play' | 'sort';
  dx: number;
  dy: number;
  /** Where the card would land (sort only). */
  target: number;
}

interface Gesture {
  pointerId: number;
  hand: string;
  index: number;
  x: number;
  y: number;
  lock: 'play' | 'sort' | 'none' | null;
  target: number;
}

const HandCard = memo(function HandCard(p: {
  id: CardId;
  index: number;
  transform: string;
  z: number;
  width: number;
  strip: number;
  selected: boolean;
  dimmed: boolean;
  isNew: boolean;
  tabIndex: number;
  glide: boolean;
  snap: boolean;
  onTap(c: CardId): void;
  onFocusCard(i: number): void;
}) {
  const box = useRef<HTMLDivElement | null>(null);
  const moving = useRef<Animation | null>(null);
  const last = useRef<string | null>(null);

  // Cards glide to a new place from wherever they are now. (A CSS transition would not survive the reordering
  // of the elements, and the elements are in reading order for screen readers.)
  useLayoutEffect(() => {
    const el = box.current;
    const before = last.current;
    last.current = p.transform;
    if (!el || before === null || before === p.transform) return;
    const from = moving.current?.playState === 'running' ? getComputedStyle(el).transform : before;
    moving.current?.cancel();
    moving.current = p.glide ? animate(el, { transform: [from, p.transform] }, { duration: GLIDE_MS, easing: 'cubic-bezier(.22,1,.36,1)' }) : null;
  }, [p.transform, p.glide]);

  const { onTap, id } = p;
  const tap = useCallback(() => onTap(id), [onTap, id]);
  return (
    <div
      ref={box}
      className={cx('absolute left-0 top-0', p.snap && 'snap-start')}
      data-hand-index={p.index}
      style={{ transform: p.transform, zIndex: p.z, scrollMarginLeft: 12 }}
      onFocus={() => p.onFocusCard(p.index)}
    >
      <CardView id={id} size={p.width} selected={p.selected} dimmed={p.dimmed} mark={p.isNew ? 'new' : undefined} markStrip={p.strip} tabIndex={p.tabIndex} onTap={tap} />
    </div>
  );
});

/** A callback that never changes identity but always sees the latest props. */
function useLatest<A extends unknown[]>(fn: (...args: A) => void): (...args: A) => void {
  const ref = useRef(fn);
  useLayoutEffect(() => {
    ref.current = fn;
  });
  return useCallback((...args: A) => ref.current(...args), []);
}

export function Hand(p: HandProps): JSX.Element {
  const style = useCardStyle();
  const reduced = useReducedMotion();
  const [box, width] = useBoxWidth<HTMLDivElement>(336);
  const stage = useRef<HTMLDivElement | null>(null);

  const size = p.size ?? 'md';
  const cardW = widthOf(size);
  const cardH = heightOf(cardW);
  const strip = minStrip(size, style.largeIndex);
  const selected = p.selected ?? [];

  // Groups first, then everything else in the caller's order.
  const { shown, loose, groupSizes } = useMemo(() => {
    const groups = (p.groups ?? []).map((g) => g.filter((c) => p.cards.includes(c))).filter((g) => g.length > 0);
    const flat = groups.flat();
    return { shown: [...flat, ...p.cards.filter((c) => !flat.includes(c))], loose: flat.length, groupSizes: groups.map((g) => g.length) };
  }, [p.groups, p.cards]);
  const n = shown.length;
  const handNow = shown.join();

  const layout = useMemo(
    () =>
      layoutHand({
        n, width, card: cardW, height: cardH, minStrip: strip, overflow: p.overflow, groups: groupSizes, mirrored: style.leftHanded, flat: reduced,
      }),
    [n, width, cardW, cardH, strip, p.overflow, groupSizes, style.leftHanded, reduced],
  );

  // A change of width moves cards at once; everything else glides.
  const settledWidth = useRef<number | null>(null);
  const glide = !reduced && settledWidth.current === width;
  useEffect(() => {
    settledWidth.current = width;
  }, [width]);

  const canPlay = (c: CardId): boolean => !!p.onPlay && !p.disabled && (!p.playable || p.playable.includes(c));

  const tapCard = useLatest((c: CardId) => {
    const lifted = selected.includes(c);
    if (lifted && !p.multi && canPlay(c)) {
      p.onPlay!(c);
      return;
    }
    if (!lifted && p.onTap) haptics.tap();
    p.onTap?.(c);
  });

  // ---- arranging -----------------------------------------------------------------------------------------

  const move = (from: number, to: number): void => {
    if (!p.onReorder || from === to || from < loose || to < loose || to >= n) return;
    const next = [...shown];
    const [card] = next.splice(from, 1);
    next.splice(to, 0, card!);
    p.onReorder(next);
  };

  const [ownSort, setOwnSort] = useState<SortMode>('manual');
  const nextSort: SortBy = (p.sortMode ?? ownSort) !== 'suit' ? 'suit' : 'rank';
  const sort = (): void => {
    setOwnSort(nextSort);
    haptics.tap();
    if (p.onSort) p.onSort(nextSort);
    else p.onReorder?.(sortHand(p.cards, nextSort, { aceHigh: p.aceHigh }));
  };

  // ---- dragging ------------------------------------------------------------------------------------------

  const gesture = useRef<Gesture | null>(null);
  const swallowClick = useRef(false);
  const [held, setHeld] = useState<Drag | null>(null);
  const drag = held?.hand === handNow ? held : null;
  const draggable = style.drag && (!!p.onPlay || !!p.onReorder);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    swallowClick.current = false;
    if (!draggable || gesture.current || (e.pointerType === 'mouse' && e.button !== 0)) return;
    const holder = (e.target as Element).closest<HTMLElement>('[data-hand-index]');
    if (!holder) return;
    const index = Number(holder.dataset.handIndex);
    gesture.current = { pointerId: e.pointerId, hand: handNow, index, x: e.clientX, y: e.clientY, lock: null, target: index };
  };

  const onPointerMove = (e: PointerEvent<HTMLDivElement>): void => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId || g.hand !== handNow) return;
    const dx = e.clientX - g.x;
    const dy = e.clientY - g.y;
    if (g.lock === null) {
      if (Math.hypot(dx, dy) < TAP_SLOP) return;
      swallowClick.current = true;
      const sideways = Math.abs(dx) > Math.abs(dy);
      if (!sideways && dy < 0 && p.onPlay) g.lock = 'play';
      else if (sideways && p.onReorder && layout.mode !== 'scroll' && g.index >= loose && n - loose > 1) g.lock = 'sort';
      else g.lock = 'none';
      if (g.lock !== 'none') {
        e.currentTarget.setPointerCapture?.(e.pointerId);
        haptics.tap();
      }
    }
    if (g.lock === 'none') return;
    const slot = layout.slots[g.index];
    if (!slot) return;
    if (g.lock === 'sort') g.target = nearestSlot(layout, slot.x + dx, slot.y + dy, loose, n - 1);
    setHeld({ hand: g.hand, index: g.index, kind: g.lock, dx, dy, target: g.target });
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>, cancelled: boolean): void => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gesture.current = null;
    setHeld(null);
    if (cancelled || g.hand !== handNow) return;
    const card = shown[g.index];
    if (g.lock === 'play' && card !== undefined && g.y - e.clientY >= PLAY_DISTANCE && canPlay(card)) p.onPlay!(card);
    if (g.lock === 'sort') move(g.index, g.target);
  };

  // ---- keyboard ------------------------------------------------------------------------------------------

  const [focus, setFocus] = useState(0);
  const tabStop = Math.min(focus, Math.max(0, n - 1));
  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    const step = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    const to = e.key === 'Home' ? 0 : e.key === 'End' ? n - 1 : step !== 0 ? tabStop + step : null;
    if (to === null || to < 0 || to >= n) return;
    e.preventDefault();
    if (e.altKey && step !== 0) {
      if (!p.onReorder || tabStop < loose || to < loose) return;
      move(tabStop, to);
      setFocus(to);
      return;
    }
    setFocus(to);
    stage.current?.querySelector<HTMLElement>(`[data-hand-index="${to}"] button`)?.focus();
  };

  // ---- drawing -------------------------------------------------------------------------------------------

  // While arranging, neighbours already stand where they would be after letting go.
  const place = (i: number): number => {
    if (drag?.kind !== 'sort') return i;
    const { index, target } = drag;
    if (i === index) return target;
    if (index < target && i > index && i <= target) return i - 1;
    if (index > target && i >= target && i < index) return i + 1;
    return i;
  };
  const transformOf = (i: number): string => {
    const s = layout.slots[place(i)]!;
    if (drag?.index !== i) return `translate(${s.x}px, ${HEADROOM + s.y}px) rotate(${s.rotate}deg)`;
    const home = layout.slots[i]!;
    const up = drag.kind === 'play' ? FINGER_OFFSET : 10;
    return `translate(${home.x + drag.dx}px, ${HEADROOM + home.y + drag.dy - up}px) rotate(0deg)`;
  };

  const scrolls = layout.mode === 'scroll';
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (!scrolls || getPref(HINT_PREF, false)) return;
    setPref(HINT_PREF, true);
    setHint(true);
  }, [scrolls]);

  const lastSlot = layout.slots[n - 1];
  const land = lastSlot
    ? { x: Math.min(lastSlot.x + (layout.strips[layout.strips.length - 1] || cardW + 6), Math.max(0, layout.contentWidth - cardW)), y: lastSlot.y }
    : { x: (width - cardW) / 2, y: 0 };

  const only = selected.length === 1 ? shown.indexOf(selected[0]!) : -1;
  const nudge = !!p.onReorder && only >= loose;
  const toolbar = p.sortButton || !!p.onReorder;
  const height = HEADROOM + Math.max(layout.contentHeight, cardH) + 6;
  const touchAction = scrolls ? 'pan-x' : draggable ? 'none' : 'manipulation';

  return (
    <StyleScope style={style}>
      <div ref={box} role="group" aria-label={TEXT.handName(p.label ?? TEXT.hand, n)} data-tc-zone={p.zone ?? 'hand'} data-tc-spread={cardW + 6} className="relative isolate w-full px-3">
        {toolbar && (
          <div className={cx('flex min-h-11 items-center gap-1', style.leftHanded ? 'justify-start' : 'flex-row-reverse justify-start')}>
            {p.sortButton && (
              <Button variant="secondary" size="sm" icon={ArrowDownUp} onClick={sort} disabled={n < 2}>
                {nextSort === 'suit' ? TEXT.sortSuits : TEXT.sortRanks}
              </Button>
            )}
            {nudge && (
              <div className="flex gap-1">
                <IconButton variant="soft" label={TEXT.moveLeft} icon={ChevronLeft} disabled={only <= loose} onClick={() => move(only, only - 1)} />
                <IconButton variant="soft" label={TEXT.moveRight} icon={ChevronRight} disabled={only >= n - 1} onClick={() => move(only, only + 1)} />
              </div>
            )}
          </div>
        )}
        <div
          className={cx(scrolls && 'scrollbar-none -mx-3 snap-x snap-proximity overflow-x-auto overflow-y-hidden px-3 tck-edges')}
          data-hand-scroll={scrolls ? '' : undefined}
        >
          <div
            ref={stage}
            className="relative"
            style={{ width: scrolls ? layout.contentWidth : undefined, height, touchAction }}
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={(e) => endDrag(e, false)}
            onPointerCancel={(e) => endDrag(e, true)}
            onKeyDown={onKeyDown}
            onClickCapture={(e) => {
              if (!swallowClick.current) return;
              swallowClick.current = false;
              e.preventDefault();
              e.stopPropagation();
            }}
          >
            {shown.map((c, i) => (
              <HandCard
                key={c === HIDDEN ? `hidden-${i}` : c}
                id={c}
                index={i}
                transform={transformOf(i)}
                z={drag?.index === i ? 200 : layout.slots[place(i)]!.z}
                width={cardW}
                strip={Math.min(cardW, layout.strips[layout.slots[i]!.row] || cardW)}
                selected={selected.includes(c)}
                dimmed={p.playable ? !p.playable.includes(c) : false}
                isNew={p.newest === c && c !== HIDDEN}
                tabIndex={i === tabStop ? 0 : -1}
                glide={glide && drag?.index !== i}
                snap={scrolls}
                onTap={tapCard}
                onFocusCard={setFocus}
              />
            ))}
            {layout.brackets.map((b, i) => (
              <span
                key={i}
                aria-hidden="true"
                className="pointer-events-none absolute h-1.5 rounded-b-md border-2 border-t-0 border-primary"
                style={{ left: b.x + 2, top: HEADROOM + b.y - 2, width: Math.max(8, b.width - 4), zIndex: 190 }}
              />
            ))}
            <span
              aria-hidden="true"
              data-tc-land=""
              className="pointer-events-none absolute left-0 top-0"
              style={{ width: cardW, height: cardH, transform: `translate(${land.x}px, ${HEADROOM + land.y}px)` }}
            />
          </div>
        </div>
        {hint && <p className="pt-1 text-center text-sm text-ink-2">{TEXT.scrollHint}</p>}
      </div>
    </StyleScope>
  );
}
