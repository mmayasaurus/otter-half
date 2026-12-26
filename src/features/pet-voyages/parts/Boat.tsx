// The coracle: a round boat woven from kelp, one small flag per paddler, and whoever is aboard.
import type { ReactNode } from 'react';
import { useSession } from '@/core/sdk';
import { cx } from '@/core/ui';
import { Otter } from '@/kits/pet-otter-kit';
import type { OtterPose } from '@/kits/pet-otter-kit';
import type { MemberId } from '../types';
import type { Named } from '../data/store';
import './voyages.css';

export interface Passenger { id: MemberId; role: 'paddling' | 'riding' }

export function useMemberColor(): (id: MemberId | undefined) => string {
  const { space } = useSession();
  return (id) => space?.members.find((m) => m.id === id)?.color ?? 'var(--oh-cove)';
}

const WEAVE = [18, 34, 50, 66, 82, 98, 114, 130];

/** Just the boat. 150 x 75 units. */
export function Hull({ width, className }: { width: number; className?: string }): ReactNode {
  return (
    <svg className={className} width={width} height={width * 0.5} viewBox="0 0 150 75" aria-hidden="true" focusable="false">
      <ellipse className="pvy-ripple" cx="75" cy="64" rx="66" ry="7" fill="none" stroke="#f4fbf9" strokeWidth="2" />
      <path d="M10 28C14 54 34 68 75 68S136 54 140 28Z" fill="#7d8f45" stroke="#49551f" strokeWidth="3" strokeLinejoin="round" />
      <path d="M16 41C40 52 110 52 134 41M24 53C50 62 100 62 126 53" fill="none" stroke="#5d6c2c" strokeWidth="2.4" strokeLinecap="round" />
      <g stroke="#a5b566" strokeWidth="2.4" strokeLinecap="round">
        {WEAVE.map((x, i) => <path key={x} d={`M${x + 2} ${33 + (i % 2) * 3}q3 6 0 12M${x + 7} ${44 + (i % 2) * 3}q2 5-1 9`} fill="none" />)}
      </g>
      <path d="M7 28Q75 40 143 28" fill="none" stroke="#c9b27a" strokeWidth="7" strokeLinecap="round" />
      <path d="M7 26.500Q75 38 143 26.500" fill="none" stroke="#ead9a8" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

function Flag({ color, size }: { color: string; size: number }): ReactNode {
  return (
    <svg width={size} height={size * 1.5} viewBox="0 0 24 36" aria-hidden="true" focusable="false">
      <path d="M4 35V3" stroke="#6b5328" strokeWidth="2.600" strokeLinecap="round" />
      <path className="pvy-flag" d="M5 4.500Q12 1 21 6.500 13 9.500 5 14Z" fill={color} stroke="#33280f" strokeOpacity=".35" strokeWidth="1" />
    </svg>
  );
}

/** The rim hides the paws, so everybody aboard shows from the chest up. */
export function Boat({ crew, named, size = 150, still = false, pose, className }: {
  crew: readonly Passenger[]; named: (id: MemberId) => Named; size?: number; still?: boolean;
  /** what the paddlers are doing, default carrying the paddle */
  pose?: OtterPose; className?: string;
}): ReactNode {
  const color = useMemberColor();
  const otter = Math.round(size * (crew.length > 1 ? 0.58 : 0.62));
  return (
    <div className={cx('relative', className)} style={{ width: size, height: size * 0.72 }}>
      <div className={cx('absolute inset-0', !still && 'pvy-bob')}>
        <div className="absolute flex justify-between" style={{ left: size * 0.02, right: size * -0.07, bottom: size * 0.27 }}>
          {crew.filter((c) => c.role === 'paddling').map((c) => <Flag key={c.id} color={color(c.id)} size={size * 0.15} />)}
        </div>
        <div className="absolute inset-x-0 flex items-end justify-center" style={{ bottom: size * 0.12 }}>
          {crew.map((c) => (
            <span key={c.id} className="relative block" style={{ marginInline: crew.length > 1 ? -size * 0.11 : 0 }}>
              <Otter memberId={c.id} size={otter} pose={c.role === 'riding' ? 'sleep-kelp' : (pose ?? 'carry')} animate={!still}
                label={c.role === 'riding' ? `${named(c.id).name} asleep in the bow` : `${named(c.id).name} in the boat`} />
              {c.role === 'riding' && (
                <span style={{ right: otter * 0.2, top: -otter * 0.04 }} className="pvy-zz absolute font-display text-sm font-bold text-white [text-shadow:0_1px_2px_rgb(0_0_0/0.5)]" aria-hidden="true">zz</span>
              )}
            </span>
          ))}
        </div>
        <Hull width={size} className="absolute inset-x-0 bottom-0" />
      </div>
    </div>
  );
}
