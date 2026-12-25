// The four pebble outlines and small shared hooks for the kit's boxes.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

const PEBBLES = [
  '34% 30% 36% 28% / 30% 36% 28% 34%',
  '30% 36% 28% 34% / 36% 28% 34% 30%',
  '36% 28% 34% 30% / 28% 34% 30% 36%',
  '28% 34% 30% 36% / 34% 30% 36% 28%',
] as const;

export function pebbleRadius(index: number | undefined, letter = ''): string {
  const n = index ?? (letter ? letter.charCodeAt(0) : 0);
  return PEBBLES[((n % 4) + 4) % 4];
}

/** Content width in px, measured before the first paint and kept current. */
export function useWidth(ref: RefObject<HTMLElement | null>, initial: number): number {
  const [width, setWidth] = useState(initial);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      if (el.clientWidth > 0) setWidth(el.clientWidth);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, [ref]);
  return width;
}

const SHAKE_MS = 320;
const FLASH_MS = 300;

/**
 * Wobbles `ref` when `shake` turns true (also on mount) or, for a counter, whenever it changes.
 * Returns true while the reduced-motion replacement (a border flash) should show.
 */
export function useShake(ref: RefObject<HTMLElement | null>, shake: boolean | number | undefined, still: boolean): boolean {
  const previous = useRef<boolean | number | undefined>(typeof shake === 'number' ? shake : false);
  const [flash, setFlash] = useState(false);
  useEffect(() => {
    const before = previous.current;
    previous.current = shake;
    if (shake === before || shake === false || shake === undefined) return;
    if (typeof shake === 'number' && typeof before !== 'number') return;
    if (still) {
      setFlash(true);
      return;
    }
    ref.current?.animate?.(
      [0, -6, 6, -6, 6, -6, 6, 0].map((x) => ({ transform: `translateX(${x}px)` })),
      { duration: SHAKE_MS, easing: 'ease-in-out' },
    );
  }, [ref, shake, still]);
  useEffect(() => {
    if (!flash) return;
    const timer = setTimeout(() => setFlash(false), FLASH_MS);
    return () => clearTimeout(timer);
  }, [flash]);
  return flash;
}
