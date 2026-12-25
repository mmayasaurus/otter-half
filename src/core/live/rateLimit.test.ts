import { describe, expect, it } from 'vitest';
import { createLatestThrottle, createRateLimiter, type TimerApi } from './rateLimit';

function fakeTime() {
  let t = 0;
  let nextId = 1;
  const jobs = new Map<number, { at: number; fn: () => void; every?: number }>();
  const timers: TimerApi = {
    setTimeout: (fn, ms) => {
      jobs.set(nextId, { at: t + ms, fn });
      return nextId++;
    },
    clearTimeout: (h) => void jobs.delete(h as number),
    setInterval: (fn, ms) => {
      jobs.set(nextId, { at: t + ms, fn, every: ms });
      return nextId++;
    },
    clearInterval: (h) => void jobs.delete(h as number),
  };
  const advance = (ms: number): void => {
    const end = t + ms;
    for (;;) {
      let due: [number, { at: number; fn: () => void; every?: number }] | null = null;
      for (const e of jobs) if (e[1].at <= end && (!due || e[1].at < due[1].at)) due = e;
      if (!due) break;
      t = due[1].at;
      if (due[1].every) due[1].at += due[1].every;
      else jobs.delete(due[0]);
      due[1].fn();
    }
    t = end;
  };
  return { now: () => t, timers, advance };
}

describe('createRateLimiter', () => {
  it('allows a burst, then the sustained rate', () => {
    const time = fakeTime();
    const limiter = createRateLimiter({ perSecond: 10, burst: 3, now: time.now });
    expect([limiter.take(), limiter.take(), limiter.take(), limiter.take()]).toEqual([true, true, true, false]);
    expect(limiter.ready()).toBe(false);
    expect(limiter.waitMs()).toBe(100);
    time.advance(100);
    expect(limiter.take()).toBe(true);
    expect(limiter.take()).toBe(false);
  });

  it('never stores more than the burst', () => {
    const time = fakeTime();
    const limiter = createRateLimiter({ perSecond: 5, burst: 2, now: time.now });
    limiter.take();
    limiter.take();
    time.advance(60_000);
    expect([limiter.take(), limiter.take(), limiter.take()]).toEqual([true, true, false]);
  });

  it('sustains exactly perSecond over a long run', () => {
    const time = fakeTime();
    const limiter = createRateLimiter({ perSecond: 20, burst: 1, now: time.now });
    let sent = 0;
    for (let i = 0; i < 10_000; i++) {
      if (limiter.take()) sent++;
      time.advance(1);
    }
    expect(sent).toBeGreaterThanOrEqual(199);
    expect(sent).toBeLessThanOrEqual(201);
  });

  it('defaults the burst to perSecond, survives a clock that jumps back, and resets', () => {
    let t = 1000;
    const limiter = createRateLimiter({ perSecond: 2, now: () => t });
    expect([limiter.take(), limiter.take(), limiter.take()]).toEqual([true, true, false]);
    t = 0;
    expect(limiter.take()).toBe(false);
    t = 500;
    expect(limiter.take()).toBe(true);
    limiter.reset();
    expect(limiter.waitMs()).toBe(0);
    expect([limiter.take(), limiter.take(), limiter.take()]).toEqual([true, true, false]);
  });
});

describe('createLatestThrottle', () => {
  it('emits the first change at once and collapses the rest of the interval into one trailing emit', () => {
    const time = fakeTime();
    const emitted: number[] = [];
    let value = 0;
    const throttle = createLatestThrottle(100, () => emitted.push(value), time.now, time.timers);
    value = 1;
    throttle.push();
    expect(emitted).toEqual([1]);
    value = 2;
    throttle.push();
    value = 3;
    throttle.push();
    expect(throttle.pending()).toBe(true);
    expect(emitted).toEqual([1]);
    time.advance(99);
    expect(emitted).toEqual([1]);
    time.advance(1);
    expect(emitted).toEqual([1, 3]);
    expect(throttle.pending()).toBe(false);
  });

  it('holds a steady stream to the interval', () => {
    const time = fakeTime();
    let emits = 0;
    const throttle = createLatestThrottle(100, () => emits++, time.now, time.timers);
    for (let i = 0; i < 1000; i++) {
      throttle.push();
      time.advance(1);
    }
    // One leading emit at t=0, then one per 100 ms: 10 or 11 over a second, never the 1000 that were pushed.
    expect(emits).toBeGreaterThanOrEqual(10);
    expect(emits).toBeLessThanOrEqual(11);
  });

  it('flush sends immediately and restarts the interval; cancel drops a pending emit', () => {
    const time = fakeTime();
    let emits = 0;
    const throttle = createLatestThrottle(100, () => emits++, time.now, time.timers);
    throttle.push();
    throttle.push();
    throttle.flush();
    expect(emits).toBe(2);
    expect(throttle.pending()).toBe(false);
    time.advance(50);
    throttle.push();
    expect(emits).toBe(2);
    throttle.cancel();
    time.advance(500);
    expect(emits).toBe(2);
    throttle.push();
    expect(emits).toBe(3);
  });
});
