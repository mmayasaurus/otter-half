// useGameLoop: the fixed-step loop as a React hook, for games that are not drawn with <GameCanvas>
// (DOM / SVG boards with a timer, physics toys, anything that needs steady ticks).

import { useEffect, useRef, useState } from 'react';
import { createLoop, type Loop, type LoopOptions } from './loop';

export interface UseGameLoopOptions {
  /** Fixed-step simulation callback; `dt` is always `step` seconds. */
  update: (dt: number, time: number) => void;
  /** Once per display frame; `alpha` 0..1 interpolates between the last two updates. */
  render?: (alpha: number, frameDt: number) => void;
  /** Fixed step in seconds. Default 1/60. Read once on mount. */
  step?: number;
  /** Pause without unmounting. Default false. */
  paused?: boolean;
  /** Start automatically on mount. Default true. */
  autoStart?: boolean;
  /** Advanced loop settings (read once on mount). */
  maxSteps?: LoopOptions['maxSteps'];
  maxFrame?: LoopOptions['maxFrame'];
  autoPause?: LoopOptions['autoPause'];
  onPause?: () => void;
  onResume?: () => void;
}

/**
 * Run a game loop for the lifetime of the component. The callbacks may be new functions on every
 * render — the loop always calls the latest ones. Returns the `Loop` (stable for the component's
 * life) for `pause()`, `timers`, `stats` …
 *
 *     const loop = useGameLoop({ update: (dt) => world.step(dt), render: () => draw(world), paused });
 */
export function useGameLoop(options: UseGameLoopOptions): Loop {
  const latest = useRef(options);
  latest.current = options;

  const [loop] = useState(() =>
    createLoop({
      step: options.step,
      maxSteps: options.maxSteps,
      maxFrame: options.maxFrame,
      autoPause: options.autoPause,
      update: (dt, time) => latest.current.update(dt, time),
      render: (alpha, frameDt) => latest.current.render?.(alpha, frameDt),
      onPause: () => latest.current.onPause?.(),
      onResume: () => latest.current.onResume?.(),
    }),
  );

  useEffect(() => {
    if (latest.current.autoStart !== false) loop.start();
    return () => loop.stop();
  }, [loop]);

  useEffect(() => {
    if (options.paused) loop.pause();
    else loop.resume();
  }, [loop, options.paused]);

  return loop;
}
