// The viewer's own hand: fan, two rows or a sliding row; tap-tap first, drag as a shortcut, keyboard throughout.
import { memo, useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState, type FocusEvent, type JSX, type KeyboardEvent, type PointerEvent } from 'react';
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
/** A mouse sends its click right after letting go, some phones a little later. */
const CLICK_WAIT_MS = 350;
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
  /** Sliding hand: where the card lies in the hand's own box, because the sliding part would cut it off. */
  home: { x: number; y: number } | null;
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
  tilt: number;
  glide: boolean;
  snap: boolean;
  /** Its picture is drawn outside the sliding part while it is dragged. */
  away: boolean;
  onTap(c: CardId): void;
  onFocusCard(i: number, c: CardId): void;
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
      data-tc-tilt={p.tilt || undefined}
      style={{ transform: p.transform, zIndex: p.z, scrollMarginLeft: 12, opacity: p.away ? 0 : undefined }}
      onFocus={() => p.onFocusCard(p.index, id)}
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
  const [box, width, measured] = useBoxWidth<HTMLDivElement>(336);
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

  // `next` is the hand with one card more: its last place is where a drawn card lands.
  const { layout, next } = useMemo(
    () => {
      const of = (count: number) =>
        layoutHand({
          n: count, width, card: cardW, height: cardH, minStrip: strip, overflow: p.overflow, groups: groupSizes, mirrored: style.leftHanded, flat: reduced,
        });
      return { layout: of(n), next: of(n + 1) };
    },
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
  const letClicksThrough = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const scroller = useRef<HTMLDivElement | null>(null);
  const [held, setHeld] = useState<Drag | null>(null);
  const drag = held?.hand === handNow ? held : null;
  const draggable = style.drag && (!!p.onPlay || !!p.onReorder);

  // A finger can leave the glass anywhere, also after the card it pressed has gone, and then the hand never hears of it.
  // React handles its own events first, so a drag that did end on the hand is over before this runs.
  useEffect(() => {
    const lost = (e: globalThis.PointerEvent): void => {
      if (gesture.current?.pointerId !== e.pointerId) return;
      gesture.current = null;
      setHeld(null);
    };
    window.addEventListener('pointerup', lost);
    window.addEventListener('pointercancel', lost);
    return () => {
      window.removeEventListener('pointerup', lost);
      window.removeEventListener('pointercancel', lost);
      clearTimeout(letClicksThrough.current);
    };
  }, []);

  const onPointerDown = (e: PointerEvent<HTMLDivElement>): void => {
    swallowClick.current = false;
    // A second finger stays out of a drag, but a new first one means that the old press is over, whatever became of it.
    if (gesture.current && !e.isPrimary) return;
    gesture.current = null;
    setHeld(null);
    if (!draggable || (e.pointerType === 'mouse' && e.button !== 0)) return;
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
    const sliding = layout.mode === 'scroll' ? scroller.current : null;
    // The sliding part reaches 12 px beyond the hand's padding and gives them back as its own.
    const home = sliding && { x: sliding.offsetLeft + 12 + slot.x - sliding.scrollLeft, y: sliding.offsetTop + HEADROOM + slot.y };
    setHeld({ hand: g.hand, index: g.index, kind: g.lock, dx, dy, target: g.target, home });
  };

  const endDrag = (e: PointerEvent<HTMLDivElement>, cancelled: boolean): void => {
    const g = gesture.current;
    if (!g || g.pointerId !== e.pointerId) return;
    gesture.current = null;
    setHeld(null);
    clearTimeout(letClicksThrough.current);
    letClicksThrough.current = setTimeout(() => {
      swallowClick.current = false;
    }, CLICK_WAIT_MS);
    if (cancelled || g.hand !== handNow) return;
    const card = shown[g.index];
    if (g.lock === 'play' && card !== undefined && g.y - e.clientY >= PLAY_DISTANCE && canPlay(card)) p.onPlay!(card);
    if (g.lock === 'sort') move(g.index, g.target);
  };

  // ---- keyboard ------------------------------------------------------------------------------------------

  // When the focused card is played, the focus would fall to the top of the page. Its neighbour takes it instead.
  const focused = useRef<CardId | null>(null);
  const [focus, setFocus] = useState(0);
  const onFocusCard = useCallback((i: number, c: CardId) => {
    focused.current = c;
    setFocus(i);
  }, []);
  const tabStop = Math.min(focus, Math.max(0, n - 1));

  const onBlur = (e: FocusEvent<HTMLDivElement>): void => {
    // A card in flight is hidden, and hidden elements lose the focus: that is not the member leaving.
    if (e.relatedTarget === null && e.target.closest('[data-tc-away]')) return;
    if (!e.currentTarget.contains(e.relatedTarget)) focused.current = null;
  };
  useLayoutEffect(() => {
    if (focused.current === null || shown.includes(focused.current)) return;
    focused.current = null;
    const now = document.activeElement;
    if (now && now !== document.body && now.isConnected) return;
    stage.current?.querySelector<HTMLElement>(`[data-hand-index="${tabStop}"] button`)?.focus({ preventScroll: true });
  });

  const onKeyDown = (e: KeyboardEvent<HTMLDivElement>): void => {
    swallowClick.current = false;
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
    // Shown once per phone, so not for a hand that only seems too big until its width is known.
    if (!measured || !scrolls || getPref(HINT_PREF, false)) return;
    setPref(HINT_PREF, true);
    setHint(true);
  }, [measured, scrolls]);

  const nextSlot = next.slots[n]!;
  // Never beyond the hand itself: that would widen the page, or the sliding part.
  const land = { ...nextSlot, x: Math.min(nextSlot.x, layout.contentWidth - cardW) };

  // A card that arrives in a sliding hand may lie outside the window: slide it into view.
  const before = useRef(shown);
  useEffect(() => {
    const was = before.current;
    before.current = shown;
    const el = scroller.current;
    const at = was.length > 0 ? shown.findIndex((c) => !was.includes(c)) : -1;
    const slot = layout.slots[at];
    if (!scrolls || !el || !slot) return;
    if (slot.x < el.scrollLeft || slot.x + cardW > el.scrollLeft + width) {
      el.scrollTo({ left: slot.x - (width - cardW) / 2, behavior: reduced ? 'auto' : 'smooth' });
    }
  }, [shown, scrolls, layout, cardW, width, reduced]);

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
          ref={scroller}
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
            onBlur={onBlur}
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
                tilt={drag?.index === i ? 0 : layout.slots[place(i)]!.rotate}
                glide={glide && drag?.index !== i}
                snap={scrolls}
                away={drag?.index === i && drag.home !== null}
                onTap={tapCard}
                onFocusCard={onFocusCard}
              />
            ))}
            {layout.brackets.map((b, i) => (
              <span
                key={i}
                aria-hidden="true"
                data-hand-bracket={b.side}
                className={cx('pointer-events-none absolute h-1.5 border-2 border-primary', b.side === 'above' ? 'rounded-t-md border-b-0' : 'rounded-b-md border-t-0')}
                style={{ left: b.x + 2, top: HEADROOM + b.y - 2, width: Math.max(8, b.width - 4), zIndex: 190 }}
              />
            ))}
            <span
              aria-hidden="true"
              data-tc-land=""
              data-tc-tilt={land.rotate || undefined}
              className="pointer-events-none absolute left-0 top-0"
              style={{ width: cardW, height: cardH, transform: `translate(${land.x}px, ${HEADROOM + land.y}px)` }}
            />
          </div>
        </div>
        {drag?.home && (
          <div
            aria-hidden="true"
            data-hand-held=""
            className="pointer-events-none absolute left-0 top-0"
            style={{ zIndex: 200, transform: `translate(${drag.home.x + drag.dx}px, ${drag.home.y + drag.dy - FINGER_OFFSET}px)` }}
          >
            <CardView quiet id={shown[drag.index]!} size={cardW} />
          </div>
        )}
        {hint && scrolls && <p className="pt-1 text-center text-sm text-ink-2">{TEXT.scrollHint}</p>}
      </div>
    </StyleScope>
  );
}
