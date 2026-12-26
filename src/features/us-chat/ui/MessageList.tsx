// The scroller: a render window over the rows, steady while things are added above it, stuck to the bottom only
// when it was there, and the one place that knows which of their messages have really been on screen
// (spec 3.1, 4.1, 4.9).
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { ReactElement, ReactNode, Ref } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';
import { AT_BOTTOM_PX, PILL_FROM_PX } from '../model';
import { maxSeen } from '../logic/cursor';
import type { Row } from '../logic/rows';
import { around, atTail, grow, reanchor, tail } from '../logic/window';
import type { Win } from '../logic/window';
import { t } from '../content/copy';
import './chat.css';

export interface ListHandle {
  toBottom(): void;
  /** Scroll a loaded message to the middle. False when it is not in the list (yet). */
  show(id: string): boolean;
  atBottom(): boolean;
  onScreen(id: string): boolean;
}

interface Props {
  ref: Ref<ListHandle>;
  rows: Row[];
  render(row: Row): ReactNode;
  /** beginning card, loading and "needs a connection" rows */
  top: ReactNode;
  /** typing dots */
  bottom: ReactNode;
  /** first load finished and my place is known: the opening position is final shortly after */
  settled: boolean;
  /** the thread is what is in front of me (not the photo viewer) */
  active: boolean;
  onOpened(): void;
  onSeen(newest: string): void;
  onNearTop(): void;
  onAtBottom(): void;
  /** live messages that arrived below while I was reading further up */
  below: number;
  /** a late message that surfaced above */
  surfaced: string | null;
  onSurfaced(id: string): void;
  /** anything whose change means "look again whether older rows are needed" */
  pulse: unknown;
}

const NEAR_PX = 800;
const OPENING_GRACE_MS = 350;
/** Longest a smooth scroll may take. Whatever happened on the way, the list is where it was sent after this. */
const GLIDE_MS = 1000;
type Mode = 'opening' | 'bottom' | 'free';

