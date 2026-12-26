// Keeps a speech bubble inside the phone: rooms scroll sideways, and a bubble may start near the edge.
import { useLayoutEffect, type RefObject } from 'react';

const MARGIN = 8;

/** How far to push something sideways so that it is all visible. */
export function nudgeInto(left: number, right: number, width: number): number {
  if (left < MARGIN) return MARGIN - left;
  return right > width - MARGIN ? Math.max(MARGIN - left, width - MARGIN - right) : 0;
}

/** Uses `translate`, so an animation on `transform` is left alone. */
export function useOnScreen(ref: RefObject<HTMLElement | null>, shown: unknown): void {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.translate = 'none';
    const box = el.getBoundingClientRect();
    const by = nudgeInto(box.left, box.right, document.documentElement.clientWidth);
    if (by) el.style.translate = `${by}px 0`;
  }, [ref, shown]);
}
