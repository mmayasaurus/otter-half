// Canvas Kit — the watcher's view: the partner's ink as it is drawn, played out in its own rhythm.
import { useCallback, useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { prefersReducedMotion } from '@/core/fx';
import { useSession } from '@/core/sdk';
import { cx } from '@/core/ui';
import { COPY, LIMITS, PALETTE, PALETTE_DARK, TIDY_MAX_POINTS } from './constants';
import { isBlank } from './drawing';
import { strokePoints } from './geometry';
import { InkSurface } from './InkSurface';
import type { InkSurfaceHandle } from './InkSurface';
import type { WatchRedraw } from './liveProtocol';
import { PenTip } from './PenTip';
import type { PenTipHandle } from './PenTip';
import { Playout } from './playout';
import { renderSamples, renderStroke } from './render';
import type { Frame } from './render';
import { usePaper } from './theme';
import type { LiveCanvasProps } from './types';
import { watcherOf } from './useLiveInk';

const nothing = (): (() => void) => () => undefined;
const never = (): boolean => false;

export function LiveCanvas({ ink, aspect, label = COPY.liveLabel, paper: paperProp, className }: LiveCanvasProps) {
  const core = watcherOf(ink);
  const { partner } = useSession();
  const paper = usePaper(paperProp);
  const surface = useRef<InkSurfaceHandle>(null);
  const pen = useRef<PenTipHandle>(null);
  const latestInk = useRef(ink);
  useLayoutEffect(() => {
    latestInk.current = ink;
  });

  const [playout] = useState(() => new Playout({
    settle(stroke, line, from, to) {
      const main = surface.current?.ink();
      if (main) renderSamples(main.ctx, stroke, line, from, to, main.frame);
    },
    loose(stroke, line, from, to) {
      if (to <= from || stroke.erase) {
        surface.current?.clearWet();
        return;
      }
      const wet = surface.current?.wet();
      if (wet) renderSamples(wet.ctx, stroke, line, Math.max(1, from), to, wet.frame);
    },
    pen: (x, y) => pen.current?.move(x, y),
    lift: () => pen.current?.lift(prefersReducedMotion()),
  }));

  /** What the view needs from the ink outside the canvas. `aspect` is null until a drawer has been met. */
  const read = useCallback((): { aspect: 1 | 0.8 | null; blank: boolean; strokes: number } => {
    const d = latestInk.current.snapshot();
    const met = core ? core.getState().s !== null : true;
    return { aspect: met ? d.aspect : null, blank: isBlank(d), strokes: d.strokes.length };
  }, [core]);
  const [page, setPage] = useState({ aspect: null as 1 | 0.8 | null, blank: true, strokes: 0 });

  /** Everything received so far, at once: after a snapshot, an undo, a resize or a theme change. */
  const paint = useCallback((ctx: CanvasRenderingContext2D, frame: Frame) => {
    const strokes = core ? core.getState().strokes : latestInk.current.snapshot().strokes;
    for (const s of strokes) if (s.pts.length >= 3) renderStroke(ctx, s, frame);
    if (core) playout.shown(core.getState()); // paints the stroke in progress
  }, [core, playout]);

  useEffect(() => {
    let frame = 0;
    let last = 0;
    /** Everything has been played and no line is in progress: one clean pass takes away the seams of drawing in steps. */
    const tidy = (): void => {
      const state = core?.getState();
      if (state && !state.active && strokePoints(state.strokes) <= TIDY_MAX_POINTS) surface.current?.repaint();
    };
    const tick = (t: number): void => {
      const more = playout.advance(last ? t - last : 16);
      last = more ? t : 0;
      frame = more ? requestAnimationFrame(tick) : 0;
      if (!more) tidy();
    };
    const stop = (): void => {
      cancelAnimationFrame(frame);
      frame = 0;
      last = 0;
    };
    const onChange = (redraw: WatchRedraw): void => {
      if (redraw === 'append' && core) {
        playout.append(core.getState());
        if (prefersReducedMotion()) {
          stop();
          playout.finish();
          tidy();
        } else if (!frame) {
          frame = requestAnimationFrame(tick);
        }
      } else {
        stop();
        pen.current?.hide();
        if (redraw === 'clear') {
          if (core) playout.shown(core.getState());
          surface.current?.wipe(prefersReducedMotion());
        } else {
          surface.current?.repaint();
        }
      }
      const next = read();
      setPage((prev) => (prev.aspect === next.aspect && prev.blank === next.blank && prev.strokes === next.strokes ? prev : next));
    };
    onChange('full');
    const off = core ? core.onChange(onChange) : latestInk.current.onChange(() => onChange('full'));
    return () => {
      off();
      stop();
    };
  }, [core, playout, read]);

  const catchingUp = useSyncExternalStore(
    core?.subscribeStatus ?? nothing, core ? () => core.getStatus().catchingUp : never, never,
  );

  // "Resting" only after a real silence: not in the first moments, while the two phones say hello.
  const [resting, setResting] = useState(false);
  useEffect(() => {
    if (ink.connected) {
      setResting(false);
      return;
    }
    const timer = setTimeout(() => setResting(true), page.aspect === null ? LIMITS.CONNECT_TIMEOUT_MS : 0);
    return () => clearTimeout(timer);
  }, [ink.connected, page.aspect]);

  return (
    <div className={cx('flex w-full flex-col items-center gap-2', className)} data-canvas-kit="live" data-strokes={page.strokes}>
      <InkSurface ref={surface} aspect={page.aspect ?? aspect ?? 1} paper={paper} paint={paint} label={label} wetLayer>
        {page.blank && !catchingUp && (
          <span
            className="pointer-events-none absolute inset-0 grid place-items-center px-8 text-center font-display text-lg leading-snug opacity-70"
            style={{ color: (paper === 'dark' ? PALETTE_DARK : PALETTE)[0] }}
          >
            {partner ? COPY.liveWaiting(partner.name) : COPY.liveWaitingNoName}
          </span>
        )}
        {catchingUp && (
          <span role="status" className="pointer-events-none absolute inset-0 grid place-items-center">
            <span className="absolute inset-0 animate-pulse bg-surface/45 motion-reduce:animate-none" />
            <span className="relative rounded-pill bg-surface px-3.5 py-1.5 text-sm font-bold text-ink-2 shadow-card">{COPY.liveCatchingUp}</span>
          </span>
        )}
        <PenTip ref={pen} color={partner?.color ?? 'var(--color-accent)'} />
      </InkSurface>
      {/* room for two lines is kept, so the page never jumps */}
      <p role="status" className="min-h-10 text-center text-sm leading-5 text-balance text-ink-2">{resting ? COPY.liveResting : ''}</p>
    </div>
  );
}
