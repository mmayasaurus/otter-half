// Small helpers shared by the kit's components.
import { useCallback, useEffect, useRef, type KeyboardEvent, type PointerEvent } from 'react';

/** Arrow keys, Home and End in a radio group: move the focus and choose (the native radio behaviour). */
export function radioKeys(event: KeyboardEvent<HTMLElement>): void {
  const radios = Array.from(event.currentTarget.querySelectorAll<HTMLElement>('[role="radio"]'));
  const i = radios.indexOf(document.activeElement as HTMLElement);
  if (i < 0) return;
  const n = radios.length;
  const next = {
    ArrowRight: (i + 1) % n, ArrowDown: (i + 1) % n, ArrowLeft: (i + n - 1) % n, ArrowUp: (i + n - 1) % n, Home: 0, End: n - 1,
  }[event.key];
  if (next === undefined) return;
  event.preventDefault();
  radios[next].focus();
  radios[next].click();
}

const HOLD_MS = 450;
const SLOP_PX = 10;

/** Long-press on a touch or pen, or a right-click. Always offer a visible button for the same thing. */
export function useLongPress(run: () => void) {
  const latest = useRef(run);
  latest.current = run;
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const start = useRef<{ x: number; y: number } | null>(null);
  const cancel = useCallback(() => {
    clearTimeout(timer.current);
    start.current = null;
  }, []);
  useEffect(() => cancel, [cancel]);
  return {
    onPointerDown: (event: PointerEvent) => {
      if (event.button !== 0 || event.pointerType === 'mouse') return;
      start.current = { x: event.clientX, y: event.clientY };
      clearTimeout(timer.current);
      timer.current = setTimeout(() => latest.current(), HOLD_MS);
    },
    onPointerMove: (event: PointerEvent) => {
      const from = start.current;
      if (from && Math.hypot(event.clientX - from.x, event.clientY - from.y) > SLOP_PX) cancel();
    },
    onPointerUp: cancel,
    onPointerCancel: cancel,
    onPointerLeave: cancel,
  };
}
