// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest';
import { createLoop, type LoopOptions } from './loop';

const STEP = 1 / 60;

/** A loop with a hand-cranked clock: `tick(ms)` advances time and delivers one display frame. */
function rig(options: Partial<LoopOptions> = {}) {
  let time = 1000;
  let pending: (() => void) | null = null;
  const alphas: number[] = [];
  const update = vi.fn();
  const loop = createLoop({
    update,
    render: (alpha) => alphas.push(alpha),
    now: () => time,
    requestFrame: (cb) => {
      pending = () => cb(time);
      return 1;
    },
    cancelFrame: () => {
      pending = null;
    },
    ...options,
  });
  return {
    loop,
    update: (options.update as typeof update) ?? update,
    alphas,
    waiting: () => pending !== null,
    tick(ms: number) {
      time += ms;
      const run = pending;
      pending = null;
      run?.();
    },
  };
}

function setHidden(hidden: boolean) {
  Object.defineProperty(document, 'hidden', { configurable: true, get: () => hidden });
  document.dispatchEvent(new Event('visibilitychange'));
}
afterEach(() => setHidden(false));

describe('createLoop', () => {
  it('runs one update per 60 Hz frame, always with the same dt', () => {
    const r = rig();
    r.loop.start();
    r.tick(0);
    for (let i = 0; i < 60; i++) r.tick(i % 2 ? 16.6 : 16.7); // jittery timestamps
    expect(r.update).toHaveBeenCalledTimes(60);
    for (const [dt] of r.update.mock.calls) expect(dt).toBe(STEP);
    expect(r.loop.time).toBeCloseTo(1, 9);
  });

  it('simulates the same amount of time at 30, 90, 120 and 144 Hz', () => {
    for (const hz of [30, 90, 120, 144]) {
      const r = rig();
      r.loop.start();
      r.tick(0);
      for (let i = 0; i < hz * 2; i++) r.tick(1000 / hz);
      expect(Math.abs(r.update.mock.calls.length - 120), `${hz} Hz`).toBeLessThanOrEqual(1);
      expect(r.alphas.every((a) => a >= 0 && a <= 1)).toBe(true);
    }
  });

  it('interpolates between updates', () => {
    const r = rig({ step: 0.1 });
    r.loop.start();
    r.tick(0);
    r.tick(150);
    expect(r.update).toHaveBeenCalledTimes(1);
    expect(r.alphas.at(-1)).toBeCloseTo(0.5, 6);
  });

  it('drops the backlog instead of spiralling, and clamps huge frames', () => {
    const r = rig({ maxSteps: 5 });
    r.loop.start();
    r.tick(0);
    r.tick(60_000);
    expect(r.update).toHaveBeenCalledTimes(5);
    expect(r.loop.stats.droppedSteps).toBe(10); // 0.25 s clamp = 15 steps, 5 run
    r.tick(1000 / 60);
    expect(r.update.mock.calls.length).toBeLessThanOrEqual(7); // back to normal at once
  });

  it('pause stops frames and time; resume does not count the gap', () => {
    const onPause = vi.fn();
    const onResume = vi.fn();
    const r = rig({ onPause, onResume });
    r.loop.start();
    r.tick(0);
    r.tick(1000 / 60);
    r.loop.pause();
    expect([r.waiting(), r.loop.running, r.loop.paused]).toEqual([false, false, true]);
    r.tick(5000);
    r.loop.resume();
    r.tick(0);
    r.tick(1000 / 60);
    expect(r.update).toHaveBeenCalledTimes(2);
    expect([onPause.mock.calls.length, onResume.mock.calls.length]).toEqual([1, 1]);
    expect(r.loop.toggle()).toBe(true);
  });

  it('pauses while the page is hidden, independently of the manual pause', () => {
    const r = rig();
    r.loop.start();
    r.tick(0);
    setHidden(true);
    expect([r.loop.running, r.loop.paused, r.waiting()]).toEqual([false, false, false]);
    r.loop.pause();
    setHidden(false);
    expect(r.loop.running).toBe(false); // still paused by hand
    r.loop.resume();
    expect(r.loop.running).toBe(true);
    r.loop.stop();
    setHidden(true);
    setHidden(false);
    expect(r.waiting()).toBe(false); // listener is gone
  });

  it('an update may pause or stop the loop mid-frame', () => {
    const update = vi.fn(() => r.loop.pause());
    const r = rig({ update });
    r.loop.start();
    r.tick(0);
    r.tick(80);
    expect(update).toHaveBeenCalledTimes(1);
    expect(r.waiting()).toBe(false);
  });

  it('timers follow game time and advance() works while paused', () => {
    const fired: number[] = [];
    const r = rig();
    r.loop.start();
    r.loop.pause();
    r.loop.timers.after(0.5, () => fired.push(r.loop.timers.time));
    r.loop.advance(29);
    expect(fired).toEqual([]);
    r.loop.advance(2);
    expect(fired[0]).toBeCloseTo(0.5, 6);
    expect(r.alphas.at(-1)).toBe(1);
  });

  it('start and stop are idempotent and restartable', () => {
    const r = rig();
    r.loop.start();
    r.loop.start();
    r.tick(0);
    r.tick(1000 / 60);
    expect(r.update).toHaveBeenCalledTimes(1);
    r.loop.stop();
    r.loop.stop();
    expect(r.waiting()).toBe(false);
    r.loop.start();
    r.tick(0);
    r.tick(1000 / 60);
    expect(r.update).toHaveBeenCalledTimes(2);
  });
});
