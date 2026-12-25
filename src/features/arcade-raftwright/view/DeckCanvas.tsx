// The one canvas of the playfield. It covers deck and tray so a dragged bundle can float over both, ignores touches,
// and draws only when asked to: an idle deck costs nothing.
import { useEffect, useImperativeHandle, useRef } from 'react';
import type { Ref, RefObject } from 'react';
import { onThemeChange, themeColors } from '@/core/gamekit';
import type { BoardLayout } from '@/kits/arcade-board-kit';
import type { Board } from '../logic/deck';
import { EffectQueue, type Effect } from './anim';
import { drawBadge, drawBundle, drawDeck, drawGhost, type BadgeView, type GhostView, type Palette } from './draw';

export interface FloatView {
  code: number;
  x: number;
  y: number;
  cell: number;
  loose: boolean;
}

/** What the canvas shows. The playfield fills it in and asks for a redraw. */
export interface Scene {
  layout: BoardLayout | null;
  water: { x: number; y: number; w: number; h: number };
  board: Board;
  ghost: GhostView | null;
  badges: BadgeView[];
  /** Read while drawing, so a pick-up can still be growing. */
  float: ((now: number) => { view: FloatView; moving: boolean }) | null;
}

export interface DeckCanvasHandle {
  redraw: () => void;
  play: (effects: Effect[]) => void;
  /** Forget running effects (the deck was replaced). */
  clear: () => void;
}

const readPalette = (): Palette => themeColors(['accent', 'good', 'surface', 'ink', 'shell']);

export function DeckCanvas({ scene, ref }: { scene: RefObject<Scene>; ref: Ref<DeckCanvasHandle> }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const queue = useRef(new EffectQueue());
  const frame = useRef(0);
  const palette = useRef<Palette | null>(null);
  const redraw = useRef(() => undefined as void);

  useEffect(() => {
    const el = canvas.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return undefined;
    let live = true;

    const paint = (now: number): void => {
      frame.current = 0;
      if (!live) return;
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      const w = Math.round(el.clientWidth * dpr);
      const h = Math.round(el.clientHeight * dpr);
      if (w === 0 || h === 0) return;
      if (el.width !== w || el.height !== h) {
        el.width = w;
        el.height = h;
      }
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, el.clientWidth, el.clientHeight);
      const { layout, water, board, ghost, badges, float } = scene.current;
      if (!layout) return;
      const colors = (palette.current ??= readPalette());
      const moving = queue.current.running(now);
      drawDeck(ctx, layout, water, board, queue.current.hidden(now), 0);
      for (const badge of badges) drawBadge(ctx, layout, badge, colors);
      if (ghost) drawGhost(ctx, layout, ghost, colors);
      queue.current.draw(ctx, now, layout);
      const held = float?.(now);
      if (held) drawBundle(ctx, held.view.code, held.view.x, held.view.y, held.view.cell, { loose: held.view.loose, shadow: 7 });
      if (moving || held?.moving) request();
    };
    const request = (): void => {
      if (frame.current === 0) frame.current = requestAnimationFrame(paint);
    };
    redraw.current = request;
    request();
    const observer = new ResizeObserver(request);
    observer.observe(el);
    const offTheme = onThemeChange(() => {
      palette.current = null;
      request();
    });
    return () => {
      live = false;
      if (frame.current) cancelAnimationFrame(frame.current);
      frame.current = 0;
      observer.disconnect();
      offTheme();
    };
  }, [scene]);

  useImperativeHandle(ref, () => ({
    redraw: () => redraw.current(),
    play: (effects) => {
      queue.current.add(...effects);
      redraw.current();
    },
    clear: () => {
      queue.current.clear();
      redraw.current();
    },
  }), []);

  return <canvas ref={canvas} aria-hidden="true" className="pointer-events-none absolute inset-0 z-10 size-full" />;
}