export function MessageList({
  ref, rows, render, top, bottom, settled, active, onOpened, onSeen, onNearTop, onAtBottom, below, surfaced, onSurfaced, pulse,
}: Props): ReactElement {
  const reduced = useReducedMotion();
  const scroller = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  const keys = useMemo(() => rows.map((r) => r.key), [rows]);

  const [held, setHeld] = useState<{ keys: string[]; win: Win }>(() => ({ keys, win: tail(keys.length) }));
  let now = held;
  if (held.keys !== keys) {
    now = { keys, win: reanchor(held.win, held.keys, keys) };
    setHeld(now);
  }
  const { win } = now;

  const mode = useRef<Mode>('opening');
  const anchor = useRef<{ key: string; dy: number } | null>(null);
  const wanted = useRef<string | null>(null);
  /** the sizes the list was last put in place for */
  const stood = useRef({ full: 0, seen: 0 });
  /** the next jump is the opening position: no scrolling to watch */
  const cut = useRef(false);
  /** A smooth scroll on its way: to a row, or to the bottom (null). Nothing else may move the list meanwhile. */
  const glide = useRef<{ to: string | null; y: number; timer: ReturnType<typeof setTimeout> } | null>(null);
  const [far, setFar] = useState(false);
  const latest = useRef({ keys, win, onOpened, onSeen, onNearTop, onAtBottom, active, reduced, settled });
  latest.current = { keys, win, onOpened, onSeen, onNearTop, onAtBottom, active, reduced, settled };

  const rowOf = (key: string): HTMLElement | null => content.current?.querySelector<HTMLElement>(`[data-key="${CSS.escape(key)}"]`) ?? null;
  const topOf = (el: Element): number => {
    const s = scroller.current!;
    return el.getBoundingClientRect().top - s.getBoundingClientRect().top + s.scrollTop;
  };
  /** Where the list has to stand to show a row in the middle, or the bottom. */
  const goal = (to: string | null): number => {
    const s = scroller.current!;
    const end = Math.max(0, s.scrollHeight - s.clientHeight);
    const el = to === null ? null : rowOf(to);
    if (!el) return to === null ? end : s.scrollTop;
    return Math.min(end, Math.max(0, topOf(el) - Math.max(24, (s.clientHeight - el.offsetHeight) / 2)));
  };
  const start = useRef<(to: string | null) => void>(() => undefined);
  const move = useCallback((change: (w: Win, total: number) => Win) => {
    setHeld((h) => {
      const next = change(h.win, h.keys.length);
      return next.start === h.win.start && next.end === h.win.end ? h : { ...h, win: next };
    });
  }, []);

  /** Remember the first row in view, so the view can be put back after anything above it changes. */
  const capture = useCallback(() => {
    const s = scroller.current;
    const c = content.current;
    if (!s || !c) return;
    const list = c.querySelectorAll<HTMLElement>('[data-key]');
    let lo = 0;
    let hi = list.length - 1;
    while (lo < hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid]!.offsetTop + list[mid]!.offsetHeight > s.scrollTop) hi = mid;
      else lo = mid + 1;
    }
    const el = list[lo];
    anchor.current = el ? { key: el.dataset.key!, dy: topOf(el) - s.scrollTop } : null;
  }, []);

  /** Put the view where it belongs after the content changed. */
  const place = useCallback(() => {
    const s = scroller.current;
    if (!s) return;
    if (wanted.current && rowOf(wanted.current)) {
      const to = wanted.current;
      wanted.current = null;
      start.current(to);
      return;
    }
    if (glide.current) {
      // Something changed on the way: go straight to where the target is now.
      const y = goal(glide.current.to);
      if (Math.abs(y - glide.current.y) > 1) {
        glide.current.y = y;
        s.scrollTo({ top: y, behavior: 'instant' });
      }
      return;
    }
    if (mode.current === 'opening') {
      const divider = rowOf('divider');
      const fits = !divider || s.scrollHeight - topOf(divider) <= s.clientHeight;
      s.scrollTop = fits ? s.scrollHeight : topOf(divider) - s.clientHeight / 3;
    } else if (mode.current === 'bottom') {
      s.scrollTop = s.scrollHeight;
      stood.current = { full: s.scrollHeight, seen: s.clientHeight };
    } else if (anchor.current) {
      const el = rowOf(anchor.current.key);
      if (el) {
        const y = topOf(el) - anchor.current.dy;
        if (Math.abs(y - s.scrollTop) > 0.5) s.scrollTop = y;
      }
    }
  }, []);

  const look = useCallback(() => {
    const s = scroller.current;
    const now = latest.current;
    if (!s || !now.settled) return;
    const down = s.scrollHeight - s.scrollTop - s.clientHeight;
    if (s.scrollTop < NEAR_PX) {
      if (now.win.start > 0) move((w, total) => grow(w, total, 'up'));
      else now.onNearTop();
    }
    if (down < NEAR_PX && !atTail(now.win, now.keys.length)) move((w, total) => grow(w, total, 'down'));
    setFar(down > PILL_FROM_PX || !atTail(now.win, now.keys.length));
  }, [move]);

  const endOpening = useCallback(() => {
    if (mode.current !== 'opening') return;
    const s = scroller.current;
    const down = s ? s.scrollHeight - s.scrollTop - s.clientHeight : 0;
    mode.current = down <= AT_BOTTOM_PX && atTail(latest.current.win, latest.current.keys.length) ? 'bottom' : 'free';
    capture();
    latest.current.onOpened();
  }, [capture]);

  // The opening position holds until the first load is in (or I touch the list).
  useEffect(() => {
    if (!settled) return;
    const timer = setTimeout(endOpening, OPENING_GRACE_MS);
    return () => clearTimeout(timer);
  }, [settled, endOpening]);
  const dividerAt = mode.current === 'opening' ? keys.indexOf('divider') : -1;
  useLayoutEffect(() => {
    if (mode.current === 'opening' && dividerAt >= 0 && dividerAt < win.start) move((_, total) => ({ start: Math.max(0, dividerAt - 40), end: total }));
  }, [dividerAt, win.start, move]);

  useLayoutEffect(() => {
    place();
    capture();
    look();
  }, [rows, win.start, win.end, place, capture, look]);
  useEffect(look, [pulse, look]);

  // Anything that changes height without a new list: a reaction, an opened row, the keyboard, the dots.
  useEffect(() => {
    const s = scroller.current;
    const c = content.current;
    if (!s || !c) return;
    const watch = new ResizeObserver(() => {
      place();
      capture();
      look();
    });
    watch.observe(s);
    watch.observe(c);
    return () => watch.disconnect();
  }, [place, capture, look]);

  const frame = useRef(0);
  const arrive = useRef<() => void>(() => undefined);
  const onScroll = (): void => {
    if (frame.current) return;
    frame.current = requestAnimationFrame(() => {
      frame.current = 0;
      const s = scroller.current;
      if (!s) return;
      if (glide.current) {
        if (Math.abs(s.scrollTop - glide.current.y) > 1) {
          look();
          return;
        }
        clearTimeout(glide.current.timer);
        glide.current = null;
      }
      // A scroll that comes from the message box, a banner or the keyboard taking room is not me leaving the bottom.
      if (mode.current === 'bottom' && (stood.current.full !== s.scrollHeight || stood.current.seen !== s.clientHeight)) place();
      if (mode.current !== 'opening') {
        const bottomNow = s.scrollHeight - s.scrollTop - s.clientHeight <= AT_BOTTOM_PX && atTail(latest.current.win, latest.current.keys.length);
        if (bottomNow) latest.current.onAtBottom();
        mode.current = bottomNow ? 'bottom' : 'free';
        capture();
      }
      look();
    });
  };
  arrive.current = onScroll;
  start.current = (to) => {
    const s = scroller.current;
    if (!s) return;
    if (glide.current) clearTimeout(glide.current.timer);
    const y = goal(to);
    // A new screen opens at the place; on one that is being read the eye can follow, unless it is far.
    const smooth = !cut.current && !latest.current.reduced && Math.abs(y - s.scrollTop) < 2400;
    cut.current = false;
    const timer = setTimeout(() => {
      if (!glide.current) return;
      const last = goal(glide.current.to);
      glide.current = null;
      if (scroller.current) scroller.current.scrollTop = last;
      arrive.current();
    }, GLIDE_MS);
    glide.current = { to, y, timer };
    s.scrollTo({ top: y, behavior: smooth ? 'smooth' : 'instant' });
    arrive.current();
  };
  /** A finger, a wheel or a key takes over. */
  const touched = (): void => {
    if (glide.current) {
      clearTimeout(glide.current.timer);
      glide.current = null;
      capture();
    }
    endOpening();
  };
  useEffect(() => () => {
    cancelAnimationFrame(frame.current);
    if (glide.current) clearTimeout(glide.current.timer);
  }, []);

  // Which of their messages are at least half visible. Rows taller than the screen count when they fill half of it.
  const visible = useRef(new Set<string>());
  const report = useCallback(() => {
    if (!latest.current.active || document.visibilityState !== 'visible') return;
    let newest: string | undefined;
    visible.current.forEach((id) => {
      newest = maxSeen(newest, id);
    });
    if (newest) latest.current.onSeen(newest);
  }, []);
  const watcher = useRef<IntersectionObserver | null>(null);
  const watched = useRef(new WeakSet<Element>());
  useEffect(() => {
    const seen = visible.current;
    watched.current = new WeakSet();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        const id = (e.target as HTMLElement).dataset.theirs;
        if (!id) continue;
        const half = e.intersectionRatio >= 0.5 || (e.rootBounds !== null && e.intersectionRect.height >= e.rootBounds.height / 2);
        if (e.isIntersecting && half) seen.add(id);
        else seen.delete(id);
      }
      report();
    }, { root: scroller.current, threshold: [0, 0.1, 0.25, 0.5, 0.75] });
    watcher.current = io;
    document.addEventListener('visibilitychange', report);
    return () => {
      io.disconnect();
      watcher.current = null;
      seen.clear();
      document.removeEventListener('visibilitychange', report);
    };
  }, [report]);
  useEffect(() => {
    content.current?.querySelectorAll('[data-theirs]').forEach((el) => {
      if (watched.current.has(el)) return;
      watched.current.add(el);
      watcher.current?.observe(el);
    });
  }, [rows, win.start, win.end]);
  useEffect(report, [active, report]);

  const show = useCallback((id: string): boolean => {
    const { keys: all, win: w } = latest.current;
    const i = all.indexOf(id);
    if (i < 0) return false;
    cut.current = mode.current === 'opening';
    if (mode.current === 'opening') endOpening();
    mode.current = 'free';
    wanted.current = id;
    if (i < w.start || i >= w.end) move((_, total) => around(i, total));
    else place();
    return true;
  }, [endOpening, move, place]);
  const toBottom = useCallback(() => {
    if (mode.current === 'opening') endOpening();
    mode.current = 'bottom';
    const { keys: all, win: w } = latest.current;
    if (!atTail(w, all.length)) move((_, total) => tail(total));
    else start.current(null);
    latest.current.onAtBottom();
  }, [endOpening, move]);
  useImperativeHandle(ref, () => ({
    toBottom, show, atBottom: () => mode.current !== 'free', onScreen: (id) => visible.current.has(id),
  }), [toBottom, show]);

  const pill = 'inline-flex min-h-11 items-center rounded-pill border border-line bg-surface px-4 text-sm font-extrabold text-ink shadow-pop active:scale-95';
  return (
    <div className="relative min-h-0 flex-1">
      <div
        ref={scroller} role="log" aria-live="polite" aria-relevant="additions" aria-label="Messages" tabIndex={-1}
        className="h-full overflow-y-auto overflow-x-hidden overscroll-contain outline-none [overflow-anchor:none]"
        onScroll={onScroll} onPointerDown={touched} onWheel={touched} onKeyDown={touched}
      >
        <div ref={content} className="relative flex min-h-full flex-col justify-end pb-1 pt-4">
          {win.start === 0 ? top : null}
          {rows.slice(win.start, win.end).map((row) => (
            <div key={row.key} data-key={row.key} data-theirs={'mine' in row && !row.mine ? row.key : undefined}>{render(row)}</div>
          ))}
          {atTail(win, rows.length) ? bottom : null}
        </div>
      </div>
      <AnimatePresence>
        {far || below > 0 ? (
          <motion.button
            key="down" type="button" onClick={toBottom} className={`${pill} absolute bottom-3 right-3 z-10`}
            aria-label={below > 0 ? `${below} new. Go to the newest message` : 'Go to the newest message'}
            initial={{ opacity: 0, y: reduced ? 0 : 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: reduced ? 0 : 12 }}
          >
            {below > 0 ? t('pill.new', { n: below }) : t('pill.bottom')}
          </motion.button>
        ) : null}
        {surfaced ? (
          <motion.div key="up" className="pointer-events-none absolute inset-x-3 top-3 z-10 flex justify-center" initial={{ opacity: 0, y: reduced ? 0 : -12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
            <button type="button" className={`${pill} pointer-events-auto`} onClick={() => onSurfaced(surfaced)}>{t('pill.surfaced')}</button>
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
