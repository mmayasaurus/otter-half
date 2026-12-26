// Small pieces shared by the screens: rimmed colour chips, the board's box and a number that counts up.
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';
import { SG_GLASS } from '@/kits/arcade-seaglass-kit';
import { SeaTokenIcon, type SeaTokenId } from '@/kits/arcade-board-kit';

export const tokenId = (glass: number): SeaTokenId => SG_GLASS[glass];

/** The rim the board draws around a piece: solid with a notch at the bottom, or dashed. */
export function RimChip({ glass, owner, color, size = 24, label = '' }: {
  glass: number; owner: 'mine' | 'theirs'; color: string; size?: number; label?: string;
}) {
  return (
    <span className="relative inline-grid flex-none place-items-center" style={{ width: size + 8, height: size + 8 }}>
      <SeaTokenIcon id={tokenId(glass)} size={size} label={label} />
      <svg viewBox="0 0 40 40" className="absolute inset-0 size-full" aria-hidden="true">
        {owner === 'mine' ? (
          <path
            d="M24 38 H28 A10 10 0 0 0 38 28 V12 A10 10 0 0 0 28 2 H12 A10 10 0 0 0 2 12 V28 A10 10 0 0 0 12 38 H16 L20 33 Z"
            fill="none" stroke={color} strokeWidth="3.4" strokeLinejoin="round"
          />
        ) : <rect x="2" y="2" width="36" height="36" rx="10" fill="none" stroke={color} strokeWidth="3.4" strokeDasharray="5.5 4.4" />}
      </svg>
    </span>
  );
}

/**
 * The board at its full width, or as wide as the space under `chrome` (everything else on the screen, in px) allows.
 * Measured against the window, not the scroller, so the board keeps its size when a footer comes or goes.
 */
export function BoardBox({ chrome, max = 480, children }: { chrome: number; max?: number; children: ReactNode }) {
  const style: CSSProperties = { width: `min(100%, ${max}px, max(260px, calc((100dvh - ${chrome}px) * 0.8786)))` };
  return <div className="relative isolate mx-auto" style={style}>{children}</div>;
}

const COUNT_MS = 400;
const MAX_TICKS = 8;

/** Counts up to a new value; a drop (a replay starting over) and calm effects show it at once. */
export function useCountUp(target: number, calm: boolean, onTick?: () => void): number {
  const [shown, setShown] = useState(target);
  const now = useRef(target);
  const tick = useRef(onTick);
  useEffect(() => { tick.current = onTick; });
  useEffect(() => {
    const from = now.current;
    const put = (n: number): void => { now.current = n; setShown(n); };
    if (target === from) return undefined;
    if (calm || target < from) {
      put(target);
      return undefined;
    }
    const every = Math.max(1, Math.ceil((target - from) / MAX_TICKS));
    const begun = performance.now();
    let frame = 0;
    const step = (at: number): void => {
      const n = Math.min(target, from + Math.floor(((at - begun) / COUNT_MS) * (target - from)));
      if (n > now.current) {
        if (Math.floor((n - from) / every) > Math.floor((now.current - from) / every)) tick.current?.();
        put(n);
      }
      if (n < target) frame = requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [target, calm]);
  return shown;
}
