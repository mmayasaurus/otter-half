// R1 and R2: what a finger does beyond a tap. One pointer, one machine: a press becomes a drag, or opens the loupe,
// or stays a tap and is left to the ordinary click. Spec 4.7.
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent } from 'react';
import { haptics } from '@/core/fx';
import type { CellId } from '../types';

export const DRAG_AFTER_PX = 10;
export const DRAG_MIN_CELL_PX = 40;
export const LOUPE_MAX_CELL_PX = 36;
export const GLIDE_HOME_MS = 140;
const LOUPE_AFTER_MS = 120;
const LOUPE_AFTER_PX = 6;
const LOUPE_LEAVE_PX = 24;

export interface DragView { from: CellId; x: number; y: number; over: CellId | null; home: boolean }
export interface LensView { clientX: number; clientY: number; x: number; y: number; over: CellId | null }

export interface PressOptions {
  /** The cell under a point of the screen, and that point in px from the board's top left corner. */
  locate(clientX: number, clientY: number): { cell: CellId | null; x: number; y: number; outside: number };
  dragFrom(cell: CellId): boolean;
  onDragStart?(from: CellId): void;
  onDrag?(from: CellId, to: CellId): void;
  loupe: boolean;
  onCell?(cell: CellId): void;
}

interface Press { id: number; x: number; y: number; cell: CellId | null; mode: 'tap' | 'drag' | 'lens'; over: CellId | null; timer?: ReturnType<typeof setTimeout> }

export interface PressHandlers {
  onPointerDown(e: ReactPointerEvent<HTMLElement>): void;
  onPointerMove(e: ReactPointerEvent<HTMLElement>): void;
  onPointerUp(e: ReactPointerEvent<HTMLElement>): void;
  onPointerCancel(e: ReactPointerEvent<HTMLElement>): void;
}

export function usePress(options: PressOptions): { handlers: PressHandlers; drag: DragView | null; lens: LensView | null; swallowClick(): boolean } {
  const opts = useRef(options);
  opts.current = options;
  const press = useRef<Press | null>(null);
  const swallow = useRef(false);
  const homing = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const [drag, setDrag] = useState<DragView | null>(null);
  const [lens, setLens] = useState<LensView | null>(null);

  const clear = useCallback(() => {
    clearTimeout(press.current?.timer);
    press.current = null;
    setLens(null);
  }, []);
  useEffect(() => () => {
    clearTimeout(press.current?.timer);
    clearTimeout(homing.current);
  }, []);

  const glideHome = useCallback(() => {
    setDrag((d) => d && { ...d, home: true, over: null });
    clearTimeout(homing.current);
    homing.current = setTimeout(() => setDrag(null), GLIDE_HOME_MS);
  }, []);

  /** Lifts the finger's hold on whatever it was doing, with nothing reported. */
  const abandon = useCallback(() => {
    const p = press.current;
    if (!p) return;
    if (p.mode !== 'tap') swallow.current = true;
    if (p.mode === 'drag') glideHome();
    clear();
  }, [clear, glideHome]);

  const [handlers] = useState((): PressHandlers => {
    const openLens = (p: Press, clientX: number, clientY: number, el: HTMLElement): void => {
      p.mode = 'lens';
      clearTimeout(p.timer);
      capture(el, p.id);
      followLens(p, clientX, clientY);
    };
    const followLens = (p: Press, clientX: number, clientY: number): void => {
      const at = opts.current.locate(clientX, clientY);
      if (at.outside > LOUPE_LEAVE_PX) return abandon();
      const over = at.cell ?? p.over;
      if (over !== p.over) haptics.tap();
      p.over = over;
      setLens({ clientX, clientY, x: at.x, y: at.y, over });
    };
    return {
      onPointerDown(e) {
        if (press.current && !e.isPrimary) {
          swallow.current = true; // a second finger calls the gesture off
          abandon();
          return;
        }
        abandon(); // a new first finger: the last press ended where the board could not hear it
        swallow.current = false;
        if (e.button !== 0 || !e.isPrimary) return;
        const { cell } = opts.current.locate(e.clientX, e.clientY);
        const p: Press = { id: e.pointerId, x: e.clientX, y: e.clientY, cell, mode: 'tap', over: null };
        press.current = p;
        if (opts.current.loupe) {
          const el = e.currentTarget;
          const { clientX, clientY } = e;
          p.timer = setTimeout(() => press.current === p && p.mode === 'tap' && openLens(p, clientX, clientY, el), LOUPE_AFTER_MS);
        }
      },
      onPointerMove(e) {
        const p = press.current;
        if (!p || e.pointerId !== p.id) return;
        const moved = Math.hypot(e.clientX - p.x, e.clientY - p.y);
        if (p.mode === 'tap') {
          if (opts.current.loupe) {
            if (moved >= LOUPE_AFTER_PX) openLens(p, e.clientX, e.clientY, e.currentTarget);
            return;
          }
          if (moved < DRAG_AFTER_PX || p.cell === null || !opts.current.dragFrom(p.cell)) return;
          p.mode = 'drag';
          p.over = p.cell;
          clearTimeout(homing.current);
          capture(e.currentTarget, p.id);
          opts.current.onDragStart?.(p.cell);
          haptics.tap();
        }
        if (p.mode === 'lens') return followLens(p, e.clientX, e.clientY);
        const at = opts.current.locate(e.clientX, e.clientY);
        if (at.cell !== p.over && at.cell !== null) haptics.tap();
        p.over = at.cell;
        setDrag({ from: p.cell as CellId, x: at.x, y: at.y, over: at.cell, home: false });
      },
      onPointerUp(e) {
        const p = press.current;
        if (!p || e.pointerId !== p.id) return;
        clear();
        if (p.mode === 'tap') return;
        swallow.current = true;
        if (p.mode === 'lens') {
          if (p.over !== null) opts.current.onCell?.(p.over);
          return;
        }
        const from = p.cell as CellId;
        const { cell: to } = opts.current.locate(e.clientX, e.clientY);
        if (to === null || to === from) glideHome();
        else setDrag(null);
        if (to !== null) opts.current.onDrag?.(from, to);
      },
      onPointerCancel(e) {
        if (press.current?.id === e.pointerId) abandon();
      },
    };
  });

  const swallowClick = useCallback(() => swallow.current, []);
  return { handlers, drag, lens, swallowClick };
}

function capture(el: HTMLElement, id: number): void {
  try {
    el.setPointerCapture(id);
  } catch {
    // The pointer is already gone; its up or cancel event ends the gesture.
  }
}
