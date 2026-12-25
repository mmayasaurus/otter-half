import { useEffect, useRef, useState } from 'react';

/** Runs from 0 to 1 with an ease-out once `run` is true. `instant` shows the end at once. */
export function useProgress(run: boolean, instant: boolean, opts: { delay: number; ms: number; steps: number; onStep: (step: number) => void }): number {
  const [value, setValue] = useState(0);
  const { delay, ms, steps } = opts;
  const onStep = useRef(opts.onStep);
  useEffect(() => {
    onStep.current = opts.onStep;
  });
  useEffect(() => {
    if (!run || instant) return undefined;
    const from = performance.now() + delay;
    let step = 0;
    let frame = requestAnimationFrame(function tick(at) {
      const t = Math.max(0, Math.min(1, (at - from) / ms));
      setValue(1 - (1 - t) ** 3);
      const next = Math.floor(t * steps);
      if (next > step) {
        step = next;
        onStep.current(step);
      }
      if (t < 1) frame = requestAnimationFrame(tick);
    });
    return () => {
      cancelAnimationFrame(frame);
      setValue(0);
    };
  }, [run, instant, delay, ms, steps]);
  return instant ? 1 : value;
}
