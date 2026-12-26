// Canvas Kit — a time-faithful replay: the doodle unfolds the way it was drawn.
import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { Pause, Play, RotateCcw, SkipForward } from 'lucide-react';
import { prefersReducedMotion, useReducedMotion } from '@/core/fx';
import { useSession } from '@/core/sdk';
import { cx, IconButton, Slider } from '@/core/ui';
import { COPY, LIMITS, PALETTE, PALETTE_DARK } from './constants';
import { emptyDrawing, isBlank } from './drawing';
import { InkSurface } from './InkSurface';
import type { InkSurfaceHandle } from './InkSurface';
import { readValue } from './padEngine';
import { PenTip } from './PenTip';
import type { PenTipHandle } from './PenTip';
import { Player } from './player';
import { renderSamples, renderStroke } from './render';
import type { Frame } from './render';
import { usePaper } from './theme';
import { cursorAt, isUntimed, planReplay } from './timeline';
import type { DrawingReplayProps } from './types';

type Speed = 1 | 2 | 4;
const NEXT: Record<Speed, Speed> = { 1: 2, 2: 4, 4: 1 };
/** the scrubber and onProgress move at most this often (ms) */
const REPORT_MS = 100;

/** The corner button over the page. On a small page only its icon shows; the name stays for screen readers. */
const corner = '@container pointer-events-none absolute inset-0';
const cornerText = 'sr-only @min-[240px]:not-sr-only';
const cornerButton =
  'pointer-events-auto absolute right-2.5 bottom-2.5 flex min-w-11 justify-center min-h-11 items-center gap-1.5 rounded-pill bg-surface px-3 text-sm font-extrabold text-ink shadow-card transition-transform active:scale-95';

