// Picking pins up on a surface that also scrolls (spec 3.1, 4.1). A finger scrolls unless it rests on a pin for
// 220 ms; then the pin lifts and follows. Plain listeners, no React: moving a pin costs no render.
import { BOARD_W, GROW_STEP, MAX_HEIGHT, clampPos, clampWidth } from './layout';
import type { Item, Pt } from './types';

const LIFT_MS = 220;
const TOUCH_SLOP = 8;
const MOUSE_SLOP = 5;
const EDGE_PX = 72;
const EDGE_SPEED = 900; // px per second

export interface GestureHost {
  scroller: HTMLElement;
  /** The pin as it is shown now (with local, unsent changes), or undefined when it left the board. */
  item(id: string): Item | undefined;
  selected(): string | null;
  height(): number;
  grow(height: number): void;
  onLift(id: string): void;
  /** `at` is null when the pin was only picked up and let go. */
  onDrop(id: string, at: Pt | null): void;
  onResize(id: string, w: number): void;
  onResizeEnd(id: string, w: number): void;
}

type Point = { clientX: number; clientY: number };
type Mode =
  | { kind: 'idle' }
  | { kind: 'press'; id: string; start: Point; last: Point; mouse: boolean; timer: ReturnType<typeof setTimeout> | undefined }
  | { kind: 'drag'; id: string; el: HTMLElement; base: Pt; grab: Pt; pointer: Point; at: Pt; moved: boolean; mouse: boolean }
  | { kind: 'resize'; id: string; w0: number; w: number; d0: number; mouse: boolean }
  | { kind: 'pinch'; id: string; w0: number; w: number; d0: number };

const idAt = (target: EventTarget | null, attr: string): string | null =>
  target instanceof Element ? (target.closest(`[data-${attr}]`)?.getAttribute(`data-${attr}`) ?? null) : null;
const gap = (a: Point, b: Point): number => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);

