// Dragging a piece: one element follows the finger, React hears only when the snapped cell changes (spec 3.3, 4.3).
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from 'react';
import { haptics, prefersReducedMotion } from '@/core/fx';
import { snap, type Snap } from '../logic/fit';
import { piecesIn } from '../logic/pieces';
import { ROOMS } from '../logic/rooms';
import type { DenPiece, DenState, RoomKey, Spot } from '../types';
import { ROOM_HEIGHT, heldBox, refPoint } from './geometry';

const START_PX = 6;
const EDGE_PX = 40;
const EDGE_CELLS_PER_SECOND = 8;

export interface DragView { id: string; from: 'room' | 'drawer'; snap: Snap | null; away: boolean }

export interface DragOptions {
  room: RoomKey;
  cell: number;
  state: DenState;
  roomRef: RefObject<HTMLElement | null>;
  stripRef: RefObject<HTMLElement | null>;
  drawerRef: RefObject<HTMLElement | null>;
  floatRef: RefObject<HTMLElement | null>;
  /** false = this piece stays where it is */
  onStart(piece: DenPiece): boolean;
  /** true = it is on its way */
  onDrop(piece: DenPiece, spot: Spot): boolean;
  onAway(piece: DenPiece): boolean;
  /** my partner moved this very piece while it was under my finger; the drag is off */
  onTaken(piece: DenPiece): void;
  onEnd(): void;
}

export interface Drag {
  view: DragView | null;
  grab(id: string, from: 'room' | 'drawer', event: ReactPointerEvent<HTMLElement>): void;
  /** a click that is only the tail end of a drag */
  justDragged(): boolean;
}

