import { useEffect, useRef, useState } from 'react';

/** A number on its way to `to`: from `start` at first, afterwards from wherever it stands. `still` jumps. */
export function useCount(to: number, start: number, still: boolean, ms = 500): number {
  const [n, setN] = useState(still ? to : start);
  const at = useRef(n);
  useEffect(() => {
    const from = at.current;
    if (still || from === to) {
      at.current = to;
      setN(to);
      return;
    }
    let frame = 0;
    let began: number | null = null;
    const tick = (now: number): void => {
      began ??= now;
      const part = Math.min(1, (now - began) / ms);
      at.current = Math.round(from + (to - from) * part);
      setN(at.current);
      if (part < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [to, still, ms]);
  return n;
}
