// The sand itself: one canvas for the grains, real text for the clues, and every way to touch it (spec 3.3, 4.3).
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { Check } from 'lucide-react';
import { haptics, semitones, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { DRAG_LIFT_PX, boardTheme, chainSemitone, useCalmEffects } from '@/kits/arcade-board-kit';
import { PINGS } from '../content/copy';
import type { Ghost, Ping } from '../data/live';
import { clueOf, lineOf, type Axis, type CellState, type Clues } from '../logic/clues';
import { sketchLayout, type ShowAxis, type SketchLayout } from '../logic/layout';
import { clueMarks } from '../logic/marks';
import { lockAxis, strokeCells, strokeTarget, type Stroke, type Tool } from '../logic/play';
import {
  REVEAL, bloomAt, drawGiven, drawGroove, drawPaw, drawPawCursor, drawPebble, drawPebbleDot, drawSand, drawSlip,
} from '../render/cells';
import { SAND, type Picture } from '../render/palette';
import { ClueGutter } from './ClueGutter';

const DRAW_MS = 90;
const RIPPLE_MS = 420;

export interface SketchBoardProps {
  size: number;
  clues: Clues;
  showAxis?: ShowAxis;
  cells: Uint8Array;
  owners?: Uint8Array;
  /** The two members' colours, first seat first. */
  seats?: readonly [string, string];
  locked: ReadonlySet<number>;
  slips?: ReadonlySet<number>;
  /** False under choppy: a full line that does not match says nothing. */
  flagLines: boolean;
  tool: Tool;
  disabled?: boolean;
  ghost?: Ghost;
  ghostColor?: string;
  pings?: readonly Ping[];
  highlight?: { axis: Axis; index: number } | null;
  cursor?: number | null;
  /** Row numbers and column letters, for talking about the grid. */
  labels?: boolean;
  /** The finished picture, once there is one to show. */
  picture?: Picture | null;
  reveal: 'none' | 'play' | 'still';
  onRevealed?: () => void;
  onStroke: (stroke: Stroke) => void;
  onLive?: (cursor: number, cells: number[], to: CellState) => void;
  onHeaderTap?: (axis: Axis, index: number) => void;
  onTouch?: (grain: number) => void;
}

interface Drag { pointer: number; start: number; from: CellState; to: CellState; axis: Axis | null; cells: number[]; last: number; x: number; y: number }

function useSize(): [React.RefObject<HTMLDivElement | null>, { width: number; height: number }] {
  const ref = useRef<HTMLDivElement>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const read = (): void => setSize((old) => {
      const { clientWidth: width, clientHeight: height } = el;
      return old.width === width && old.height === height ? old : { width, height };
    });
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return [ref, size];
}

export function SketchBoard(props: SketchBoardProps) {
  const {
    size, clues, showAxis = 'both', cells, owners, seats, locked, slips, flagLines, tool, disabled = false, ghost, ghostColor,
    pings, highlight, cursor, labels = false, picture, reveal, onRevealed, onStroke, onLive, onHeaderTap, onTouch,
  } = props;
  const calm = useCalmEffects();
  const [box, area] = useSize();
  const solved = reveal !== 'none';
  // Once it is uncovered the board keeps its size, so the picture never jumps while the words arrive.
  const frozen = useRef<SketchLayout | null>(null);
  const layout = useMemo(() => {
    if (solved && frozen.current) return frozen.current;
    if (!area.width) return null;
    return sketchLayout({ size, clues, width: area.width, height: area.height || area.width * 1.25, showAxis, labels });
  }, [solved, area, size, clues, showAxis, labels]);
  useEffect(() => { if (layout && area.height > 80) frozen.current = layout; }, [layout, area.height]);

  // ---------------------------------------------------------------- strokes
  const [drag, setDragState] = useState<Drag | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const setDrag = useCallback((next: Drag | null) => {
    dragRef.current = next;
    setDragState(next);
  }, []);
  const latest = useRef({ onStroke, onLive, onTouch });
  useEffect(() => { latest.current = { onStroke, onLive, onTouch }; });

  const cancel = useCallback(() => {
    if (!dragRef.current) return;
    latest.current.onLive?.(dragRef.current.last, [], 0);
    setDrag(null);
  }, [setDrag]);
  useEffect(() => { if (disabled) cancel(); }, [disabled, cancel]);
  useEffect(() => {
    const hidden = (): void => { if (document.visibilityState === 'hidden') cancel(); };
    document.addEventListener('visibilitychange', hidden);
    return () => document.removeEventListener('visibilitychange', hidden);
  }, [cancel]);

  const [nudged, setNudged] = useState<number | null>(null);
  useEffect(() => {
    if (nudged === null) return undefined;
    const timer = setTimeout(() => setNudged(null), 160);
    return () => clearTimeout(timer);
  }, [nudged]);

  const place = (e: ReactPointerEvent<HTMLDivElement>): { x: number; y: number; col: number; row: number } => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    return { x, y, col: Math.floor(x / layout!.cell), row: Math.floor(y / layout!.cell) };
  };
  const sound = (to: CellState, n: number): void => {
    if (to === 1) sfx.play('slide', { volume: 0.5, pitch: semitones(chainSemitone(Math.min(n, 12))) });
    else if (to === 2) sfx.play('place', { volume: 0.55 });
    else sfx.play('tap', { volume: 0.6 });
    haptics.light();
  };
  const down = (e: ReactPointerEvent<HTMLDivElement>): void => {
    if (disabled || !layout || e.button > 0) return;
    if (dragRef.current) return cancel(); // a second finger: this was not a stroke
    const at = place(e);
    if (at.col < 0 || at.row < 0 || at.col >= size || at.row >= size) return;
    const i = at.row * size + at.col;
    onTouch?.(i);
    if (locked.has(i)) return setNudged(i);
    e.currentTarget.setPointerCapture(e.pointerId);
    const from = cells[i] as CellState;
    const to = strokeTarget(tool, from);
    setDrag({ pointer: e.pointerId, start: i, from, to, axis: null, cells: [i], last: i, x: at.x, y: at.y });
    sound(to, 1);
    onLive?.(i, [i], to);
  };
  const move = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const d = dragRef.current;
    if (!d || d.pointer !== e.pointerId || !layout) return;
    const at = place(e);
    const col = Math.min(size - 1, Math.max(0, at.col));
    const row = Math.min(size - 1, Math.max(0, at.row));
    const axis = d.axis ?? lockAxis(size, d.start, row * size + col);
    const range = strokeCells(size, d.start, axis, col, row);
    const last = range.at(-1)!;
    if (range.length > d.cells.length) sound(d.to, range.length);
    if (last !== d.last || range.length !== d.cells.length) {
      onTouch?.(last);
      onLive?.(last, range, d.to);
    }
    setDrag({ ...d, axis, cells: range, last, x: at.x, y: at.y });
  };
  const up = (e: ReactPointerEvent<HTMLDivElement>): void => {
    const d = dragRef.current;
    if (!d || d.pointer !== e.pointerId) return;
    setDrag(null);
    onStroke({ cells: d.cells, from: d.from, to: d.to });
    onLive?.(d.last, [], 0);
  };

  // ---------------------------------------------------------------- painting
  const canvas = useRef<HTMLCanvasElement>(null);
  const born = useRef(new Map<number, number>());
  const slipAt = useRef(new Map<number, number>());
  const before = useRef(cells);
  const revealAt = useRef<number | null>(null);
  const frame = useRef(0);
  const preview = useMemo(() => new Set(drag ? drag.cells.filter((i) => cells[i] === drag.from && !locked.has(i)) : []), [drag, cells, locked]);

  const paint = useCallback(() => {
    frame.current = 0;
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !layout) return;
    const { cell } = layout;
    const side = cell * size;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    if (el.width !== Math.round(side * dpr)) {
      el.width = Math.round(side * dpr);
      el.height = Math.round(side * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = SAND[boardTheme() === 'dark' ? 'dark' : 'light'];
    const now = performance.now();
    let moving = false;
    const since = (map: Map<number, number>, i: number, ms: number): number => {
      const at = map.get(i);
      if (at === undefined || calm) return 1;
      const k = (now - at) / ms;
      if (k < 1) moving = true;
      return Math.max(0, Math.min(1, k));
    };
    const ms = reveal === 'still' ? Infinity : revealAt.current === null ? -1 : now - revealAt.current;
    if (ms >= 0 && ms < REVEAL.wave + 100) moving = true;

    drawSand(ctx, size, cell, layout.guide, t);
    const active = drag?.last ?? cursor ?? null;
    if (active !== null && !solved) {
      ctx.fillStyle = t.glow;
      ctx.globalAlpha = 0.2;
      if (showAxis !== 'cols') ctx.fillRect(0, Math.floor(active / size) * cell, side, cell);
      if (showAxis !== 'rows') ctx.fillRect((active % size) * cell, 0, cell, side);
      ctx.globalAlpha = 1;
    }
    const band = (axis: Axis, index: number, alpha: number): void => {
      ctx.fillStyle = t.glow;
      ctx.globalAlpha = alpha;
      if (axis === 'row') ctx.fillRect(0, index * cell, side, cell);
      else ctx.fillRect(index * cell, 0, cell, side);
      ctx.globalAlpha = 1;
    };
    if (highlight && !solved) band(highlight.axis, highlight.index, 0.42);
    if (!solved) for (const p of pings ?? []) band(p.axis, p.index, 0.34);

    const pebbleAlpha = ms < 0 ? 1 : Math.max(0, 1 - ms / REVEAL.fade);
    for (let i = 0; i < cells.length; i++) {
      const x = (i % size) * cell;
      const y = Math.floor(i / size) * cell;
      const state = preview.has(i) && drag ? drag.to : cells[i];
      const k = since(born.current, i, DRAW_MS);
      if (state === 1) {
        drawGroove(ctx, x, y, cell, t, 0.55 + 0.45 * k);
        const owner = owners?.[i];
        if (owner && seats && cells[i] === 1) drawPaw(ctx, x, y, cell, seats[owner - 1]!, (owner - 1) as 0 | 1);
        if (locked.has(i)) drawGiven(ctx, x + (nudged === i ? 2 : 0), y, cell, true, t);
      } else if (state === 2 && pebbleAlpha > 0) {
        ctx.globalAlpha = pebbleAlpha;
        drawPebble(ctx, x, y, cell, t, k < 1 ? 0.7 + 0.5 * Math.sin(k * Math.PI * 0.75) : 1);
        const owner = owners?.[i];
        if (owner && seats && cells[i] === 2) drawPebbleDot(ctx, x, y, cell, seats[owner - 1]!, (owner - 1) as 0 | 1);
        if (locked.has(i)) drawGiven(ctx, x + (nudged === i ? 2 : 0), y, cell, false, t);
        ctx.globalAlpha = 1;
      }
      if (slips?.has(i) && !solved) drawSlip(ctx, x, y, cell, t, since(slipAt.current, i, RIPPLE_MS));
      if (ms >= 0 && picture) {
        const bloom = calm && reveal === 'play' ? Math.min(1, ms / 200) : bloomAt(ms, size, i);
        if (bloom > 0) {
          ctx.globalAlpha = bloom;
          ctx.fillStyle = picture.colors[i] ?? picture.paper;
          const inset = (1 - bloom) * cell * 0.25;
          // Half a pixel of overlap hides the seams between grains.
          ctx.fillRect(x + inset - 0.25, y + inset - 0.25, cell - inset * 2 + 0.5, cell - inset * 2 + 0.5);
          ctx.globalAlpha = 1;
        }
      }
    }
    if (ghost && !solved && ghostColor) {
      if (ghost.band) {
        ctx.fillStyle = ghostColor;
        ctx.globalAlpha = 0.4;
        for (const i of ghost.band.cells) ctx.fillRect((i % size) * cell + 2, Math.floor(i / size) * cell + 2, cell - 4, cell - 4);
        ctx.globalAlpha = 1;
      }
      if (ghost.cursor !== null) drawPawCursor(ctx, (ghost.cursor % size) * cell, Math.floor(ghost.cursor / size) * cell, cell, ghostColor, '#FFFDF5');
    }
    if (cursor !== null && cursor !== undefined && !solved) {
      ctx.strokeStyle = t.ripple;
      ctx.lineWidth = 3;
      ctx.strokeRect((cursor % size) * cell + 1.5, Math.floor(cursor / size) * cell + 1.5, cell - 3, cell - 3);
    }
    if (moving) frame.current ||= requestAnimationFrame(paint);
  }, [layout, size, calm, reveal, drag, cursor, solved, showAxis, highlight, pings, cells, preview, owners, seats, locked, nudged, slips, picture, ghost, ghostColor]);

  useLayoutEffect(() => {
    const t0 = performance.now();
    if (before.current !== cells) {
      cells.forEach((v, i) => {
        if (v === before.current[i]) return;
        if (!v) born.current.delete(i);
        else if (t0 - (born.current.get(i) ?? -1e9) > 4000 || before.current[i]) born.current.set(i, t0);
      });
      before.current = cells;
    }
    if (drag) for (const i of preview) if (!born.current.has(i)) born.current.set(i, t0);
    if (!drag) for (const i of [...born.current.keys()]) if (!cells[i]) born.current.delete(i);
    for (const i of slips ?? []) if (!slipAt.current.has(i)) slipAt.current.set(i, t0);
    for (const i of [...slipAt.current.keys()]) if (!slips?.has(i)) slipAt.current.delete(i);
    if (reveal === 'play') revealAt.current ??= t0;
    else revealAt.current = null;
    if (frame.current) cancelAnimationFrame(frame.current);
    paint();
  }, [paint, cells, drag, preview, slips, reveal]);
  useEffect(() => () => cancelAnimationFrame(frame.current), []);
  useEffect(() => {
    const observer = new MutationObserver(() => paint());
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, [paint]);

  // The wave: seen and heard, and reported when the title may rise. Timers, so a hidden tab still gets there.
  const revealed = useRef(onRevealed);
  useEffect(() => { revealed.current = onRevealed; });
  useEffect(() => {
    if (reveal !== 'play') return undefined;
    sfx.play('whoosh');
    if (!calm) [0, 4, 7, 12, 16].forEach((n, k) => sfx.tone(392 * semitones(n), 0.2, { delay: 0.35 + k * 0.14, volume: 0.25 }));
    const timer = setTimeout(() => revealed.current?.(), calm ? 220 : REVEAL.title);
    return () => clearTimeout(timer);
  }, [reveal, calm]);

  // ---------------------------------------------------------------- the count above the finger
  const completes = useMemo(() => {
    if (!drag?.axis || drag.to !== 1 || drag.cells.length < 2) return false;
    if ((drag.axis === 'row' && showAxis === 'cols') || (drag.axis === 'col' && showAxis === 'rows')) return false;
    const index = drag.axis === 'row' ? Math.floor(drag.start / size) : drag.start % size;
    const clue = clueOf(clues, drag.axis, index);
    const with_ = cells.map((v, i) => (preview.has(i) ? 1 : v));
    const count = (grid: Uint8Array): number => clueMarks(clue, lineOf(grid, size, drag.axis!, index)).done.filter(Boolean).length;
    return count(with_) > count(cells);
  }, [drag, showAxis, size, clues, cells, preview]);

  const activeGrain = drag?.last ?? cursor ?? null;
  const shift = solved && layout ? { x: -layout.gutterW / 2, y: -layout.gutterH } : { x: 0, y: 0 };
  return (
    <div ref={box} className={cx('relative w-full', solved ? 'flex-none' : 'min-h-0 flex-1')}>
      {layout && (
        <div
          className={cx('relative mx-auto transition-[margin,translate] duration-500 ease-glide motion-reduce:transition-none')}
          style={{
            width: layout.boardW, height: layout.boardH, translate: `${shift.x}px 0px`, marginBottom: shift.y,
            marginTop: solved ? 12 + shift.y : Math.max(0, (area.height - layout.boardH) / 2),
          }}
        >
          <ClueGutter
            layout={layout} clues={clues} cells={cells} showAxis={showAxis} active={solved ? null : activeGrain} flagLines={flagLines}
            labels={labels} hidden={solved} highlight={highlight ?? null} onTap={disabled ? undefined : onHeaderTap}
          />
          <div
            data-testid="ss-grid" data-size={size}
            className={cx('absolute overflow-hidden rounded-lg shadow-card outline-2 outline-line-strong', solved && 'rounded-xl')}
            style={{ left: layout.gridX, top: layout.gridY, width: layout.cell * size, height: layout.cell * size, touchAction: 'none' }}
            onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={cancel}
          >
            <canvas ref={canvas} aria-hidden="true" className="block" style={{ width: layout.cell * size, height: layout.cell * size }} />
          </div>
          {drag && drag.cells.length >= 2 && (
            <span
              aria-hidden="true" data-testid="ss-count"
              className={cx('pointer-events-none absolute z-10 flex min-w-9 items-center justify-center rounded-pill px-2.5 py-1 font-display text-lg shadow-pop nums', completes ? 'bg-good text-good-ink' : 'bg-surface text-ink')}
              style={{
                left: Math.min(layout.boardW - 22, Math.max(22, layout.gridX + drag.x)), top: Math.max(-6, layout.gridY + drag.y - DRAG_LIFT_PX),
                transform: 'translate(-50%, -100%)',
              }}
            >
              {drag.cells.length}{completes && <Check size={18} className="ml-0.5" />}
            </span>
          )}
          {!solved && (pings ?? []).map((p) => (
            <span
              key={p.id} data-testid="ss-ping" role="status" aria-label={`${PINGS[p.emote]!.label}, ${p.axis === 'row' ? 'row' : 'column'} ${p.index + 1}`}
              className={cx('pointer-events-none absolute z-10 flex size-9 items-center justify-center rounded-pill bg-surface text-xl shadow-pop', !calm && 'animate-bounce')}
              style={p.axis === 'row'
                ? { left: Math.max(0, layout.gridX - 40), top: layout.gridY + (p.index + 0.5) * layout.cell - 18 }
                : { top: Math.max(0, layout.gridY - 40), left: layout.gridX + (p.index + 0.5) * layout.cell - 18 }}
            >
              {PINGS[p.emote]!.emoji}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
