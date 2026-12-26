// Dragging a tile without React in the loop: one clone of the tile follows the finger, one outline follows the cell
// under it, both written straight to their style once per frame. React hears about it when the tile is let go.
import { useCallback, useEffect, useRef } from 'react';
import type { MouseEvent, PointerEvent, RefObject } from 'react';
import type { DraftAction } from '../game/draft';

const THRESHOLD = 8;
/** A finger would hide the tile, so it floats above; a mouse pointer does not. */
const LIFT = 36;
const GHOST = 44;

interface Grab {
  pointer: number;
  index: number;
  source: HTMLElement;
  x: number;
  y: number;
  lift: number;
  size: number;
  /** Measured when the drag begins. */
  live: null | { root: DOMRect; board: DOMRect; rack: DOMRect; pitch: number; slots: number };
  at: { cell: number } | { slot: number } | null;
}

export interface TileDragOptions {
  size: number;
  root: RefObject<HTMLElement | null>;
  board: RefObject<HTMLElement | null>;
  rack: RefObject<HTMLElement | null>;
  ghost: RefObject<HTMLElement | null>;
  target: RefObject<HTMLElement | null>;
  /** The rack index of my unplayed tile on this cell, if any. */
  indexAt(cell: number): number | undefined;
  isFree(cell: number): boolean;
  onDrop(action: DraftAction): void;
  /** Background work pauses while a tile is in the air. */
  dragging: RefObject<boolean>;
}

export function useTileDrag(options: TileDragOptions) {
  const o = useRef(options);
  useEffect(() => {
    o.current = options;
  });
  const grab = useRef<Grab | null>(null);
  const frame = useRef(0);
  const swallowClick = useRef(false);

  const paint = useCallback(() => {
    frame.current = 0;
    const g = grab.current;
    const { ghost, target, size, isFree, indexAt } = o.current;
    if (!g?.live || !ghost.current) return;
    const { root, board, rack, pitch } = g.live;
    const [cx, cy] = [g.x, g.y - g.lift];
    ghost.current.style.transform = `translate3d(${cx - root.left - GHOST / 2}px, ${cy - root.top - GHOST / 2}px, 0) scale(1.15)`;
    const [col, row] = [Math.floor((cx - board.left) / pitch), Math.floor((cy - board.top) / pitch)];
    const cell = col >= 0 && col < size && row >= 0 && row < size ? row * size + col : null;
    if (cell !== null && (isFree(cell) || indexAt(cell) === g.index)) g.at = { cell };
    else if (g.y > rack.top - 12 && g.y < rack.bottom + 24) g.at = { slot: Math.floor(((cx - rack.left) / rack.width) * g.live.slots) };
    else g.at = null;
    if (target.current) {
      const on = g.at && 'cell' in g.at ? g.at.cell : null;
      target.current.style.opacity = on === null ? '0' : '1';
      if (on !== null) target.current.style.transform = `translate3d(${(on % size) * pitch}px, ${Math.floor(on / size) * pitch}px, 0)`;
    }
  }, []);

  const finish = useCallback((drop: boolean) => {
    const g = grab.current;
    grab.current = null;
    cancelAnimationFrame(frame.current);
    frame.current = 0;
    if (!g?.live) return;
    const { ghost, target, onDrop, dragging } = o.current;
    dragging.current = false;
    g.source.removeAttribute('data-lifted');
    ghost.current?.replaceChildren();
    ghost.current?.setAttribute('hidden', '');
    if (target.current) target.current.style.opacity = '0';
    if (!drop || !g.at) return;
    onDrop('cell' in g.at ? { type: 'dropCell', index: g.index, cell: g.at.cell } : { type: 'dropRack', index: g.index, slot: g.at.slot });
  }, []);
  useEffect(() => () => finish(false), [finish]);

  const begin = (g: Grab, el: HTMLElement): void => {
    const { root, board, rack, ghost, size, dragging } = o.current;
    if (!root.current || !board.current || !rack.current || !ghost.current) return;
    const box = board.current.getBoundingClientRect();
    g.live = {
      root: root.current.getBoundingClientRect(), board: box, rack: rack.current.getBoundingClientRect(),
      // n cells and n − 1 gaps of one pixel
      pitch: (box.width + 1) / size, slots: Number(rack.current.dataset.slots) || 7,
    };
    dragging.current = true;
    el.setPointerCapture(g.pointer);
    const copy = (g.source.querySelector('.wpk-tile') ?? g.source).cloneNode(true) as HTMLElement;
    copy.removeAttribute('data-size');
    copy.setAttribute('tabindex', '-1');
    ghost.current.replaceChildren(copy);
    ghost.current.removeAttribute('hidden');
    g.source.setAttribute('data-lifted', 'true');
  };

  return {
    onPointerDown(e: PointerEvent<HTMLElement>) {
      swallowClick.current = false;
      if (!e.isPrimary || e.button !== 0) return;
      const hit = (e.target as Element).closest<HTMLElement>('[data-rack], [data-cell]');
      if (!hit) return;
      const { indexAt, root } = o.current;
      const cell = hit.dataset.cell;
      const index = cell === undefined ? Number(hit.dataset.rack) : indexAt(Number(cell));
      if (index === undefined) return;
      const source = cell === undefined ? hit : root.current?.querySelector<HTMLElement>(`[data-mine="${cell}"]`);
      if (!source) return;
      grab.current = {
        pointer: e.pointerId, index, source, x: e.clientX, y: e.clientY, lift: e.pointerType === 'mouse' ? 0 : LIFT, size: GHOST, live: null, at: null,
      };
    },
    onPointerMove(e: PointerEvent<HTMLElement>) {
      const g = grab.current;
      if (!g || e.pointerId !== g.pointer) return;
      if (!g.live) {
        if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < THRESHOLD) return;
        begin(g, e.currentTarget);
        if (!g.live) return;
      }
      g.x = e.clientX;
      g.y = e.clientY;
      if (!frame.current) frame.current = requestAnimationFrame(paint);
    },
    onPointerUp(e: PointerEvent<HTMLElement>) {
      const g = grab.current;
      if (!g || e.pointerId !== g.pointer) return;
      if (g.live) {
        // The last move may still be waiting for its frame.
        paint();
        swallowClick.current = true;
      }
      finish(true);
    },
    onPointerCancel: () => finish(false),
    onClickCapture(e: MouseEvent<HTMLElement>) {
      if (!swallowClick.current) return;
      swallowClick.current = false;
      e.preventDefault();
      e.stopPropagation();
    },
  };
}
