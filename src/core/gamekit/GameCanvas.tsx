// <GameCanvas>: a canvas that fills its container, stays sharp on high-density screens, lets the
// game draw in fixed logical coordinates, runs the fixed-step loop, maps touches into logical
// space, pauses when the tab is hidden and cleans everything up on unmount.

import {
  useEffect,
  useImperativeHandle,
  useLayoutEffect,
  useRef,
  type CSSProperties,
  type ReactNode,
  type Ref,
} from 'react';
import { createInput, type Input, type InputEvents, type InputOptions } from './input';
import { createLoop, type Loop } from './loop';
import type { Point, Rect } from './math';
import { computeFit, pickDpr, type Fit, type FitMode } from './surface';

export interface Surface {
  readonly canvas: HTMLCanvasElement;
  readonly ctx: CanvasRenderingContext2D;
  /** Logical size — use these for all gameplay maths. */
  readonly width: number;
  readonly height: number;
  /** The visible part of logical space (wider than 0..width when letterboxed, narrower when cropped). */
  readonly view: Rect;
  /** Container size in CSS pixels. */
  readonly cssWidth: number;
  readonly cssHeight: number;
  /** CSS pixels per logical unit (`scale` is `scaleX`; they only differ with fit="stretch"). */
  readonly scale: number;
  readonly scaleX: number;
  readonly scaleY: number;
  /** Backing-store pixels per CSS pixel (device pixel ratio, capped by `maxDpr`). */
  readonly dpr: number;
  /** Viewport (client) coordinates → logical coordinates. */
  toLogical(clientX: number, clientY: number): Point;
  /** Logical coordinates → viewport (client) coordinates, e.g. for `floatText` / `celebrate` origins. */
  toClient(x: number, y: number): Point;
  /**
   * Prepare the context for a frame: clear the whole canvas and set the transform so that drawing
   * uses logical units. `GameCanvas` calls this for you before `render`; call it yourself only
   * when you draw outside the built-in loop.
   */
  begin(): void;
  /** Undo what `begin` set up (clip). Called for you after `render`. */
  end(): void;
}

export interface GameCanvasHandle {
  readonly surface: Surface;
  /** The built-in loop. Running only when `update` or `render` was provided. */
  readonly loop: Loop;
  /** Present when the `input` prop was given. */
  readonly input: Input | null;
}

export interface GameCanvasProps {
  /** Logical size. Default 360 × 640. */
  width?: number;
  height?: number;
  /** How logical space maps to the container. Default 'contain'. See `FitMode`. */
  fit?: FitMode;
  /** Cap on the pixel density used for the backing store. Default 2 (sharp and still fast). */
  maxDpr?: number;
  /**
   * CSS background behind the drawing (letterbox bars, anything you leave undrawn) — any CSS value,
   * e.g. 'var(--color-surface-2)'. Default: transparent, so whatever is behind shows through.
   */
  background?: string;
  /** Clip drawing to the logical rectangle. Default: true for 'contain', false otherwise. */
  clip?: boolean;
  /** Fixed-step simulation callback (seconds). Called 60 times per game second by default. */
  update?: (dt: number, time: number) => void;
  /**
   * Draw a frame. The canvas is already cleared and the context is in logical units. `alpha`
   * (0..1) is the interpolation factor between the previous and the current update.
   */
  render?: (ctx: CanvasRenderingContext2D, surface: Surface, alpha: number) => void;
  /** Fixed step in seconds. Default 1/60. Read once on mount. */
  step?: number;
  /** Pause the built-in loop (your pause menu). It also pauses by itself while the tab is hidden. */
  paused?: boolean;
  /**
   * Gesture and keyboard input on the canvas, reported in LOGICAL coordinates. Handlers may be
   * new functions on every render; thresholds are read once on mount.
   */
  input?: InputOptions;
  /** Called once the canvas has its first size (and again after a remount). */
  onReady?: (handle: GameCanvasHandle) => void;
  /** Called after every size change, before the frame is redrawn. */
  onResize?: (surface: Surface) => void;
  /** Accessible name of the game area. */
  label?: string;
  className?: string;
  style?: CSSProperties;
  /**
   * DOM drawn over the canvas (HUD, overlays). The layer ignores touches so the game receives
   * them; give interactive children `pointer-events-auto`.
   */
  children?: ReactNode;
  ref?: Ref<GameCanvasHandle>;
}

