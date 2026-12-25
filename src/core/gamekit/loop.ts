// The game loop: fixed-timestep updates with interpolated rendering.
//
// `update(dt)` always receives the same `dt` (default 1/60 s), so game logic behaves identically on
// a 60 Hz and a 120 Hz phone and can be replayed from the same inputs. `render(alpha)` runs once per
// display frame; `alpha` (0..1) says how far the frame is between the last two updates, for smooth
// drawing: `drawX = lerp(prevX, x, alpha)`.
//
// Guards: a frame that took too long (tab was in the background, GC pause) is clamped, and at most
// `maxSteps` updates run per frame — if the device cannot keep up the game slows down instead of
// spiralling. The loop pauses itself while the document is hidden and stops requesting frames
// while paused (zero work on an idle screen).

import { createTimers, type Timers } from './timers';

export interface LoopOptions {
  /** Advance the simulation by exactly `dt` seconds. `time` is total simulated seconds so far. */
  update: (dt: number, time: number) => void;
  /**
   * Draw one frame. `alpha` is the interpolation factor between the previous and the current
   * update (0..1); `frameDt` is the real time since the last frame in seconds (clamped).
   */
  render?: (alpha: number, frameDt: number) => void;
  /** Fixed timestep in seconds. Default 1/60. */
  step?: number;
  /** Most updates per frame before the backlog is dropped (spiral-of-death guard). Default 5. */
  maxSteps?: number;
  /** Longest frame time, in seconds, the loop will try to catch up on. Default 0.25. */
  maxFrame?: number;
  /** Pause while `document.hidden`, resume when visible again. Default true. */
  autoPause?: boolean;
  /** Called when the loop stops advancing (manual pause or hidden tab) and when it resumes. */
  onPause?: () => void;
  onResume?: () => void;
  /** Injectable clock in milliseconds (tests). Default `performance.now`. */
  now?: () => number;
  /** Injectable frame scheduler (tests). Default `requestAnimationFrame` / `cancelAnimationFrame`. */
  requestFrame?: (cb: (timeMs: number) => void) => number;
  cancelFrame?: (handle: number) => void;
}

export interface LoopStats {
  /** Smoothed frames per second. */
  fps: number;
  /** Smoothed real time between frames, ms. */
  frameMs: number;
  /** Longest gap between two frames since the last `resetStats()`, ms. */
  worstFrameMs: number;
  /** Smoothed time spent inside update + render per frame, ms. */
  workMs: number;
  /** Frames rendered since start. */
  frames: number;
  /** Updates run since start. */
  steps: number;
  /** Updates skipped by the spiral guard since start. */
  droppedSteps: number;
}

export interface Loop {
  /** Start (or restart after `stop`). Safe to call twice. */
  start(): void;
  /** Stop completely and detach listeners. `start()` begins again from where time stopped. */
  stop(): void;
  /** Pause / resume without tearing down. Timers and game time freeze while paused. */
  pause(): void;
  resume(): void;
  /** Flip between paused and running; returns the new `paused` value. */
  toggle(): boolean;
  /** True between `start()` and `stop()`. */
  readonly started: boolean;
  /** True while manually paused. */
  readonly paused: boolean;
  /** True when updates are actually happening (started, not paused, tab visible). */
  readonly running: boolean;
  /** Total simulated seconds. */
  readonly time: number;
  /** The fixed step in seconds. */
  readonly step: number;
  /** Game-time timers, advanced once per update before your `update` runs. */
  readonly timers: Timers;
  readonly stats: Readonly<LoopStats>;
  resetStats(): void;
  /**
   * Advance by hand: run `steps` fixed updates (default 1) and one render, regardless of pause
   * state. For tests, "step frame" debugging and turn-based redraws.
   */
  advance(steps?: number): void;
  /** Draw one frame now without advancing (e.g. after a resize while paused). */
  renderNow(): void;
}

const hasDocument = typeof document !== 'undefined';

