// Pull the page down at the very top to look again.
import { useEffect, useRef, useState } from 'react';
import type { RefObject } from 'react';

const FAR = 72;
export function usePull(body: RefObject<HTMLElement | null>, onPull: () => Promise<void>): { pull: number; busy: boolean } {
  const [pull, setPull] = useState(0);
  const [busy, setBusy] = useState(false);
  const act = useRef(onPull);
  act.current = onPull;
  useEffect(() => {
    const el = body.current;
    if (!el) return;
    let from: number | null = null;
    let far = 0;
    const start = (e: TouchEvent): void => { from = el.scrollTop <= 0 && e.touches.length === 1 ? e.touches[0].clientY : null; far = 0; };
    const move = (e: TouchEvent): void => {
      if (from === null) return;
      far = el.scrollTop > 0 ? 0 : Math.max(0, e.touches[0].clientY - from);
      setPull(Math.min(1, far / FAR));
    };
    const end = (): void => {
      const go = from !== null && far >= FAR;
      from = null;
      setPull(0);
      if (!go) return;
      setBusy(true);
      void act.current().finally(() => setBusy(false));
    };
    el.addEventListener('touchstart', start, { passive: true });
    el.addEventListener('touchmove', move, { passive: true });
    el.addEventListener('touchend', end);
    el.addEventListener('touchcancel', end);
    return () => {
      el.removeEventListener('touchstart', start);
      el.removeEventListener('touchmove', move);
      el.removeEventListener('touchend', end);
      el.removeEventListener('touchcancel', end);
    };
  }, [body]);
  return { pull, busy };
}