export function attachGestures(host: GestureHost): () => void {
  const { scroller } = host;
  let mode = { kind: 'idle' } as Mode;
  let frame = 0;
  let last = 0;
  let swallowClick = false;

  const scale = (): number => scroller.clientWidth / BOARD_W;
  const toBoard = (p: Point): Pt => {
    const r = scroller.getBoundingClientRect();
    return { x: (p.clientX - r.left) / scale(), y: (p.clientY - r.top + scroller.scrollTop) / scale() };
  };

  function lift(): void {
    if (mode.kind !== 'press') return;
    clearTimeout(mode.timer);
    const { id, last: pointer, start, mouse } = mode;
    const item = host.item(id);
    const el = scroller.querySelector<HTMLElement>(`[data-item="${CSS.escape(id)}"]`);
    if (!item || !el) return void (mode = { kind: 'idle' });
    const from = toBoard(start);
    mode = { kind: 'drag', id, el, base: { x: item.x, y: item.y }, grab: { x: from.x - item.x, y: from.y - item.y }, pointer, at: { x: item.x, y: item.y }, moved: false, mouse };
    host.onLift(id);
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }

  function follow(): void {
    if (mode.kind !== 'drag') return;
    const p = toBoard(mode.pointer);
    mode.at = clampPos({ x: p.x - mode.grab.x, y: p.y - mode.grab.y }, host.height());
    const k = scale();
    mode.el.style.transform = `translate3d(${(mode.at.x - mode.base.x) * k}px, ${(mode.at.y - mode.base.y) * k}px, 0)`;
  }

  /** Near an edge the board scrolls on by itself, faster the deeper; at its end it grows. */
  function tick(t: number): void {
    if (mode.kind !== 'drag') return;
    if (!host.item(mode.id)) return cancel(); // unpinned or washed by the partner meanwhile
    const dt = Math.min(0.05, (t - last) / 1000);
    last = t;
    if (mode.moved) {
      const r = scroller.getBoundingClientRect();
      const top = r.top + EDGE_PX - mode.pointer.clientY;
      const bottom = mode.pointer.clientY - (r.bottom - EDGE_PX);
      const depth = top > 0 ? -Math.min(1, top / EDGE_PX) : bottom > 0 ? Math.min(1, bottom / EDGE_PX) : 0;
      if (depth !== 0) {
        scroller.scrollTop += depth * EDGE_SPEED * dt;
        const atEnd = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 2;
        if (depth > 0 && atEnd && host.height() < MAX_HEIGHT) host.grow(Math.min(MAX_HEIGHT, host.height() + GROW_STEP));
      }
      follow();
    }
    frame = requestAnimationFrame(tick);
  }

  function cancel(): void {
    cancelAnimationFrame(frame);
    if (mode.kind === 'press') clearTimeout(mode.timer);
    if (mode.kind === 'drag') {
      mode.el.style.transform = '';
      host.onDrop(mode.id, null);
    }
    if (mode.kind === 'resize' || mode.kind === 'pinch') host.onResizeEnd(mode.id, mode.w0);
    mode = { kind: 'idle' };
  }

  function begin(target: EventTarget | null, p: Point, mouse: boolean): void {
    const handle = idAt(target, 'resize');
    const sizing = handle ? host.item(handle) : undefined;
    if (handle && sizing) {
      const c = toBoard(p);
      mode = { kind: 'resize', id: handle, w0: sizing.w, w: sizing.w, d0: Math.max(20, Math.hypot(c.x - sizing.x, c.y - sizing.y)), mouse };
      return;
    }
    const id = idAt(target, 'item');
    if (!id) return;
    mode = { kind: 'press', id, start: p, last: p, mouse, timer: mouse ? undefined : setTimeout(lift, LIFT_MS) };
  }

  /** True when this gesture is ours and the page must not scroll with it. */
  function move(p: Point): boolean {
    if (mode.kind === 'press') {
      mode.last = p;
      const far = gap(mode.start, p);
      if (mode.mouse && far > MOUSE_SLOP) lift();
      else if (!mode.mouse && far > TOUCH_SLOP) {
        clearTimeout(mode.timer);
        mode = { kind: 'idle' };
      }
      if ((mode as Mode).kind !== 'drag') return false; // lift() may just have changed it
    }
    if (mode.kind === 'drag') {
      mode.pointer = p;
      mode.moved = true;
      follow();
      return true;
    }
    if (mode.kind === 'resize') {
      const item = host.item(mode.id);
      if (!item) return false;
      const c = toBoard(p);
      mode.w = clampWidth(item.kind, (mode.w0 * Math.hypot(c.x - item.x, c.y - item.y)) / mode.d0);
      host.onResize(mode.id, mode.w);
      return true;
    }
    return false;
  }

  /** True when a tap must not follow. */
  function end(): boolean {
    cancelAnimationFrame(frame);
    const done = mode;
    mode = { kind: 'idle' };
    if (done.kind === 'press') clearTimeout(done.timer);
    if (done.kind === 'drag') {
      host.onDrop(done.id, done.moved ? done.at : null);
      done.el.style.transform = '';
      return true;
    }
    if (done.kind === 'resize' || done.kind === 'pinch') {
      host.onResizeEnd(done.id, done.w);
      return true;
    }
    return false;
  }

  // ── touch ──────────────────────────────────────────────────────────────────────────────────────────────
  const onTouchStart = (e: TouchEvent): void => {
    if (e.touches.length === 2) {
      if (mode.kind === 'drag' || mode.kind === 'resize') return;
      cancel();
      const id = host.selected();
      const item = id ? host.item(id) : undefined;
      if (id && item) {
        mode = { kind: 'pinch', id, w0: item.w, w: item.w, d0: Math.max(20, gap(e.touches[0], e.touches[1])) };
        if (e.cancelable) e.preventDefault();
      }
      return;
    }
    if (e.touches.length === 1) begin(e.target, e.touches[0], false);
  };
  const onTouchMove = (e: TouchEvent): void => {
    if (mode.kind === 'pinch') {
      if (e.cancelable) e.preventDefault();
      const item = host.item(mode.id);
      if (!item || e.touches.length < 2) return;
      mode.w = clampWidth(item.kind, (mode.w0 * gap(e.touches[0], e.touches[1])) / mode.d0);
      host.onResize(mode.id, mode.w);
      return;
    }
    if (move(e.touches[0]) && e.cancelable) e.preventDefault();
  };
  const onTouchEnd = (e: TouchEvent): void => {
    if (e.touches.length > 0 && mode.kind !== 'pinch') return;
    if (end() && e.cancelable) e.preventDefault(); // no click after a lift
  };

  // ── mouse and trackpad ─────────────────────────────────────────────────────────────────────────────────
  const onPointerDown = (e: PointerEvent): void => {
    swallowClick = false;
    if (e.pointerType === 'mouse' && e.button === 0 && mode.kind === 'idle') begin(e.target, e, true);
  };
  const isMouse = (): boolean => (mode.kind === 'press' || mode.kind === 'drag' || mode.kind === 'resize') && mode.mouse;
  const onPointerMove = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && isMouse()) move(e);
  };
  const onPointerUp = (e: PointerEvent): void => {
    if (e.pointerType === 'mouse' && isMouse()) swallowClick = end();
  };
  const onClick = (e: MouseEvent): void => {
    if (!swallowClick) return;
    swallowClick = false;
    e.stopPropagation();
    e.preventDefault();
  };
  const block = (e: Event): void => e.preventDefault();

  scroller.addEventListener('touchstart', onTouchStart, { passive: false });
  scroller.addEventListener('touchmove', onTouchMove, { passive: false });
  scroller.addEventListener('touchend', onTouchEnd);
  scroller.addEventListener('touchcancel', cancel);
  scroller.addEventListener('pointerdown', onPointerDown);
  window.addEventListener('pointermove', onPointerMove);
  window.addEventListener('pointerup', onPointerUp);
  scroller.addEventListener('click', onClick, true);
  scroller.addEventListener('contextmenu', block);
  scroller.addEventListener('dragstart', block);
  return () => {
    cancel();
    scroller.removeEventListener('touchstart', onTouchStart);
    scroller.removeEventListener('touchmove', onTouchMove);
    scroller.removeEventListener('touchend', onTouchEnd);
    scroller.removeEventListener('touchcancel', cancel);
    scroller.removeEventListener('pointerdown', onPointerDown);
    window.removeEventListener('pointermove', onPointerMove);
    window.removeEventListener('pointerup', onPointerUp);
    scroller.removeEventListener('click', onClick, true);
    scroller.removeEventListener('contextmenu', block);
    scroller.removeEventListener('dragstart', block);
  };
}
