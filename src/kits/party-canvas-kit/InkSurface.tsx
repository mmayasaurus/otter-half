// Canvas Kit — the sheet of paper every on-screen drawing lives on: CSS paper, one ink canvas, an optional wet layer.
import { useCallback, useImperativeHandle, useLayoutEffect, useRef } from 'react';
import type { ReactNode, Ref } from 'react';
import { cx } from '@/core/ui';
import { LIMITS, PAPER, PAPER_SHADE } from './constants';
import { makeFrame } from './render';
import type { Frame, PaperMode } from './render';

const WIPE_MS = 200;

export interface InkSurfaceHandle {
  /** the interactive element (the paper), or null while unmounted */
  element: HTMLElement | null;
  /** the ink context and frame, sized and ready; null until the first layout. Ends a running wipe. */
  ink(): { ctx: CanvasRenderingContext2D; frame: Frame } | null;
  /** the wet layer above the ink, cleared unless `keep`; null when the surface has none */
  wet(keep?: boolean): { ctx: CanvasRenderingContext2D; frame: Frame } | null;
  clearWet(): void;
  /** clear and paint everything again through `paint` */
  repaint(): void;
  /** wipe the page left to right, or at once when `instant` */
  wipe(instant: boolean): void;
}

export interface InkSurfaceProps {
  aspect: 1 | 0.8;
  paper: PaperMode;
  /** paints the whole picture on a cleared canvas; called on resize, theme change and `repaint()` */
  paint: (ctx: CanvasRenderingContext2D, frame: Frame) => void;
  /** accessible name; the canvas is an image with this label */
  label: string;
  /** add the wet layer: ink that is still changing, above the ink that is not */
  wetLayer?: boolean;
  /** takes touches: no scrolling, zooming or text selection starts here */
  interactive?: boolean;
  /** overlays: hints, pen tip, corner buttons */
  children?: ReactNode;
  className?: string;
  ref?: Ref<InkSurfaceHandle>;
}

