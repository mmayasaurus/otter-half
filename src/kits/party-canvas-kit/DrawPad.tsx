// Canvas Kit — the drawing pad: pointer capture, painting, limits, undo and clear, live ink.
// The rules live in padEngine.ts; this file connects them to fingers, canvas and controls.
import { useCallback, useEffect, useImperativeHandle, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { haptics, prefersReducedMotion, sfx } from '@/core/fx';
import { cx } from '@/core/ui';
import { COPY, TIDY_MAX_POINTS } from './constants';
import { allowedColors, allowedWidths, eraserAllowed, strokeCap, undoAllowed } from './constraints';
import { emptyDrawing } from './drawing';
import { pointCount, quantise, totalPoints } from './geometry';
import { InkSurface } from './InkSurface';
import type { InkSurfaceHandle } from './InkSurface';
import { LimitsStrip, needsStrip } from './LimitsStrip';
import type { InkBarHandle } from './LimitsStrip';
import { LiveCanvas } from './LiveCanvas';
import { PadEngine, readValue } from './padEngine';
import type { PadPort } from './padEngine';
import { PadHint } from './PadHint';
import { renderPoint, renderStroke, renderTail } from './render';
import type { Frame } from './render';
import { useDrawHand } from './settings';
import { usePaper } from './theme';
import { Toolbar } from './Toolbar';
import { drawerOf } from './useLiveInk';
import type { DrawConstraints, Drawing, DrawPadProps, DrawTool, PadLimit, Stroke } from './types';

const NOTE_MS = 2600;

export function DrawPad(p: DrawPadProps) {
  if (p.ink?.role === 'watch') {
    return <LiveCanvas ink={p.ink} aspect={p.aspect ?? p.value?.aspect} label={p.label} paper={p.paper} className={p.className} />;
  }
  return <Pad {...p} />;
}

let warned = false;
function adoptable(value: Drawing, aspect: 1 | 0.8 | undefined): Drawing {
  let d = readValue(value);
  if (!d) {
    if (!warned) {
      warned = true;
      console.warn('[party-canvas-kit] DrawPad got a value that is not a drawing; showing a blank page');
    }
    d = emptyDrawing(aspect);
  }
  return d.strokes.length === 0 && aspect !== undefined && d.aspect !== aspect ? { ...d, aspect } : d;
}

/** The tool as the rules allow it: a colour or width that is not on offer falls back to the first one that is. */
function fitTool(raw: DrawTool, c: DrawConstraints | undefined): DrawTool {
  const colors = allowedColors(c);
  const widths = allowedWidths(c);
  return {
    color: colors.includes(raw.color) ? raw.color : colors[0],
    width: widths.includes(raw.width) ? raw.width : widths.includes(1) ? 1 : widths[0],
    erase: raw.erase && eraserAllowed(c),
  };
}

function limitText(limit: PadLimit, c: DrawConstraints | undefined): string {
  const undo = undoAllowed(c);
  switch (limit) {
    case 'strokes': return COPY.strokesRefused(strokeCap(c) ?? 0, undo);
    case 'lift': return COPY.noLiftRefused(undo);
    case 'ink': return COPY.inkEmpty;
    case 'time': return COPY.timeUp;
    case 'full': return COPY.pageFull;
  }
}

/** Pointer events and performance.now() share a clock in every current browser; do not trust it blindly. */
function sampleTime(e: PointerEvent): number {
  const now = performance.now();
  return e.timeStamp > 0 && Math.abs(now - e.timeStamp) < 5000 ? e.timeStamp : now;
}

function Pad({
  value, onChange, constraints: rawConstraints, ink, readOnly = false, aspect, toolbar = 'full', hand: handProp, paper: paperProp,
  label = COPY.padLabel, onLimit, onStrokeStart, ref, className,
}: DrawPadProps) {
  // Callers write constraints inline; compare by content so a new but equal object changes nothing.
  const key = JSON.stringify(rawConstraints ?? null);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  const constraints = useMemo(() => rawConstraints, [key]);

  const [engine] = useState(() => new PadEngine(adoptable(value, aspect), constraints, () => performance.now()));
  const [pad, setPad] = useState(engine.state);
  const [savedHand] = useDrawHand();
  const hand = handProp ?? savedHand;
  const paper = usePaper(paperProp);
  const surface = useRef<InkSurfaceHandle>(null);
  const inkBar = useRef<InkBarHandle>(null);
  const drawer = drawerOf(ink);

  const [rawTool, setRawTool] = useState<DrawTool>({ color: -1, width: 1, erase: false });
  const tool = useMemo(() => fitTool(rawTool, constraints), [rawTool, constraints]);

  // ---- messages: one visible note on the page, one polite live region ----------------------------------------
  const [note, setNote] = useState<{ text: string; n: number } | null>(null);
  const [spoken, setSpoken] = useState('');
  const say = useCallback((text: string) => setSpoken((prev) => (prev === text ? `${text}\u00a0` : text)), []);
  useEffect(() => {
    if (!note) return;
    const timer = setTimeout(() => setNote(null), NOTE_MS);
    return () => clearTimeout(timer);
  }, [note]);

  // ---- the caller's current props, for code that runs outside render -----------------------------------------
  const now = useRef({ onChange, onLimit, onStrokeStart, constraints, readOnly, tool });
  useLayoutEffect(() => {
    now.current = { onChange, onLimit, onStrokeStart, constraints, readOnly, tool };
  });

  /** Drawings handed to onChange that have not come back as `value` yet. */
  const unseen = useRef<Drawing[]>([]);
  const lastValue = useRef(value);
  /** set only during the repaint that follows a stroke: that stroke before simplification */
  const asDrawn = useRef<Stroke | null>(null);

  useLayoutEffect(() => {
    const drainBar = (): void => inkBar.current?.set(engine.inkLeft());
    const port: PadPort = {
      point(stroke, i) {
        const main = surface.current?.ink();
        if (main) renderPoint(main.ctx, stroke, i, main.frame);
        // The tail to the finger moves with every point, so it lives on the wet layer. An eraser has none.
        if (!stroke.erase && i > 0) {
          const wet = surface.current?.wet();
          if (wet) renderTail(wet.ctx, stroke, wet.frame);
        }
        drainBar();
      },
      settled(stroke) {
        // One clean pass takes away the seams of drawing point by point. It uses the points as they were drawn,
        // not the simplified ones, so nothing moves under the finger. A very full page keeps its seams instead.
        if (totalPoints(engine.drawing) <= TIDY_MAX_POINTS) {
          asDrawn.current = stroke;
          surface.current?.repaint();
          asDrawn.current = null;
        } else {
          const main = surface.current?.ink();
          if (main) renderTail(main.ctx, stroke, main.frame);
        }
        surface.current?.clearWet();
      },
      repaint: () => surface.current?.repaint(),
      wiped: () => surface.current?.wipe(prefersReducedMotion()),
      emit(d) {
        unseen.current.push(d);
        now.current.onChange(d);
      },
      limit(limit) {
        sfx.play('tick');
        haptics.medium();
        const text = limitText(limit, now.current.constraints);
        setNote((prev) => ({ text, n: (prev?.n ?? 0) + 1 }));
        say(text);
        now.current.onLimit?.(limit);
      },
      update() {
        setPad(engine.state());
        drainBar();
      },
    };
    engine.port = port;
    port.update();
    return () => {
      if (engine.port === port) engine.port = null;
    };
  }, [engine, say]);

  // ---- props → engine ----------------------------------------------------------------------------------------
  useLayoutEffect(() => engine.setConstraints(constraints), [engine, constraints]);

  useLayoutEffect(() => {
    if (!drawer) return;
    engine.ink = drawer;
    const off = drawer.bind({ clear: () => engine.clear(true) });
    drawer.adopt(engine.drawing);
    return () => {
      off();
      if (engine.ink === drawer) engine.ink = null;
    };
  }, [engine, drawer]);

  useLayoutEffect(() => {
    if (value === lastValue.current) return;
    lastValue.current = value;
    const at = unseen.current.indexOf(value);
    if (at >= 0) {
      unseen.current.splice(0, at + 1); // our own change coming back
      return;
    }
    unseen.current = [];
    engine.adopt(adoptable(value, aspect));
  }, [engine, value, aspect]);
  useLayoutEffect(() => {
    if (aspect !== undefined) engine.setAspect(aspect);
  }, [engine, aspect]);

  // Going read-only commits the stroke in progress.
  useLayoutEffect(() => {
    if (readOnly) engine.up();
  }, [engine, readOnly]);

  // ---- time limit --------------------------------------------------------------------------------------------
  const maxMs = constraints?.maxMs;
  useEffect(() => {
    if (maxMs === undefined || !pad.running || pad.timeUp) return;
    const left = maxMs - engine.clock();
    const timers: ReturnType<typeof setTimeout>[] = [];
    const before = (ms: number, fn: () => void): void => {
      if (left > ms) timers.push(setTimeout(fn, left - ms));
    };
    before(30_000, () => say(COPY.timeLeft(30)));
    before(10_000, () => say(COPY.timeLeft(10)));
    for (let s = 5; s >= 1; s--) {
      before(s * 1000, () => {
        if (!now.current.readOnly && !document.hidden) sfx.play('tick');
      });
    }
    // A timer may fire a moment before the drawing clock gets there: look again until the pad has locked.
    const lock = (): void => {
      engine.expire();
      if (!engine.state().timeUp) timers.push(setTimeout(lock, 5));
    };
    timers.push(setTimeout(lock, Math.max(0, left) + 1));
    return () => timers.forEach(clearTimeout);
  }, [engine, maxMs, pad.running, pad.timeUp, say]);

  // ---- fingers -----------------------------------------------------------------------------------------------
  useEffect(() => {
    const el = surface.current?.element;
    if (!el || readOnly) return;
    let finger: number | null = null;
    let box: DOMRect | null = null;
    /** Read once per event, not once per stroke: if something above the page grows or folds, ink stays under the finger. */
    const measure = (): void => {
      const now = el.getBoundingClientRect();
      if (now.width > 0 || !box) box = now;
    };
    const at = (e: PointerEvent): [number, number] =>
      box ? quantise(e.clientX - box.left, e.clientY - box.top, box.width, box.height) : [0, 0];

    const down = (e: PointerEvent): void => {
      if (finger !== null && engine.active) return; // one pointer draws, the others are ignored
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (e.cancelable) e.preventDefault();
      measure();
      const [x, y] = at(e);
      if (!engine.down(x, y, sampleTime(e), now.current.tool)) return;
      finger = e.pointerId;
      try {
        el.setPointerCapture(e.pointerId);
      } catch {
        /* the pointer is already gone: its pointerup or pointercancel follows */
      }
      now.current.onStrokeStart?.();
    };
    const move = (e: PointerEvent): void => {
      if (e.pointerId !== finger) return;
      measure();
      const samples = e.getCoalescedEvents?.() ?? [];
      for (const s of samples.length > 0 ? samples : [e]) {
        const [x, y] = at(s);
        engine.move(x, y, sampleTime(s));
      }
    };
    const up = (e: PointerEvent): void => {
      if (e.pointerId !== finger) return;
      finger = null;
      if (e.type === 'pointerup') {
        measure();
        const [x, y] = at(e);
        engine.move(x, y, sampleTime(e));
      }
      engine.up();
    };
    const hidden = (): void => {
      if (document.hidden) engine.up();
    };
    el.addEventListener('pointerdown', down);
    el.addEventListener('pointermove', move);
    el.addEventListener('pointerup', up);
    el.addEventListener('pointercancel', up);
    el.addEventListener('lostpointercapture', up);
    document.addEventListener('visibilitychange', hidden);
    return () => {
      el.removeEventListener('pointerdown', down);
      el.removeEventListener('pointermove', move);
      el.removeEventListener('pointerup', up);
      el.removeEventListener('pointercancel', up);
      el.removeEventListener('lostpointercapture', up);
      document.removeEventListener('visibilitychange', hidden);
    };
  }, [engine, readOnly]);

  // ---- tools -------------------------------------------------------------------------------------------------
  const applyTool = useCallback((t: Partial<DrawTool>) => {
    setRawTool((prev) => {
      const c = now.current.constraints;
      const next = { ...fitTool(prev, c) };
      if (t.color !== undefined && allowedColors(c).includes(t.color)) {
        next.color = t.color;
        next.erase = false; // picking a colour puts the eraser away
      }
      if (t.width !== undefined && allowedWidths(c).includes(t.width)) next.width = t.width;
      if (t.erase !== undefined) next.erase = t.erase && eraserAllowed(c);
      return next;
    });
  }, []);
  const undo = useCallback(() => {
    if (!engine.state().canUndo || now.current.readOnly) return;
    engine.undo();
    sfx.play('slide');
  }, [engine]);
  const clear = useCallback(() => {
    if (!engine.state().canClear || now.current.readOnly) return;
    engine.clear();
    sfx.play('whoosh');
  }, [engine]);
  useImperativeHandle(ref, () => ({ undo, clear, setTool: applyTool, getTool: () => ({ ...now.current.tool }) }), [undo, clear, applyTool]);

  // Lines left, announced when the number changes.
  const cap = strokeCap(constraints);
  const linesLeft = cap === undefined ? null : Math.max(0, cap - pad.strokes);
  const announced = useRef(linesLeft);
  useEffect(() => {
    if (announced.current !== linesLeft && linesLeft !== null) say(COPY.linesLeft(linesLeft));
    announced.current = linesLeft;
  }, [linesLeft, say]);

  const paint = useCallback((ctx: CanvasRenderingContext2D, frame: Frame) => {
    const strokes = asDrawn.current ? [...engine.drawing.strokes.slice(0, -1), asDrawn.current] : engine.drawing.strokes;
    for (const s of strokes) renderStroke(ctx, s, frame);
    if (engine.active && pointCount(engine.active) > 0) renderStroke(ctx, engine.active, frame);
  }, [engine]);
  const clock = useCallback(() => engine.clock(), [engine]);

  return (
    <div className={cx('flex w-full flex-col items-center gap-2.5', className)} data-canvas-kit="pad" data-strokes={pad.strokes}>
      {!readOnly && constraints && needsStrip(constraints) && (
        <LimitsStrip constraints={constraints} strokes={pad.strokes} running={pad.running} clock={clock} hand={hand} ink={inkBar} />
      )}
      <InkSurface ref={surface} aspect={pad.aspect} paper={paper} paint={paint} label={label} wetLayer interactive={!readOnly}>
        {!readOnly && pad.strokes === 0 && !pad.drawing && (
          <PadHint paper={paper} tool={tool} timed={maxMs !== undefined && !pad.running && !pad.timeUp} />
        )}
        {ink?.connected && (
          <span className="pointer-events-none absolute top-2.5 left-2.5 flex items-center gap-1.5 rounded-pill bg-surface/85 px-2.5 py-0.5 text-xs font-extrabold text-ink">
            <span aria-hidden="true" className="size-2 rounded-full bg-good" />
            {COPY.live}
          </span>
        )}
        {note && (
          <span key={note.n} aria-hidden="true" className="pointer-events-none absolute inset-x-3 bottom-3 flex justify-center">
            <span className="rounded-pill bg-ink px-3.5 py-1.5 text-center text-sm font-bold text-surface shadow-pop">{note.text}</span>
          </span>
        )}
      </InkSurface>
      {!readOnly && toolbar !== 'none' && (
        <Toolbar
          kind={toolbar} tool={tool} colors={allowedColors(constraints)} widths={allowedWidths(constraints)}
          erasable={eraserAllowed(constraints)} undoable={undoAllowed(constraints)} canUndo={pad.canUndo} canClear={pad.canClear}
          locked={pad.timeUp} hand={hand} paper={paper} onUndo={undo} onClear={clear}
          onTool={(t) => {
            applyTool(t);
            sfx.play('tap');
            haptics.light();
          }}
        />
      )}
      <span className="sr-only" role="status" aria-live="polite">{spoken}</span>
    </div>
  );
}
