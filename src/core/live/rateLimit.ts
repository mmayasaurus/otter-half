// A small message-rate limiter (token bucket) and a latest-wins throttle. Clocks and timers are injectable so the
// maths is unit-testable.

export interface TimerApi {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(handle: unknown): void;
  setInterval(fn: () => void, ms: number): unknown;
  clearInterval(handle: unknown): void;
}

export const realTimers: TimerApi = {
  setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
  clearTimeout: (h) => globalThis.clearTimeout(h as ReturnType<typeof globalThis.setTimeout>),
  setInterval: (fn, ms) => globalThis.setInterval(fn, ms),
  clearInterval: (h) => globalThis.clearInterval(h as ReturnType<typeof globalThis.setInterval>),
};

const localNow = (): number => (typeof performance !== 'undefined' ? performance.now() : Date.now());

export interface RateLimiterOptions {
  /** Sustained messages per second. */
  perSecond: number;
  /** How many messages may go out back-to-back after a quiet spell. Default: `perSecond` (at least 1). */
  burst?: number;
  /** Monotonic millisecond clock. Default: `performance.now()`. */
  now?: () => number;
}

export interface RateLimiter {
  /** Take one token. `true` = send now; `false` = over the limit (drop, queue or coalesce — your call). */
  take(): boolean;
  /** Would `take()` succeed right now? Does not consume. */
  ready(): boolean;
  /** Milliseconds until the next token (0 when one is available). */
  waitMs(): number;
  /** Refill completely (e.g. at the start of a round). */
  reset(): void;
}

/** Token bucket: `perSecond` sustained, `burst` back-to-back. */
export function createRateLimiter(opts: RateLimiterOptions): RateLimiter {
  const perSecond = Math.max(0.001, opts.perSecond);
  const burst = Math.max(1, opts.burst ?? Math.ceil(perSecond));
  const now = opts.now ?? localNow;
  let tokens = burst;
  let last = now();

  const refill = (): void => {
    const t = now();
    const dt = t - last;
    if (dt > 0) {
      tokens = Math.min(burst, tokens + (dt / 1000) * perSecond);
      last = t;
    } else if (dt < 0) {
      last = t; // the clock went backwards: do not punish, do not reward
    }
  };

  return {
    take() {
      refill();
      if (tokens >= 1) {
        tokens -= 1;
        return true;
      }
      return false;
    },
    ready() {
      refill();
      return tokens >= 1;
    },
    waitMs() {
      refill();
      return tokens >= 1 ? 0 : Math.ceil(((1 - tokens) / perSecond) * 1000);
    },
    reset() {
      tokens = burst;
      last = now();
    },
  };
}

export interface LatestThrottle {
  /** Something changed: emit now if the interval has passed, otherwise once when it has (latest wins). */
  push(): void;
  /** Emit right now, whether or not anything is pending (used for full snapshots on join / reconnect). */
  flush(): void;
  /** Drop any scheduled emit. */
  cancel(): void;
  /** Is an emit waiting for the interval to pass? */
  pending(): boolean;
}

/**
 * Leading-and-trailing throttle with latest-wins semantics: the first change goes out immediately, changes inside
 * the interval collapse into one emit at its end. `emit` reads the current value itself.
 */
export function createLatestThrottle(
  intervalMs: number,
  emit: () => void,
  now: () => number = localNow,
  timers: TimerApi = realTimers,
): LatestThrottle {
  let lastEmit = -Infinity;
  let handle: unknown = null;

  const fire = (): void => {
    if (handle !== null) {
      timers.clearTimeout(handle);
      handle = null;
    }
    lastEmit = now();
    emit();
  };

  return {
    push() {
      if (handle !== null) return;
      const wait = lastEmit + intervalMs - now();
      if (wait <= 0) fire();
      else handle = timers.setTimeout(fire, wait);
    },
    flush: fire,
    cancel() {
      if (handle !== null) {
        timers.clearTimeout(handle);
        handle = null;
      }
    },
    pending: () => handle !== null,
  };
}
