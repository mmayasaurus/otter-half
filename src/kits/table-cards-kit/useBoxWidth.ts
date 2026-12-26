import { useLayoutEffect, useRef, useState, type RefObject } from 'react';

/** The content width of an element, live. `fallback` is used until it can be measured; the last value says whether it was. */
export function useBoxWidth<T extends HTMLElement>(fallback: number): [RefObject<T | null>, number, boolean] {
  const ref = useRef<T | null>(null);
  const [width, setWidth] = useState(fallback);
  const [measured, setMeasured] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = (): void => {
      // clientWidth ignores transforms, so a rotated or animating parent does not matter.
      const pad = getComputedStyle(el);
      const w = el.clientWidth - (parseFloat(pad.paddingLeft) || 0) - (parseFloat(pad.paddingRight) || 0);
      if (w <= 0) return;
      setWidth(w);
      setMeasured(true);
    };
    measure();
    if (typeof ResizeObserver === 'undefined') return;
    const ro = new ResizeObserver(measure);
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, width, measured];
}