const HANDLER_EVENTS: ReadonlyArray<[keyof InputOptions, keyof InputEvents]> = [
  ['onDown', 'down'],
  ['onMove', 'move'],
  ['onUp', 'up'],
  ['onCancel', 'cancel'],
  ['onTap', 'tap'],
  ['onDoubleTap', 'doubletap'],
  ['onLongPress', 'longpress'],
  ['onSwipe', 'swipe'],
  ['onDragStart', 'dragstart'],
  ['onDrag', 'drag'],
  ['onDragEnd', 'dragend'],
  ['onPinch', 'pinch'],
  ['onPinchEnd', 'pinchend'],
  ['onKey', 'key'],
  ['onAction', 'action'],
];

const useIsoLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

export function GameCanvas(props: GameCanvasProps) {
  const containerRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const handleRef = useRef<GameCanvasHandle | null>(null);
  const refitRef = useRef<(() => void) | null>(null);
  // The latest props, readable from the loop and from event handlers without re-subscribing.
  const latest = useRef(props);
  useIsoLayoutEffect(() => {
    latest.current = props;
  });

  // The ref is a stable object whose fields always point at the live surface / loop / input.
  useImperativeHandle(
    props.ref,
    (): GameCanvasHandle => {
      const live = (): GameCanvasHandle => {
        const handle = handleRef.current;
        if (!handle) throw new Error('GameCanvas: the handle was used before mount or after unmount');
        return handle;
      };
      return {
        get surface() {
          return live().surface;
        },
        get loop() {
          return live().loop;
        },
        get input() {
          return live().input;
        },
      };
    },
    [],
  );

  const wantsInput = props.input !== undefined;

  useEffect(() => {
    const container = containerRef.current;
    const canvas = canvasRef.current;
    if (!container || !canvas) return;
    const context = canvas.getContext('2d');
    if (!context) return; // no 2D canvas here (very old browser / test DOM): render nothing
    const ctx: CanvasRenderingContext2D = context;

    let fit: Fit = computeFit(1, 1, 1, 1, 'none');
    let dpr = 1;
    let cssW = 0;
    let cssH = 0;
    let clip = false;
    let clipped = false;
    let sized = false;
    let disposed = false;

    const surface: Surface = {
      canvas,
      ctx,
      get width() {
        return fit.width;
      },
      get height() {
        return fit.height;
      },
      get view() {
        return fit.view;
      },
      get cssWidth() {
        return cssW;
      },
      get cssHeight() {
        return cssH;
      },
      get scale() {
        return fit.scaleX;
      },
      get scaleX() {
        return fit.scaleX;
      },
      get scaleY() {
        return fit.scaleY;
      },
      get dpr() {
        return dpr;
      },
      toLogical(clientX, clientY) {
        const r = canvas.getBoundingClientRect();
        return { x: (clientX - r.left - fit.offsetX) / fit.scaleX, y: (clientY - r.top - fit.offsetY) / fit.scaleY };
      },
      toClient(x, y) {
        const r = canvas.getBoundingClientRect();
        return { x: r.left + fit.offsetX + x * fit.scaleX, y: r.top + fit.offsetY + y * fit.scaleY };
      },
      begin() {
        if (clipped) {
          ctx.restore();
          clipped = false;
        }
        ctx.setTransform(1, 0, 0, 1, 0, 0);
        ctx.globalAlpha = 1;
        ctx.globalCompositeOperation = 'source-over';
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.setTransform(fit.scaleX * dpr, 0, 0, fit.scaleY * dpr, fit.offsetX * dpr, fit.offsetY * dpr);
        if (clip) {
          ctx.save();
          ctx.beginPath();
          ctx.rect(0, 0, fit.width, fit.height);
          ctx.clip();
          clipped = true;
        }
      },
      end() {
        if (clipped) {
          ctx.restore();
          clipped = false;
        }
      },
    };

    function draw(alpha: number): void {
      const render = latest.current.render;
      if (!render || !sized) return;
      surface.begin();
      try {
        render(ctx, surface, alpha);
      } finally {
        surface.end();
      }
    }

    const loop = createLoop({
      step: latest.current.step,
      update: (dt, time) => latest.current.update?.(dt, time),
      render: (alpha) => draw(alpha),
      onPause: () => input?.reset(), // a held finger or key must not stay "held" across a pause
    });

    let input: Input | null = null;
    if (wantsInput) {
      // Thresholds and the key map are read once; the on* handlers are routed below instead.
      const settings: InputOptions = { ...latest.current.input };
      for (const [prop] of HANDLER_EVENTS) delete settings[prop];
      input = createInput(canvas, { ...settings, toLocal: settings.toLocal ?? surface.toLogical });
      // Route every event through the latest props so inline handlers never go stale.
      for (const [prop, type] of HANDLER_EVENTS) {
        input.on(type, (event) => {
          const handler = latest.current.input?.[prop] as ((e: typeof event) => void) | undefined;
          handler?.(event);
        });
      }
    }

    const handle: GameCanvasHandle = { surface, loop, input };
    handleRef.current = handle;

    function refit(): void {
      if (disposed) return;
      const p = latest.current;
      const w = container!.clientWidth;
      const h = container!.clientHeight;
      if (w <= 0 || h <= 0) return; // hidden (display: none) — keep the last good size
      const nextDpr = pickDpr(w, h, window.devicePixelRatio || 1, p.maxDpr ?? 2);
      const mode = p.fit ?? 'contain';
      const nextFit = computeFit(w, h, p.width ?? 360, p.height ?? 640, mode);
      const nextClip = p.clip ?? mode === 'contain';
      const pxW = Math.max(1, Math.round(w * nextDpr));
      const pxH = Math.max(1, Math.round(h * nextDpr));
      const same =
        sized && pxW === canvas!.width && pxH === canvas!.height && nextDpr === dpr && nextClip === clip &&
        nextFit.width === fit.width && nextFit.height === fit.height &&
        nextFit.scaleX === fit.scaleX && nextFit.scaleY === fit.scaleY && nextFit.offsetX === fit.offsetX &&
        nextFit.offsetY === fit.offsetY;
      if (same) return;
      cssW = w;
      cssH = h;
      dpr = nextDpr;
      fit = nextFit;
      clip = nextClip;
      clipped = false;
      if (canvas!.width !== pxW) canvas!.width = pxW; // (re)allocates and clears the backing store
      if (canvas!.height !== pxH) canvas!.height = pxH;
      const first = !sized;
      sized = true;
      if (first) p.onReady?.(handle);
      p.onResize?.(surface);
      loop.renderNow(); // never leave a blank frame after a resize, even while paused
    }
    refitRef.current = refit;

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(refit) : null;
    observer?.observe(container);
    window.addEventListener('resize', refit); // also fires when the device pixel ratio changes (zoom)
    refit();

    if (latest.current.paused) loop.pause();
    if (latest.current.update || latest.current.render) loop.start();

    return () => {
      disposed = true;
      loop.stop();
      input?.destroy();
      observer?.disconnect();
      window.removeEventListener('resize', refit);
      refitRef.current = null;
      handleRef.current = null;
      // Hand the backing store back right away (mobile Safari keeps a small canvas-memory budget).
      canvas.width = 0;
      canvas.height = 0;
    };
  }, [wantsInput]);

  // Pause / resume from the prop.
  useEffect(() => {
    const loop = handleRef.current?.loop;
    if (!loop) return;
    if (props.paused) loop.pause();
    else loop.resume();
  }, [props.paused]);

  // Start the loop if callbacks appear after mount.
  const hasLoop = Boolean(props.update || props.render);
  useEffect(() => {
    const loop = handleRef.current?.loop;
    if (!loop) return;
    if (hasLoop) loop.start();
    else loop.stop();
  }, [hasLoop]);

  // Geometry props changed: recompute the mapping and redraw.
  useEffect(() => {
    refitRef.current?.();
  }, [props.width, props.height, props.fit, props.maxDpr, props.clip]);

  return (
    <div
      ref={containerRef}
      className={props.className}
      style={{
        position: 'relative',
        width: '100%',
        height: '100%',
        overflow: 'hidden',
        touchAction: 'none',
        userSelect: 'none',
        WebkitUserSelect: 'none',
        background: props.background,
        ...props.style,
      }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={props.label ?? 'Game'}
        style={{ position: 'absolute', inset: 0, width: '100%', height: '100%', display: 'block', outline: 'none' }}
      />
      {props.children != null && (
        <div style={{ position: 'absolute', inset: 0, pointerEvents: 'none' }}>{props.children}</div>
      )}
    </div>
  );
}
