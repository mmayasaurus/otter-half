// The turn's time as a slowly rising ring. No number, no sound, no red, and nothing happens when it is full.
import { useEffect, useState } from 'react';
import type { ReactElement, ReactNode } from 'react';
import { now } from '@/core/sdk';
import { cx } from '@/core/ui';
import { ringFill } from '../logic/room';
import type { RoomState } from '../types';
import { useFeel } from './Calm';

/** The fill, looked at once a second while it still has somewhere to go. null when this beat is not timed. */
export function useRingFill(room: RoomState, on: boolean): number | null {
  const [at, setAt] = useState(() => now());
  const fill = on ? ringFill(room, Math.max(at, room.beatAt)) : null;
  const running = fill !== null && fill < 1;
  useEffect(() => {
    if (!running) return;
    const timer = setInterval(() => setAt(now()), 1000);
    return () => clearInterval(timer);
  }, [running, room.beatAt]);
  return fill;
}

export function TideRing({ fill, color, size, children }: { fill: number | null; color: string; size: number; children: ReactNode }): ReactElement {
  const { still } = useFeel();
  const r = 46;
  return (
    <span className="relative inline-grid flex-none place-items-center" style={{ width: size, height: size }} aria-hidden="true">
      {fill !== null && (
        <svg viewBox="0 0 100 100" className="absolute inset-0 size-full -rotate-90">
          <circle cx="50" cy="50" r={r} fill="none" stroke="var(--oh-line)" strokeWidth="5" />
          {fill > 0.004 && <circle cx="50" cy="50" r={r} fill="none" stroke={color} strokeWidth="5" strokeLinecap="round" pathLength="1" strokeDasharray={`${fill} 1`} className="transition-[stroke-dasharray] duration-1000 ease-linear" />}
        </svg>
      )}
      {fill === 1 && !still && <span className={cx('rc-ripple absolute inset-0 rounded-pill border-2')} style={{ borderColor: color }} />}
      {children}
    </span>
  );
}
