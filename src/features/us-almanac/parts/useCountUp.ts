import { useEffect, useRef, useState, type RefObject } from 'react';
import { useReducedMotion } from '@/core/fx';

/** Figures that have already counted up since the app was opened. */
const counted = new Set<string>();

/** A figure that climbs from nought the first time it is seen, and from its old value whenever it grows. */
export function useCountUp(id: string, value: number, el: RefObject<Element | null>): number {
  const reduced = useReducedMotion();
  const [shown, setShown] = useState(() => (reduced || counted.has(id) ? value : 0));
  const [inView, setInView] = useState(false);
  const current = useRef(shown);

  useEffect(() => {
    if (!el.current || inView) return;
    const watch = new IntersectionObserver((entries) => {
      if (entries.some((e) => e.isIntersecting)) setInView(true);
    });
    watch.observe(el.current);
    return () => watch.disconnect();
  }, [el, inView]);

  useEffect(() => {
    const set = (n: number): void => {
      current.current = n;
      setShown(n);
    };
    if (reduced) return set(value);
    if (!inView) return;
    const from = current.current;
    const length = counted.has(id) ? 300 : 600;
    counted.add(id);
    if (from === value) return;
    let frame = 0;
    let start: number | null = null;
    const step = (at: number): void => {
      start ??= at;
      const t = Math.min(1, (at - start) / length);
      set(t === 1 ? value : Math.round(from + (value - from) * (1 - (1 - t) ** 3)));
      if (t < 1) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [id, value, inView, reduced]);

  return shown;
}
