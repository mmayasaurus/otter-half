// How things move here: three modes, one timeline, one busy button. Local time only (performance.now and timers).
import { useCallback, useEffect, useRef, useState } from 'react';
import { useReducedMotion } from '@/core/fx';
import { usePref } from '@/core/prefs';
import { rpgSfx } from './sfx';

export const QUICK = 120;
export const BASE = 220;
export const SLOW = 400;
export const SPRING = { type: 'spring', stiffness: 420, damping: 26 } as const;
export const EASE = { duration: BASE / 1000, ease: 'easeOut' } as const;

export const PREF_QUICK = 'rpg-ui.quickReveals';
export const PREF_TYPE = 'rpg-ui.typewriter';

/** normal: timelines as written. calm: one short cross-fade. quick: the final state at once. */
export type MotionMode = 'normal' | 'calm' | 'quick';
export function useMotionMode(): MotionMode {
  const calm = useReducedMotion();
  const [quick] = usePref(PREF_QUICK, false);
  return quick ? 'quick' : calm ? 'calm' : 'normal';
}

export interface Beat { at: number; run?(): void }
export interface Timeline {
  /** Time of the last beat reached, in ms; Infinity once it is over (or when nothing is armed). */
  t: number;
  playing: boolean;
  skip(): void;
}

/**
 * Plays `beats` once for each `armKey` and then calls `onEnd` exactly once, also under strict mode's double effects.
 * `null` arms nothing. `instant` runs every beat and the end in one microtask and draws the final state at once.
 * Leaving half-way does not count as having watched it: onEnd stays silent and the next mount plays again.
 */
export function useTimeline(o: { armKey: string | null; beats: Beat[]; end: number; instant?: boolean; onEnd?(): void }): Timeline {
  const { armKey, instant = false } = o;
  const latest = useRef(o);
  latest.current = o;
  const ended = useRef<string | null>(null);
  const timers = useRef<ReturnType<typeof setTimeout>[]>([]);
  const [pos, setPos] = useState<{ key: string | null; t: number }>({ key: null, t: 0 });

  const stop = useCallback((): void => {
    timers.current.forEach(clearTimeout);
    timers.current = [];
  }, []);
  const finish = useCallback((key: string): void => {
    stop();
    if (ended.current === key) return;
    ended.current = key;
    setPos({ key, t: Infinity });
    latest.current.onEnd?.();
  }, [stop]);

  useEffect(() => {
    if (armKey === null || ended.current === armKey) return undefined;
    const { beats, end } = latest.current;
    if (instant) {
      let live = true;
      queueMicrotask(() => {
        if (!live) return;
        beats.forEach((b) => b.run?.());
        finish(armKey);
      });
      return () => { live = false; };
    }
    setPos({ key: armKey, t: 0 });
    for (const beat of beats) {
      timers.current.push(setTimeout(() => {
        setPos({ key: armKey, t: beat.at });
        beat.run?.();
      }, beat.at));
    }
    timers.current.push(setTimeout(() => finish(armKey), end));
    return stop;
  }, [armKey, instant, finish, stop]);

  const t = armKey === null || instant ? Infinity : pos.key === armKey ? pos.t : 0;
  const skip = useCallback((): void => {
    if (armKey === null || ended.current === armKey) return;
    rpgSfx.stopAll();
    finish(armKey);
  }, [armKey, finish]);
  return { t, playing: t !== Infinity, skip };
}

const BUSY_MS = 4000;
/**
 * The one optimistic thing in the kit: a pressed button looks busy until the props it depends on change, or 4 seconds
 * pass. `press` answers false while something is busy, so a double tap reports once.
 */
export function useBusy(signature: string): { busy: string | null; press(id: string): boolean } {
  const [state, setState] = useState<{ id: string; signature: string } | null>(null);
  const held = useRef<{ id: string; signature: string } | null>(null);
  if (held.current && held.current.signature !== signature) held.current = null;
  useEffect(() => {
    if (!state) return undefined;
    const timer = setTimeout(() => {
      held.current = null;
      setState(null);
    }, BUSY_MS);
    return () => clearTimeout(timer);
  }, [state]);
  const press = (id: string): boolean => {
    if (held.current) return false;
    held.current = { id, signature };
    setState(held.current);
    return true;
  };
  return { busy: state && state.signature === signature ? state.id : null, press };
}

/** True from the second render on: first mounts never animate. */
export function usePrevious<T>(value: T): T {
  const ref = useRef(value);
  useEffect(() => { ref.current = value; }, [value]);
  return ref.current;
}
