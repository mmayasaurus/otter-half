// Two tiny time hooks shared by the kit.
import { useEffect, useReducer, useRef } from 'react';
import { now } from '@/core/sdk';

const MAX_TIMEOUT = 2_000_000_000; // setTimeout overflows a little above 24 days

/**
 * The server clock, re-read when it reaches the moment `next(now)` names and whenever the app returns to the
 * foreground. `next` may return null for "never".
 */
export function useClockAt(next: (at: number) => number | null): number {
  const [, bump] = useReducer((n: number) => n + 1, 0);
  const at = now();
  const due = next(at);
  const wait = due === null || due <= at ? null : due;

  useEffect(() => {
    if (wait === null) return;
    const timer = setTimeout(bump, Math.min(Math.max(wait - now(), 0) + 20, MAX_TIMEOUT));
    return () => clearTimeout(timer);
  });

  useEffect(() => {
    const onVisible = (): void => {
      if (document.visibilityState === 'visible') bump();
    };
    document.addEventListener('visibilitychange', onVisible);
    return () => document.removeEventListener('visibilitychange', onVisible);
  }, []);

  return at;
}

/** The latest value of something, readable from callbacks that must stay stable. */
export function useLatest<T>(value: T): { readonly current: T } {
  const ref = useRef(value);
  useEffect(() => {
    ref.current = value;
  });
  return ref;
}
