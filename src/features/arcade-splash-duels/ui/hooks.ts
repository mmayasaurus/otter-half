// Small things every splash picture needs: frames, fitting a field, one-finger tap zones.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { PointerEvent, RefObject } from 'react';

/** Calls `fn` once per frame while `on`. */
export function useFrame(fn: (stamp: number) => void, on = true): void {
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    if (!on) return undefined;
    let id = requestAnimationFrame(function loop(stamp) {
      id = requestAnimationFrame(loop);
      latest.current(stamp);
    });
    return () => cancelAnimationFrame(id);
  }, [on]);
}

/** Runs `fn` when `value` becomes something else (not on the first render). */
export function useChange<T>(value: T, fn: (value: T, before: T) => void): void {
  const before = useRef(value);
  const latest = useRef(fn);
  useLayoutEffect(() => {
    latest.current = fn;
  });
  useEffect(() => {
    if (Object.is(before.current, value)) return;
    const was = before.current;
    before.current = value;
    latest.current(value, was);
  }, [value]);
}

/** The biggest box of this shape (width / height) that fits the element. */
export function useFit(ratio: number): { ref: RefObject<HTMLDivElement | null>; width: number; height: number } {
  const ref = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ width: 0, height: 0 });
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return undefined;
    const measure = (): void => {
      const width = Math.floor(Math.min(el.clientWidth, el.clientHeight * ratio));
      setBox((b) => (b.width === width ? b : { width, height: Math.floor(width / ratio) }));
    };
    measure();
    const watch = new ResizeObserver(measure);
    watch.observe(el);
    return () => watch.disconnect();
  }, [ratio]);
  return { ref, ...box };
}

/** Handlers for a zone in which only the first finger counts. */
export function useOneFinger(onDown: (event: PointerEvent<HTMLElement>) => void): {
  onPointerDown: (event: PointerEvent<HTMLElement>) => void;
  onPointerUp: (event: PointerEvent<HTMLElement>) => void;
  onPointerCancel: (event: PointerEvent<HTMLElement>) => void;
} {
  const finger = useRef<number | null>(null);
  const latest = useRef(onDown);
  useLayoutEffect(() => {
    latest.current = onDown;
  });
  const down = useCallback((event: PointerEvent<HTMLElement>) => {
    if (finger.current !== null && finger.current !== event.pointerId) return;
    finger.current = event.pointerId;
    // Capture keeps the lift with this zone; a pointer that is already gone cannot be captured, which is fine.
    if (event.currentTarget.isConnected && event.isTrusted) event.currentTarget.setPointerCapture(event.pointerId);
    latest.current(event);
  }, []);
  const up = useCallback((event: PointerEvent<HTMLElement>) => {
    if (finger.current === event.pointerId) finger.current = null;
  }, []);
  return { onPointerDown: down, onPointerUp: up, onPointerCancel: up };
}

/** True once `ms` have passed since the component appeared (or `key` changed). */
export function useAfter(ms: number, on = true): boolean {
  const [done, setDone] = useState(false);
  useEffect(() => {
    if (!on) return undefined;
    const timer = setTimeout(() => setDone(true), ms);
    return () => clearTimeout(timer);
  }, [ms, on]);
  return done;
}

/** A number that climbs to `target`. Snaps there when `calm`. */
export function useCountUp(target: number, ms: number, calm: boolean): number {
  const [shown, setShown] = useState(calm ? target : 0);
  const from = useRef<number | null>(null);
  const done = calm || shown === target;
  useFrame((stamp) => {
    from.current ??= stamp;
    const k = Math.min(1, (stamp - from.current) / ms);
    setShown(k >= 1 ? target : Math.floor(target * (1 - (1 - k) ** 3)));
  }, !done);
  return calm ? target : shown;
}