export function DrawingReplay({
  drawing: source, alt, speed: speedProp = 1, autoPlay = true, scrub = false, skippable = false, gapCap = LIMITS.GAP_CAP,
  penTip = true, tipColor, paper: paperProp, onEnd, onProgress, className,
}: DrawingReplayProps) {
  const drawing = useMemo(() => readValue(source) ?? emptyDrawing(), [source]);
  const plan = useMemo(() => planReplay(drawing, gapCap), [drawing, gapCap]);
  const blank = isBlank(drawing);
  /** nothing to play: a blank page, or a preview without timing */
  const still = blank || isUntimed(drawing);
  const reduced = useReducedMotion();
  const paper = usePaper(paperProp);
  const { partner } = useSession();
  const surface = useRef<InkSurfaceHandle>(null);
  const pen = useRef<PenTipHandle>(null);

  const [speed, setSpeed] = useState<Speed>(speedProp);
  useEffect(() => setSpeed(speedProp), [speedProp]);

  const player = useMemo(() => new Player(plan.total), [plan]);
  /** what the controls show; the picture itself never waits for a render */
  const [view, setView] = useState({ at: 0, playing: false, started: false });
  const show = useCallback(() => {
    setView((prev) => {
      const next = { at: player.at, playing: player.playing, started: prev.started || player.playing };
      return next.at === prev.at && next.playing === prev.playing && next.started === prev.started ? prev : next;
    });
  }, [player]);

  const now = useRef({ speed, onEnd, onProgress });
  useLayoutEffect(() => {
    now.current = { speed, onEnd, onProgress };
  });
  const ended = useRef(false);
  const end = useCallback(() => {
    if (ended.current) return;
    ended.current = true;
    now.current.onEnd?.();
  }, []);

  // ---- painting ----------------------------------------------------------------------------------------------
  /** strokes complete on the canvas, and samples of the next one */
  const drawn = useRef({ done: 0, samples: 0 });

  const paintTo = useCallback((ctx: CanvasRenderingContext2D, frame: Frame, T: number) => {
    const c = cursorAt(plan, T);
    const from = drawn.current;
    for (let k = from.done; k < c.done; k++) {
      const s = plan.strokes[k];
      const started = k === from.done ? from.samples : 0;
      renderSamples(ctx, s.stroke, s.line, started, s.line.length / 3, frame);
    }
    const sofar = c.done === from.done ? from.samples : 0;
    if (c.drawing >= 0 && c.samples > 0) {
      const s = plan.strokes[c.drawing];
      renderSamples(ctx, s.stroke, s.line, sofar, c.samples, frame, c.pen);
      drawn.current = { done: c.done, samples: c.samples };
    } else {
      drawn.current = { done: c.done, samples: c.done === from.done ? sofar : 0 };
    }
    if (c.pen) pen.current?.move(c.pen.x, c.pen.y);
    else pen.current?.lift(prefersReducedMotion());
  }, [plan]);

  const paint = useCallback((ctx: CanvasRenderingContext2D, frame: Frame) => {
    if (still) {
      for (const s of drawing.strokes) renderStroke(ctx, s, frame);
      return;
    }
    drawn.current = { done: 0, samples: 0 };
    paintTo(ctx, frame, player.at);
  }, [still, drawing, paintTo, player]);

  // ---- a new drawing, or the first one -----------------------------------------------------------------------
  const wish = useRef({ autoPlay, reduced });
  useLayoutEffect(() => {
    wish.current = { autoPlay, reduced };
  });
  useLayoutEffect(() => {
    const { autoPlay: auto, reduced: calm } = wish.current;
    player.restart();
    player.pause();
    if (!still && calm) player.seek(player.total);
    else if (!still && auto) player.play();
    pen.current?.hide();
    surface.current?.repaint();
    setView({ at: player.at, playing: player.playing, started: player.playing });
    if (!still && !calm) return;
    // Nothing moves, but the game around it does: the end still comes.
    const timer = setTimeout(end, LIMITS.END_HOLD);
    return () => clearTimeout(timer);
  }, [player, still, end]);

  // ---- the loop ----------------------------------------------------------------------------------------------
  useEffect(() => {
    if (!view.playing || still) return;
    let frame = 0;
    let last = performance.now();
    let reported = -Infinity;
    const report = (t: number): void => {
      reported = t;
      show();
      now.current.onProgress?.(plan.total > 0 ? player.at / plan.total : 1);
    };
    const tick = (): void => {
      const t = performance.now();
      const finished = player.tick(t - last, now.current.speed);
      last = t;
      const main = surface.current?.ink();
      if (main) paintTo(main.ctx, main.frame, player.at);
      if (finished || t - reported >= REPORT_MS) report(t);
      if (finished) {
        surface.current?.repaint(); // one clean pass: no seams from drawing in steps
        end();
      }
      if (player.playing) frame = requestAnimationFrame(tick);
    };
    const visibility = (): void => {
      cancelAnimationFrame(frame);
      if (document.hidden) return;
      last = performance.now(); // time away does not count
      frame = requestAnimationFrame(tick);
    };
    document.addEventListener('visibilitychange', visibility);
    if (!document.hidden) frame = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(frame);
      document.removeEventListener('visibilitychange', visibility);
    };
  }, [view.playing, still, player, plan, paintTo, show, end]);

  // ---- controls ----------------------------------------------------------------------------------------------
  const resume = useRef(false);
  const play = (): void => {
    const again = player.at >= player.total;
    player.play();
    if (again) surface.current?.repaint();
    show();
  };
  const pause = (): void => {
    player.pause();
    show();
  };
  const seek = (at: number): void => {
    if (player.playing) {
      resume.current = true;
      player.pause();
    }
    player.seek(at);
    pen.current?.hide();
    surface.current?.repaint();
    show();
    now.current.onProgress?.(plan.total > 0 ? player.at / plan.total : 1);
  };
  const release = (): void => {
    if (!resume.current) return;
    resume.current = false;
    if (player.at < player.total) player.play();
    show();
  };

  const atEnd = view.at >= plan.total;
  const seconds = Math.round(plan.total / 1000);
  const playLabel = !atEnd ? COPY.play : view.started ? COPY.watchAgain : COPY.playItBack;
  const PlayIcon = atEnd ? RotateCcw : Play;

  return (
    <div className={cx('flex w-full flex-col items-center gap-2', className)} data-canvas-kit="replay" data-playing={view.playing}>
      <InkSurface ref={surface} aspect={drawing.aspect} paper={paper} paint={paint} label={alt}>
        {blank && (
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 grid place-items-center p-4 text-center font-display text-xl opacity-55"
            style={{ color: (paper === 'dark' ? PALETTE_DARK : PALETTE)[0] }}
          >
            {COPY.blankReplay}
          </span>
        )}
        {penTip && !still && <PenTip ref={pen} color={tipColor ?? partner?.color ?? 'var(--color-accent)'} />}
        {!still && !view.playing && !scrub && (
          <span className={corner}>
            <button type="button" className={cornerButton} onClick={play}>
              <PlayIcon size={18} aria-hidden="true" />
              <span className={cornerText}>{playLabel}</span>
            </button>
          </span>
        )}
        {!still && view.playing && skippable && !atEnd && (
          <span className={corner}>
            <button
              type="button" className={cornerButton}
              onClick={() => {
                player.skip();
                show();
              }}
            >
              <span className={cornerText}>{COPY.skip}</span>
              <SkipForward size={18} aria-hidden="true" />
            </button>
          </span>
        )}
      </InkSurface>
      {scrub && !still && (
        <div className="flex w-full items-center gap-2" data-canvas-kit="scrubber">
          <IconButton
            variant="tone"
            icon={view.playing ? Pause : PlayIcon}
            label={view.playing ? COPY.pause : playLabel}
            onClick={view.playing ? pause : play}
          />
          <div className="min-w-0 flex-1" onPointerUp={release} onPointerCancel={release}>
            <Slider
              label={COPY.position} hideLabel showValue={false} min={0} max={Math.max(1, plan.total)} step={10}
              value={view.at} onChange={seek} onCommit={release}
              formatValue={(v) => COPY.positionText(Math.round(v / 1000), seconds)}
            />
          </div>
          <button
            type="button" aria-label={COPY.speedLabel(speed)} onClick={() => setSpeed(NEXT[speed])}
            className="nums grid h-11 min-w-12 place-items-center rounded-2xl bg-surface-2 font-extrabold text-ink transition-transform active:scale-90"
          >
            {speed}x
          </button>
        </div>
      )}
    </div>
  );
}
