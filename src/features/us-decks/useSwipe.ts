// Swiping a card: left is next, right is back. The card follows the finger and springs home if let go early.
import { useRef } from 'react';
import type { PointerEvent } from 'react';
import { animate, useMotionValue } from 'motion/react';
import type { MotionValue } from 'motion/react';

export const SWIPE_X = 64;
export const SWIPE_Y = 40;
const LOCK = 10;

/** What a finished movement meant. Pure, so the thresholds can be tested. */
export function swipeOf(dx: number, dy: number): 'next' | 'back' | null {
  if (Math.abs(dx) < SWIPE_X || Math.abs(dy) >= SWIPE_Y) return null;
  return dx < 0 ? 'next' : 'back';
}

export interface Swipe {
  x: MotionValue<number>;
  handlers: {
    onPointerDown(e: PointerEvent): void;
    onPointerMove(e: PointerEvent): void;
    onPointerUp(e: PointerEvent): void;
    onPointerCancel(): void;
    onClickCapture(e: { preventDefault(): void; stopPropagation(): void }): void;
  };
}

export function useSwipe({ onNext, onBack, still }: { onNext?: (() => void) | undefined; onBack?: (() => void) | undefined; still: boolean }): Swipe {
  const x = useMotionValue(0);
  const from = useRef<{ id: number; x: number; y: number; on: boolean } | null>(null);
  const swiped = useRef(false);
  const home = (): void => void animate(x, 0, still ? { duration: 0 } : { type: 'spring', stiffness: 520, damping: 34 });
  const end = (e: PointerEvent | null): void => {
    const f = from.current;
    from.current = null;
    if (!f?.on) return;
    home();
    const way = e && swipeOf(e.clientX - f.x, e.clientY - f.y);
    if (way === 'next') onNext?.();
    if (way === 'back') onBack?.();
  };
  return {
    x,
    handlers: {
      onPointerDown: (e) => {
        swiped.current = false;
        if (e.button !== 0 || from.current) return;
        from.current = { id: e.pointerId, x: e.clientX, y: e.clientY, on: false };
      },
      onPointerMove: (e) => {
        const f = from.current;
        if (!f || f.id !== e.pointerId) return;
        const dx = e.clientX - f.x;
        if (!f.on) {
          if (Math.abs(dx) < LOCK || Math.abs(dx) < Math.abs(e.clientY - f.y) * 1.5) return;
          f.on = true;
          swiped.current = true;
          e.currentTarget.setPointerCapture(e.pointerId);
        }
        // Nothing lies that way: the card leans, but it is clearly held back.
        const free = dx < 0 ? onNext : onBack;
        x.set(free ? dx : dx * 0.2);
      },
      onPointerUp: end,
      onPointerCancel: () => end(null),
      // Letting go over a button inside the card is not a tap on it.
      onClickCapture: (e) => {
        if (!swiped.current) return;
        swiped.current = false;
        e.preventDefault();
        e.stopPropagation();
      },
    },
  };
}