export function createLoop(options: LoopOptions): Loop {
  const step = options.step && options.step > 0 ? options.step : 1 / 60;
  const maxSteps = Math.max(1, Math.floor(options.maxSteps ?? 5));
  const maxFrame = Math.max(step, options.maxFrame ?? 0.25);
  const autoPause = options.autoPause ?? true;
  const now = options.now ?? (() => (typeof performance !== 'undefined' ? performance.now() : Date.now()));
  const requestFrame =
    options.requestFrame ??
    ((cb: (t: number) => void) =>
      typeof requestAnimationFrame === 'function'
        ? requestAnimationFrame(cb)
        : (setTimeout(() => cb(now()), 16) as unknown as number));
  const cancelFrame =
    options.cancelFrame ??
    ((handle: number) => {
      if (typeof cancelAnimationFrame === 'function') cancelAnimationFrame(handle);
      else clearTimeout(handle);
    });

  const timers = createTimers();
  const stats: LoopStats = { fps: 0, frameMs: 0, worstFrameMs: 0, workMs: 0, frames: 0, steps: 0, droppedSteps: 0 };

  let started = false;
  let paused = false;
  let hidden = false;
  let handle = 0;
  let scheduled = false;
  let last = -1; // ms timestamp of the previous frame; -1 = none yet
  let accumulator = 0;
  let time = 0;
  let wasRunning = false;

  const isRunning = () => started && !paused && !hidden;

  function doUpdate(): void {
    timers.update(step);
    time += step;
    stats.steps++;
    options.update(step, time);
  }

  function frame(): void {
    scheduled = false;
    if (!isRunning()) return;
    const t = now();
    let frameDt = 0;
    if (last >= 0) {
      const rawMs = t - last;
      frameDt = Math.min(Math.max(rawMs, 0) / 1000, maxFrame);
      stats.frameMs = stats.frameMs === 0 ? rawMs : stats.frameMs + (rawMs - stats.frameMs) * 0.1;
      if (rawMs > stats.worstFrameMs) stats.worstFrameMs = rawMs;
      stats.fps = stats.frameMs > 0 ? 1000 / stats.frameMs : 0;
    }
    last = t;
    // A display running at (almost exactly) the step rate gets exactly one update per frame instead
    // of an occasional 0-then-2 stutter caused by sub-millisecond timestamp jitter.
    if (Math.abs(frameDt - step) < 0.0003) frameDt = step;
    accumulator += frameDt;

    let steps = 0;
    // The epsilon keeps a frame that is one float-rounding short of a full step from being skipped.
    while (accumulator >= step - 1e-9 && steps < maxSteps) {
      doUpdate();
      accumulator -= step;
      steps++;
      if (!isRunning()) break; // update() paused or stopped the loop
    }
    if (accumulator >= step && steps >= maxSteps) {
      // Cannot keep up: drop the backlog so the game slows down instead of freezing.
      stats.droppedSteps += Math.floor(accumulator / step);
      accumulator = accumulator % step;
    }
    if (accumulator < 0) accumulator = 0;

    stats.frames++;
    options.render?.(Math.min(1, accumulator / step), frameDt);
    const work = now() - t;
    stats.workMs = stats.workMs + (work - stats.workMs) * 0.1;
    schedule();
  }

  function schedule(): void {
    if (scheduled || !isRunning()) return;
    scheduled = true;
    handle = requestFrame(frame);
  }

  function unschedule(): void {
    if (!scheduled) return;
    scheduled = false;
    cancelFrame(handle);
  }

  /** Reconcile after any state change: start/stop frames and fire the pause/resume callbacks. */
  function sync(): void {
    const running = isRunning();
    if (running === wasRunning) return;
    wasRunning = running;
    if (running) {
      last = -1; // never count paused time as a long frame
      options.onResume?.();
      schedule();
    } else {
      unschedule();
      options.onPause?.();
    }
  }

  function onVisibility(): void {
    hidden = autoPause && hasDocument && document.hidden;
    sync();
  }

  const loop: Loop = {
    start() {
      if (started) return;
      started = true;
      if (autoPause && hasDocument) {
        document.addEventListener('visibilitychange', onVisibility);
        hidden = document.hidden;
      }
      // First start is not a "resume": prime the state without firing callbacks.
      wasRunning = isRunning();
      last = -1;
      schedule();
    },
    stop() {
      if (!started) return;
      started = false;
      if (autoPause && hasDocument) document.removeEventListener('visibilitychange', onVisibility);
      unschedule();
      wasRunning = false;
      hidden = false;
      accumulator = 0;
    },
    pause() {
      if (paused) return;
      paused = true;
      sync();
    },
    resume() {
      if (!paused) return;
      paused = false;
      sync();
    },
    toggle() {
      if (paused) loop.resume();
      else loop.pause();
      return paused;
    },
    get started() {
      return started;
    },
    get paused() {
      return paused;
    },
    get running() {
      return isRunning();
    },
    get time() {
      return time;
    },
    step,
    timers,
    stats,
    resetStats() {
      stats.fps = 0;
      stats.frameMs = 0;
      stats.worstFrameMs = 0;
      stats.workMs = 0;
      stats.frames = 0;
      stats.steps = 0;
      stats.droppedSteps = 0;
    },
    advance(steps = 1) {
      for (let i = 0; i < steps; i++) doUpdate();
      options.render?.(1, 0); // alpha 1 = exactly the state the last update produced
    },
    renderNow() {
      options.render?.(Math.min(1, accumulator / step), 0);
    },
  };
  return loop;
}