export function useDrag(options: DragOptions): Drag {
  const latest = useRef(options);
  useEffect(() => { latest.current = options; });
  const [view, setView] = useState<DragView | null>(null);
  const active = useRef<(() => void) | null>(null);
  const endedAt = useRef(0);
  useEffect(() => () => active.current?.(), []);

  const grab = useCallback((id: string, from: 'room' | 'drawer', event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || active.current) return;
    const source = event.currentTarget;
    const pointer = event.pointerId;
    const start = { x: event.clientX, y: event.clientY };
    const at = { ...start };
    let piece: DenPiece | undefined;
    let current: DragView | null = null;
    let raf = 0;
    let lastFrame = 0;

    const show = (next: DragView) => {
      const same = current && current.away === next.away && current.snap?.ok === next.snap?.ok && current.snap?.reason === next.snap?.reason
        && JSON.stringify(current.snap?.spot) === JSON.stringify(next.snap?.spot);
      if (same) return;
      if (current?.snap?.ok && next.snap && !next.snap.ok) haptics.tap();
      current = next;
      setView(next);
    };

    // compare with the piece as it was when I lifted it: dropping it now would carry off what my partner just placed
    const taken = () => piece !== undefined && latest.current.state.pieces.get(id)?.doc?.moved.at !== piece.doc?.moved.at;

    const frame = (time: number) => {
      raf = requestAnimationFrame(frame);
      if (taken()) { finish(false); return; }
      const { room, cell, state, roomRef, stripRef, drawerRef, floatRef } = latest.current;
      const roomEl = roomRef.current;
      if (!roomEl || !piece) return;
      const strip = stripRef.current;
      if (strip && strip.scrollWidth > strip.clientWidth + 1) {
        const edge = strip.getBoundingClientRect();
        const step = (EDGE_CELLS_PER_SECOND * cell * Math.min(50, time - (lastFrame || time))) / 1000;
        if (at.x < edge.left + EDGE_PX) strip.scrollLeft -= step;
        else if (at.x > edge.right - EDGE_PX) strip.scrollLeft += step;
      }
      lastFrame = time;
      const rect = roomEl.getBoundingClientRect();
      const finger = { x: (at.x - rect.left) / cell, y: (at.y - rect.top) / cell };
      const held = heldBox(piece.def, finger);
      if (floatRef.current) floatRef.current.style.transform = `translate3d(${rect.left + held.x * cell}px, ${rect.top + held.y * cell}px, 0)`;
      const drawerTop = drawerRef.current?.getBoundingClientRect().top ?? Infinity;
      const away = at.y > drawerTop;
      const inside = !away && finger.x > -0.5 && finger.x < ROOMS[room].cols + 0.5 && finger.y > -0.5 && finger.y < ROOM_HEIGHT + 0.8;
      show({
        id, from, away: away && from === 'room',
        snap: inside ? snap(ROOMS[room], { id, def: piece.def, ...(piece.where === room && piece.spot ? { spot: piece.spot } : {}) }, refPoint(piece.def, held), piecesIn(state, room)) : null,
      });
    };

    const begin = () => {
      const { state, onStart } = latest.current;
      piece = state.pieces.get(id);
      if (!piece || !onStart(piece)) { finish(false); return; }
      haptics.light();
      current = { id, from, snap: null, away: false };
      setView(current);
      raf = requestAnimationFrame(frame);
    };

    const move = (e: PointerEvent) => {
      if (e.pointerId !== pointer) return;
      at.x = e.clientX;
      at.y = e.clientY;
      if (piece || Math.hypot(at.x - start.x, at.y - start.y) < START_PX) return;
      // a sideways swipe over the tiles scrolls the drawer; only lifting takes a piece out
      if (from === 'drawer' && e.pointerType === 'touch' && Math.abs(at.x - start.x) > Math.abs(at.y - start.y)) return;
      begin();
    };
    const up = (e: PointerEvent) => { if (e.pointerId === pointer) finish(true); };
    const cancel = (e?: Event) => { if (!(e instanceof PointerEvent) || e.pointerId === pointer) finish(false); };
    const hide = () => { if (document.visibilityState === 'hidden') finish(false); };

    const stop = () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('pointerup', up);
      window.removeEventListener('pointercancel', cancel);
      window.removeEventListener('blur', cancel);
      document.removeEventListener('visibilitychange', hide);
      active.current = null;
    };

    const finish = (released: boolean) => {
      stop();
      const dragged = piece;
      if (!dragged || !current) { setView(null); return; }
      endedAt.current = performance.now();
      const { onDrop, onAway, onTaken, onEnd, floatRef } = latest.current;
      let done = false;
      if (taken()) onTaken(dragged);
      else if (released && current.away) done = onAway(dragged);
      else if (released && current.snap?.ok && current.snap.spot) done = onDrop(dragged, current.snap.spot);
      onEnd();
      const float = floatRef.current;
      if (done || !float || !source.isConnected || prefersReducedMotion() || typeof float.animate !== 'function') { requestAnimationFrame(() => setView(null)); return; }
      // spring back to where it came from
      const home = source.getBoundingClientRect();
      const box = float.getBoundingClientRect();
      const back = float.animate(
        [{ transform: float.style.transform }, { transform: `translate3d(${home.left + (home.width - box.width) / 2}px, ${home.top + (home.height - box.height) / 2}px, 0)` }],
        { duration: 190, easing: 'cubic-bezier(.3,.8,.4,1)', fill: 'forwards' },
      );
      current = { ...current, snap: null, away: false };
      setView(current);
      const settle = () => setView((v) => (v?.id === id ? null : v));
      back.onfinish = settle;
      back.oncancel = settle;
    };

    window.addEventListener('pointermove', move);
    window.addEventListener('pointerup', up);
    window.addEventListener('pointercancel', cancel);
    window.addEventListener('blur', cancel);
    document.addEventListener('visibilitychange', hide);
    active.current = () => { stop(); latest.current.onEnd(); };
  }, []);

  const justDragged = useCallback(() => performance.now() - endedAt.current < 80, []);
  return { view, grab, justDragged };
}
