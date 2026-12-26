// Water: the sea every bottle floats on, and the horizon strip with its rock.
import type { ReactElement, ReactNode } from 'react';
import { cx } from '@/core/ui';
import './bottles.css';

const wave = (w: number, h: number, up: number): string => {
  let d = `M0 ${h}V${up}`;
  for (let x = 0; x < w; x += w / 4) d += `q${w / 16}-${up} ${w / 8} 0t${w / 8} 0`;
  return `${d}V${h}Z`;
};
const BACK = wave(480, 26, 8);
const FRONT = wave(400, 22, 6);

/** Two slow layers of waves. Wider than the screen, so they can drift without a seam. */
export function Waves({ className }: { className?: string }): ReactElement {
  return (
    <div className={cx('ub-waves', className)} aria-hidden="true">
      <svg className="ub-waves__back" viewBox="0 0 960 26" preserveAspectRatio="none"><path d={BACK} /><path d={BACK} transform="translate(480 0)" /></svg>
      <svg className="ub-waves__front" viewBox="0 0 800 22" preserveAspectRatio="none"><path d={FRONT} /><path d={FRONT} transform="translate(400 0)" /></svg>
    </div>
  );
}

/** A patch of moving water in front of whatever floats, with soft edges. */
export function Pool({ className }: { className?: string }): ReactElement {
  return <div className={cx('ub-pool', className)} aria-hidden="true"><Waves /><span /></div>;
}

/** Sky, a far headland and a rock. `behindRock` peeks over it. */
export function Horizon({ behindRock }: { behindRock?: ReactNode }): ReactElement {
  return (
    <div className="ub-horizon" aria-hidden="true">
      <span className="ub-horizon__sun" />
      <svg className="ub-horizon__land" viewBox="0 0 220 44" preserveAspectRatio="none"><path d="M0 44C14 26 34 22 58 25C76 6 98 8 118 22C146 14 186 26 220 44Z" /></svg>
      {behindRock && <span className="ub-horizon__otter">{behindRock}</span>}
      <svg className="ub-horizon__rock" viewBox="0 0 150 74">
        <path d="M4 74C6 56 18 48 34 44C44 26 66 16 88 20C112 22 124 38 132 50C142 56 147 64 148 74Z" fill="#7f8a86" />
        <path d="M34 44C44 26 66 16 88 20C104 21.500 114 29 122 38C100 32 78 34 62 44C52 50 42 48 34 44Z" fill="#9faaa3" />
        <path d="M20 66q10-6 22-3M92 58q14-8 30-2" stroke="#5e6b69" strokeWidth="3" strokeLinecap="round" fill="none" />
        <path d="M70 21c-3-9 4-11 2-19M80 19c2-7-3-9 0-16" stroke="#5c8a50" strokeWidth="4" strokeLinecap="round" fill="none" />
      </svg>
      <Waves className="ub-horizon__sea" />
    </div>
  );
}

/** The floating plank the open-when bottles stand on. */
export function Driftwood(): ReactElement {
  return (
    <svg className="ub-plank" viewBox="0 0 340 22" preserveAspectRatio="none" aria-hidden="true">
      <path d="M8 7C60 2 130 6 190 4C250 2 300 5 332 6C340 9 338 16 328 17C260 21 90 21 14 18C3 17 1 10 8 7Z" fill="#b58a5a" />
      <path d="M22 11C90 8 140 12 206 10M232 13C262 11 292 13 316 12" stroke="#8a6338" strokeWidth="1.600" strokeLinecap="round" fill="none" />
    </svg>
  );
}
