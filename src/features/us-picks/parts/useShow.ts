// A little film strip: steps that run one after the other, drawn frame by frame. Used by the coin and the wheel.
import { useEffect, useRef } from 'react';

export interface Step { ms: number; /** t runs from 0 to 1 */ frame(t: number): void; end?(): void }

/** Plays when `play` turns true, once; stops cleanly when the screen goes away. */
export function useShow(play: boolean, steps: () => Step[], gapMs: number, done: () => void): void {
  const latest = useRef({ steps, done });
  useEffect(() => {
    latest.current = { steps, done };
  });
  useEffect(() => {
    if (!play) return;
    const strip = latest.current.steps();
    let raf = 0;
    let timer: ReturnType<typeof setTimeout> | undefined;
    const run = (i: number): void => {
      const step = strip[i];
      if (!step) return latest.current.done();
      const from = performance.now();
      const tick = (at: number): void => {
        const t = Math.min(1, Math.max(0, (at - from) / step.ms));
        step.frame(t);
        if (t < 1) raf = requestAnimationFrame(tick);
        else {
          step.end?.();
          timer = setTimeout(() => run(i + 1), gapMs);
        }
      };
      raf = requestAnimationFrame(tick);
    };
    run(0);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(timer);
    };
  }, [play, gapMs]);
}
export const easeOutCubic = (t: number): number => 1 - (1 - t) ** 3;