export function InkSurface({ aspect, paper, paint, label, wetLayer, interactive, children, className, ref }: InkSurfaceProps) {
  const sheet = useRef<HTMLDivElement>(null);
  const inkCanvas = useRef<HTMLCanvasElement>(null);
  const wetCanvas = useRef<HTMLCanvasElement>(null);
  const layout = useRef<{ ctx: CanvasRenderingContext2D; wet: CanvasRenderingContext2D | null; frame: Frame } | null>(null);
  const wiping = useRef(0);
  const wetDirty = useRef(false);
  const latest = useRef(paint);
  useLayoutEffect(() => {
    latest.current = paint;
  });

  const endWipe = useCallback(() => {
    if (!wiping.current) return;
    cancelAnimationFrame(wiping.current);
    wiping.current = 0;
    const l = layout.current;
    l?.ctx.clearRect(0, 0, l.frame.width, l.frame.height);
  }, []);

  const clearWet = useCallback(() => {
    const l = layout.current;
    if (!l?.wet || !wetDirty.current) return;
    l.wet.clearRect(0, 0, l.frame.width, l.frame.height);
    wetDirty.current = false;
  }, []);

  const repaint = useCallback(() => {
    endWipe();
    clearWet();
    const l = layout.current;
    if (!l) return;
    l.ctx.clearRect(0, 0, l.frame.width, l.frame.height);
    latest.current(l.ctx, l.frame);
  }, [endWipe, clearWet]);

  // Size the backing store to the element, and paint again whenever size, aspect or paper change.
  useLayoutEffect(() => {
    const el = sheet.current;
    const canvas = inkCanvas.current;
    if (!el || !canvas) return;
    let shownWidth = -1;
    let shownDpr = 0;
    const fit = (): void => {
      const width = el.clientWidth;
      const dpr = Math.min(window.devicePixelRatio || 1, LIMITS.DPR_CAP);
      if (width <= 0 || (width === shownWidth && dpr === shownDpr)) return;
      shownWidth = width;
      shownDpr = dpr;
      const frame = makeFrame({ x: 0, y: 0, width }, aspect, paper);
      const prepare = (c: HTMLCanvasElement | null): CanvasRenderingContext2D | null => {
        const ctx = c?.getContext('2d', { desynchronized: true }) ?? null;
        if (!c || !ctx) return null;
        c.width = Math.round(width * dpr);
        c.height = Math.round(frame.height * dpr);
        ctx.setTransform(c.width / width, 0, 0, c.height / frame.height, 0, 0);
        return ctx;
      };
      const ctx = prepare(canvas);
      if (!ctx) return;
      layout.current = { ctx, wet: prepare(wetCanvas.current), frame };
      wetDirty.current = false;
      repaint();
    };
    fit();
    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(fit);
    observer?.observe(el);
    window.addEventListener('resize', fit); // also fires when only the pixel ratio changes
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', fit);
    };
  }, [aspect, paper, repaint]);

  useLayoutEffect(() => () => cancelAnimationFrame(wiping.current), []);

  // Nothing that starts on the page may scroll, zoom, select or open a menu.
  useLayoutEffect(() => {
    const el = sheet.current;
    if (!el || !interactive) return;
    const stop = (e: Event): void => {
      if (e.cancelable) e.preventDefault();
    };
    const names = ['touchmove', 'contextmenu', 'gesturestart', 'dblclick', 'selectstart', 'dragstart'];
    for (const n of names) el.addEventListener(n, stop, { passive: false });
    return () => {
      for (const n of names) el.removeEventListener(n, stop);
    };
  }, [interactive]);

  useImperativeHandle(
    ref,
    () => ({
      get element() {
        return sheet.current;
      },
      ink() {
        endWipe();
        return layout.current;
      },
      wet(keep = false) {
        const l = layout.current;
        if (!l?.wet) return null;
        if (!keep) clearWet();
        wetDirty.current = true;
        return { ctx: l.wet, frame: l.frame };
      },
      clearWet,
      repaint,
      wipe(instant: boolean) {
        endWipe();
        clearWet();
        const l = layout.current;
        if (!l) return;
        if (instant) {
          l.ctx.clearRect(0, 0, l.frame.width, l.frame.height);
          return;
        }
        const startedAt = performance.now();
        const step = (): void => {
          const f = Math.min(1, (performance.now() - startedAt) / WIPE_MS);
          l.ctx.clearRect(0, 0, l.frame.width * f, l.frame.height);
          wiping.current = f < 1 ? requestAnimationFrame(step) : 0;
        };
        wiping.current = requestAnimationFrame(step);
      },
    }),
    [clearWet, endWipe, repaint],
  );

  const fold = 'clamp(12px, 6%, 22px)';
  return (
    <div
      className={cx('relative mx-auto rounded-card shadow-card', className)}
      style={{ width: `min(100%, calc(var(--pad-max-h, 60dvh) * ${aspect}))`, aspectRatio: String(aspect) }}
    >
      {/* The sheet takes the touches and is a full rectangle. Only the paper inside it is cut to shape, so a line may
          start on the round corners and on the turned one. */}
      <div
        ref={sheet}
        data-canvas-kit="sheet"
        className={cx(
          'absolute inset-0 select-none [-webkit-touch-callout:none]',
          interactive && 'touch-none overscroll-contain cursor-crosshair',
        )}
      >
        <div
          className="@container pointer-events-none absolute inset-0 overflow-hidden rounded-card"
          style={{
            backgroundColor: PAPER[paper],
            colorScheme: paper,
            clipPath: `polygon(0 0, calc(100% - ${fold}) 0, 100% ${fold}, 100% 100%, 0 100%)`,
          }}
        >
          {/* the soft inner shadow and the turned corner lie under the ink */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 rounded-card border border-line"
            style={{ boxShadow: `inset 0 0 28px ${PAPER_SHADE[paper].inner}` }}
          />
          <canvas ref={inkCanvas} role="img" aria-label={label} className="absolute inset-0 size-full" />
          {wetLayer && <canvas ref={wetCanvas} aria-hidden="true" className="pointer-events-none absolute inset-0 size-full" />}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute top-0 right-0"
            style={{
              width: fold,
              aspectRatio: '1',
              clipPath: 'polygon(0 0, 100% 100%, 0 100%)',
              borderBottomLeftRadius: 5,
              background: PAPER_SHADE[paper].fold,
            }}
          />
          {children}
        </div>
      </div>
    </div>
  );
}
