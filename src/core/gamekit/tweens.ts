// Time-driven tweens for canvas games: a pooled manager you advance from your loop
// (`tweens.update(dt)` in update, or with the frame delta in render for purely visual motion).
// For a one-off sample use the pure `tween(from, to, t, ease)` from ./math.

import { resolveEase, type EaseFn, type EaseName } from './math';

export interface TweenOptions {
  /** Easing curve by name or function. Default 'outCubic'. */
  ease?: EaseName | EaseFn;
  /** Seconds to wait before starting. Default 0. */
  delay?: number;
  /** Extra plays after the first; `Infinity` loops forever. Default 0. */
  repeat?: number;
  /** Play backwards on every second pass (there and back). Default false. */
  yoyo?: boolean;
  /** Called with the eased value every update while active. */
  onUpdate?: (value: number, progress: number) => void;
  /** Called once when the tween finishes (not when cancelled). */
  onDone?: () => void;
}

export interface TweenHandle {
  /** Stop without calling `onDone`. Safe to call twice. */
  cancel(): void;
  /** Jump to the end value and call `onDone`. */
  finish(): void;
  readonly active: boolean;
}

export interface Tweens {
  /** Animate a number from `from` to `to` over `duration` seconds through `onUpdate`. */
  add(from: number, to: number, duration: number, options?: TweenOptions): TweenHandle;
  /**
   * Animate numeric properties of an object toward target values:
   * `tweens.to(sprite, { x: 120, alpha: 0 }, 0.3, { ease: 'outBack' })`.
   * Starting a new tween on the same property of the same object replaces the old one.
   */
  to<T extends object>(target: T, props: { [K in keyof T]?: number }, duration: number, options?: TweenOptions): TweenHandle;
  /** Advance every tween by `dt` seconds. */
  update(dt: number): void;
  /** Cancel all tweens touching `target`, or all tweens when omitted. */
  cancel(target?: object): void;
  /** Number of tweens still running. */
  readonly active: number;
}

interface Slot {
  alive: boolean;
  gen: number;
  elapsed: number; // negative while delayed
  duration: number;
  from: number;
  to: number;
  easeFn: EaseFn;
  repeat: number;
  yoyo: boolean;
  pass: number;
  onUpdate: ((value: number, progress: number) => void) | undefined;
  onDone: (() => void) | undefined;
  target: object | null;
  keys: string[] | null;
  starts: number[] | null;
  ends: number[] | null;
}

export function createTweens(): Tweens {
  const slots: Slot[] = [];
  let active = 0;

  function acquire(): Slot {
    for (const s of slots) if (!s.alive) return s;
    const s: Slot = {
      alive: false,
      gen: 0,
      elapsed: 0,
      duration: 0,
      from: 0,
      to: 1,
      easeFn: resolveEase(undefined),
      repeat: 0,
      yoyo: false,
      pass: 0,
      onUpdate: undefined,
      onDone: undefined,
      target: null,
      keys: null,
      starts: null,
      ends: null,
    };
    slots.push(s);
    return s;
  }

  function release(s: Slot): void {
    if (!s.alive) return;
    s.alive = false;
    s.gen++;
    s.onUpdate = undefined;
    s.onDone = undefined;
    s.target = null;
    s.keys = null;
    s.starts = null;
    s.ends = null;
    active--;
  }

  function apply(s: Slot, progress: number): void {
    const eased = s.easeFn(progress);
    if (s.target && s.keys && s.starts && s.ends) {
      const bag = s.target as Record<string, number>;
      for (let i = 0; i < s.keys.length; i++) {
        bag[s.keys[i]!] = s.starts[i]! + (s.ends[i]! - s.starts[i]!) * eased;
      }
    }
    s.onUpdate?.(s.from + (s.to - s.from) * eased, progress);
  }

  function start(s: Slot, duration: number, o: TweenOptions | undefined): TweenHandle {
    s.alive = true;
    s.duration = Math.max(0, duration);
    s.elapsed = -(o?.delay && o.delay > 0 ? o.delay : 0);
    s.easeFn = resolveEase(o?.ease);
    s.repeat = o?.repeat ?? 0;
    s.yoyo = o?.yoyo ?? false;
    s.pass = 0;
    s.onUpdate = o?.onUpdate;
    s.onDone = o?.onDone;
    active++;
    const gen = s.gen;
    return {
      cancel() {
        if (s.gen === gen) release(s);
      },
      finish() {
        if (s.gen !== gen) return;
        const backwards = s.yoyo && (s.repeat === Infinity ? false : (s.pass + Math.max(0, s.repeat)) % 2 === 1);
        apply(s, backwards ? 0 : 1);
        const done = s.onDone;
        release(s);
        done?.();
      },
      get active() {
        return s.gen === gen && s.alive;
      },
    };
  }

  return {
    add(from, to, duration, options) {
      const s = acquire();
      s.from = from;
      s.to = to;
      return start(s, duration, options);
    },
    to(target, props, duration, options) {
      const keys = Object.keys(props);
      // A property can only be driven by one tween at a time.
      for (const other of slots) {
        if (!other.alive || other.target !== target || !other.keys) continue;
        for (let i = other.keys.length - 1; i >= 0; i--) {
          if (keys.includes(other.keys[i]!)) {
            other.keys.splice(i, 1);
            other.starts!.splice(i, 1);
            other.ends!.splice(i, 1);
          }
        }
        if (other.keys.length === 0 && !other.onUpdate) release(other);
      }
      const s = acquire();
      const bag = target as Record<string, number>;
      const wanted = props as Record<string, number | undefined>;
      s.from = 0;
      s.to = 1;
      s.target = target;
      s.keys = keys;
      s.starts = keys.map((k) => Number(bag[k]) || 0);
      s.ends = keys.map((k, i) => wanted[k] ?? s.starts![i]!);
      return start(s, duration, options);
    },
    update(dt) {
      if (!(dt > 0) || active === 0) return;
      for (let i = 0; i < slots.length; i++) {
        const s = slots[i]!;
        if (!s.alive) continue;
        const gen = s.gen;
        s.elapsed += dt;
        if (s.elapsed < 0) continue;
        // Consume whole passes (a long dt may finish several repeats at once).
        while (s.alive && s.gen === gen) {
          const backwards = s.yoyo && s.pass % 2 === 1;
          if (s.duration > 0 && s.elapsed < s.duration) {
            const p = s.elapsed / s.duration;
            apply(s, backwards ? 1 - p : p);
            break;
          }
          if (s.repeat > 0) {
            s.repeat--;
            s.pass++;
            s.elapsed -= s.duration;
            if (s.duration === 0) {
              apply(s, backwards ? 0 : 1);
              break; // a zero-length repeating tween advances one pass per update
            }
            continue;
          }
          apply(s, backwards ? 0 : 1);
          const done = s.onDone;
          if (s.alive && s.gen === gen) release(s);
          done?.();
          break;
        }
      }
    },
    cancel(target) {
      for (const s of slots) {
        if (s.alive && (target === undefined || s.target === target)) release(s);
      }
    },
    get active() {
      return active;
    },
  };
}
