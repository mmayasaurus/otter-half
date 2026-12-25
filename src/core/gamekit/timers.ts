// A tiny scheduler measured in GAME time. It only advances when you call `update(dt)` — the loop
// does that once per fixed step for `loop.timers` — so timers pause with the game, never fire while
// the tab is hidden, and replay identically from the same inputs. Never use setTimeout for gameplay.

export interface Timers {
  /** Run `fn` once, `seconds` of game time from now. Returns an id for `cancel`. */
  after(seconds: number, fn: () => void): number;
  /**
   * Run `fn(count)` every `seconds` (count starts at 1). Stops after `times` runs when given.
   * A long step catches up: every due run fires, in order.
   */
  every(seconds: number, fn: (count: number) => void, times?: number): number;
  /** Cancel a timer. Unknown or finished ids are ignored. */
  cancel(id: number): void;
  /** Cancel everything. */
  clear(): void;
  /** Advance game time by `dt` seconds and run everything that became due, in due-time order. */
  update(dt: number): void;
  /** Game time in seconds since creation (or the last `reset`). */
  readonly time: number;
  /** Number of timers still scheduled. */
  readonly pending: number;
  /** Cancel everything and set `time` back to 0. */
  reset(): void;
}

interface Entry {
  id: number;
  due: number;
  interval: number; // 0 = one-shot
  remaining: number; // runs left (Infinity = forever)
  count: number;
  fn: (count: number) => void;
}

const MIN_INTERVAL = 1e-4;

export function createTimers(): Timers {
  let time = 0;
  let nextId = 1;
  let entries: Entry[] = [];

  function add(seconds: number, interval: number, remaining: number, fn: (count: number) => void): number {
    const id = nextId++;
    entries.push({ id, due: time + Math.max(0, seconds), interval, remaining, count: 0, fn });
    return id;
  }

  function nextDue(limit: number): Entry | null {
    let best: Entry | null = null;
    for (const e of entries) {
      if (e.due > limit) continue;
      if (!best || e.due < best.due || (e.due === best.due && e.id < best.id)) best = e;
    }
    return best;
  }

  return {
    after: (seconds, fn) => add(seconds, 0, 1, fn),
    every: (seconds, fn, times) => {
      const interval = Math.max(MIN_INTERVAL, seconds);
      const runs = times === undefined ? Infinity : Math.floor(times);
      if (!(runs > 0)) return 0;
      return add(interval, interval, runs, fn);
    },
    cancel(id) {
      entries = entries.filter((e) => e.id !== id);
    },
    clear() {
      entries = [];
    },
    update(dt) {
      if (!(dt > 0)) return;
      const target = time + dt;
      // Run due timers one at a time, earliest first, moving `time` to each due moment so that a
      // callback scheduling a follow-up ("after 0.1") lands at the right time within this update.
      for (;;) {
        const e = nextDue(target);
        if (!e) break;
        time = Math.max(time, e.due);
        e.count++;
        e.remaining--;
        if (e.interval > 0 && e.remaining > 0) e.due += e.interval;
        else entries = entries.filter((x) => x !== e);
        e.fn(e.count);
      }
      time = target;
    },
    get time() {
      return time;
    },
    get pending() {
      return entries.length;
    },
    reset() {
      entries = [];
      time = 0;
    },
  };
}
