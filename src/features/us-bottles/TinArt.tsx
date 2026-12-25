// The riveted capsule tin: a lid that lifts and a dial that counts the days.
import type { ReactElement, ReactNode } from 'react';
import './bottles.css';

const RIVETS = [32, 56, 124, 148];
export function TinArt({ days, open, size = 180, tint = '#5d8f95', peek, badge }: {
  /** shown on the dial; undefined leaves the face blank */
  days?: number; open?: boolean; size?: number; tint?: string;
  /** someone looking over the rim */
  peek?: ReactNode;
  /** an emoji on the dial instead of the number */
  badge?: string;
}): ReactElement {
  const turn = open || days === undefined ? 0 : Math.min(days, 365) / 365 * 360;
  return (
    <span className="ub-tin relative inline-block" data-open={open ? '' : undefined} style={{ width: size, height: size }} aria-hidden="true">
      {peek && <span className="absolute left-1/2 -translate-x-1/2" style={{ top: -size * 0.02 }}>{peek}</span>}
      <svg viewBox="0 0 180 180" width={size} height={size} className="relative block overflow-visible">
        <g className="ub-tin__glow"><path d="M34 66 6 8h168l-28 58Z" fill="#ffe08a" opacity=".5" /><path d="M48 66 38 22h104l-10 44Z" fill="#fff3c4" opacity=".7" /></g>
        <ellipse cx="90" cy="168" rx="70" ry="7" fill="#000" opacity=".12" />
        <rect x="24" y="60" width="132" height="106" rx="14" fill={tint} stroke="#2c4d54" strokeWidth="3" />
        <path d="M34 76v76" stroke="#fff" strokeOpacity=".45" strokeWidth="6" strokeLinecap="round" />
        <path d="M24 152h132" stroke="#2c4d54" strokeOpacity=".4" strokeWidth="2" />
        <g fill="#e8d6a6" stroke="#2c4d54" strokeWidth="1">{RIVETS.map((x) => <circle key={x} cx={x} cy="158" r="3" />)}</g>
        <circle cx="90" cy="112" r="34" fill="#e8d6a6" stroke="#2c4d54" strokeWidth="3" />
        <circle cx="90" cy="112" r="24" fill="#fffaf0" stroke="#2c4d54" strokeWidth="1.500" />
        <g stroke="#2c4d54" strokeWidth="2">{Array.from({ length: 12 }, (_, i) => <path key={i} d="M90 81v4" transform={`rotate(${i * 30} 90 112)`} />)}</g>
        <g className="ub-tin__hand" style={{ transform: `rotate(${turn}deg)` }}><path d="M90 78l5 10H85z" fill="#c9513c" /></g>
        <text x="90" y={badge ? 121 : 119} textAnchor="middle" fontSize={badge ? 24 : days !== undefined && days > 999 ? 15 : 20} fontWeight="800" fill="#2c4d54">{badge ?? (open ? 0 : days ?? '')}</text>
        <g className="ub-tin__lid">
          <rect x="17" y="42" width="146" height="25" rx="10" fill={tint} stroke="#2c4d54" strokeWidth="3" />
          <rect x="17" y="42" width="146" height="25" rx="10" fill="#fff" opacity=".22" />
          <path d="M20 67q9 9 17 1t18 2 17-1 20 2 17-2 18 2 17-2 16-2" fill="none" stroke="#c9513c" strokeWidth="5" strokeLinecap="round" />
          <g fill="#e8d6a6" stroke="#2c4d54" strokeWidth="1">{RIVETS.map((x) => <circle key={x} cx={x} cy="54" r="3" />)}</g>
        </g>
      </svg>
    </span>
  );
}
