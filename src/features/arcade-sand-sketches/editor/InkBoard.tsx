// The gift editor's sand: every grain the finger passes takes the ink. No clues, no axis lock.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import type { PointerEvent as ReactPointerEvent } from 'react';
import { haptics, sfx } from '@/core/fx';
import { boardTheme } from '@/kits/arcade-board-kit';
import { drawGiven, drawSand } from '../render/cells';
import { SAND, inkFill } from '../render/palette';
import type { Given } from '../logic/solver';

/** Every grain between two points, so a quick finger leaves no gaps. */
export function grainsBetween(size: number, from: number, to: number): number[] {
  let x = from % size;
  let y = Math.floor(from / size);
  const x1 = to % size;
  const y1 = Math.floor(to / size);
  const dx = Math.abs(x1 - x);
  const dy = Math.abs(y1 - y);
  const sx = Math.sign(x1 - x);
  const sy = Math.sign(y1 - y);
  let error = dx - dy;
  const out = [y * size + x];
  while (x !== x1 || y !== y1) {
    const twice = error * 2;
    if (twice > -dy) { error -= dy; x += sx; }
    if (twice < dx) { error += dx; y += sy; }
    out.push(y * size + x);
  }
  return out;
}

export function InkBoard({ size, inks, unknown, givens, mark, width, onStart, onPaint, onEnd, label }: {
  size: number; inks: Uint8Array; unknown?: readonly number[]; givens?: readonly Given[];
  /** One grain to circle, in the repair previews. */
  mark?: number; width?: number; onStart?: () => void; onPaint?: (grains: number[]) => void; onEnd?: () => void; label: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [room, setRoom] = useState(width ?? 0);
  useLayoutEffect(() => {
    if (width || !box.current) return undefined;
    const el = box.current;
    const read = (): void => setRoom(Math.min(el.clientWidth, Math.max(220, window.innerHeight - 430)));
    read();
    const observer = new ResizeObserver(read);
    observer.observe(el);
    return () => observer.disconnect();
  }, [width]);
  const cell = Math.floor(room / size);
  const side = cell * size;
  const stuck = useMemo(() => new Set(unknown), [unknown]);

  const paint = useCallback(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx || !cell) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    el.width = Math.round(side * dpr);
    el.height = Math.round(side * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const t = SAND[boardTheme()];
    drawSand(ctx, size, cell, size === 12 ? 4 : 5, t);
    inks.forEach((ink, i) => {
      const x = (i % size) * cell;
      const y = Math.floor(i / size) * cell;
      if (ink) {
        const pad = Math.max(0.5, cell * 0.04);
        ctx.fillStyle = inkFill(ink);
        ctx.beginPath();
        ctx.roundRect(x + pad, y + pad, cell - pad * 2, cell - pad * 2, cell * 0.2);
        ctx.fill();
      }
      if (stuck.has(i)) {
        ctx.setLineDash([4, 3]);
        ctx.lineWidth = 2;
        ctx.strokeStyle = t.ripple;
        ctx.strokeRect(x + 3, y + 3, cell - 6, cell - 6);
        ctx.setLineDash([]);
      }
    });
    for (const g of givens ?? []) drawGiven(ctx, (g.i % size) * cell, Math.floor(g.i / size) * cell, cell, g.v === 1, t);
    if (mark !== undefined) {
      const cx = ((mark % size) + 0.5) * cell;
      const cy = (Math.floor(mark / size) + 0.5) * cell;
      ctx.lineWidth = 5;
      ctx.strokeStyle = '#FFFDF5';
      ctx.beginPath();
      ctx.arc(cx, cy, cell * 0.95, 0, Math.PI * 2);
      ctx.stroke();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = '#C2334B';
      ctx.stroke();
    }
  }, [cell, side, size, inks, stuck, givens, mark]);
  useLayoutEffect(paint, [paint]);
  useEffect(() => {
    const observer = new MutationObserver(paint);
    observer.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    return () => observer.disconnect();
  }, [paint]);

  const last = useRef<number | null>(null);
  const at = (e: ReactPointerEvent<HTMLElement>): number => {
    const rect = e.currentTarget.getBoundingClientRect();
    const clamp = (v: number): number => Math.min(size - 1, Math.max(0, Math.floor(v / cell)));
    return clamp(e.clientY - rect.top) * size + clamp(e.clientX - rect.left);
  };
  const draw = (to: number): void => {
    const grains = grainsBetween(size, last.current ?? to, to);
    last.current = to;
    onPaint?.(grains);
    sfx.play('slide', { volume: 0.3 });
    haptics.light();
  };
  const stop = (): void => {
    if (last.current === null) return;
    last.current = null;
    onEnd?.();
  };
  return (
    <div ref={box} className="w-full" style={width ? { width: side } : undefined}>
      <canvas
        ref={canvas} role="img" aria-label={label} data-testid={onPaint ? 'ss-ink' : undefined}
        className="mx-auto block rounded-xl shadow-card outline-2 outline-line-strong" style={{ width: side, height: side, touchAction: onPaint ? 'none' : undefined }}
        onPointerDown={onPaint && ((e) => {
          if (last.current !== null || e.button > 0) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          onStart?.();
          draw(at(e));
        })}
        onPointerMove={onPaint && ((e) => {
          if (last.current === null) return;
          const to = at(e);
          if (to !== last.current) draw(to);
        })}
        onPointerUp={onPaint && stop} onPointerCancel={onPaint && stop}
      />
    </div>
  );
}
