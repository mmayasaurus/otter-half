// The coast at night: a winding shore, a hundred lamp posts, the lit ones larger and glowing.
import { useId, useMemo, type ReactElement } from 'react';
import { LANTERN } from '../config';
import { t } from '../strings';
import { SHORE, SHORE_PATH, shorePoints } from './shore';
import './economy.css';

const POINTS = shorePoints(LANTERN.perCoast);
const STARS = Array.from({ length: 22 }, (_, i) => ({ x: (i * 97) % 356 + 2, y: (i * 61) % 208 + 4, r: i % 4 === 0 ? 1.100 : 0.700 }));

function TinyOtter({ x, y, flip }: { x: number; y: number; flip?: boolean }): ReactElement {
  return (
    <g transform={`translate(${x} ${y})`}>
      <g className="eco-float">
        <g transform={flip ? 'scale(-1 1)' : undefined} fill="#071a24" stroke="#9fd3dc" strokeWidth="0.700" strokeLinejoin="round">
          <path d="M-9 1.200c3-2.600 9-3 13-1.200 1-2.600 4.600-2.800 5.600-.6.900 2-.6 3.800-2.800 3.800H-4c-2.600 0-4.400-.6-5-2Z" />
          <path d="M-1.500-1.200c.6-1.800 2.200-2 3-.4M-8.500 1.200l-3.200-1.500" fill="none" strokeLinecap="round" />
        </g>
      </g>
      <path d="M-13 4.200c4 1.300 8-1.300 12 0s8 1.300 12 0" stroke="#5fa9b8" strokeWidth="0.900" fill="none" strokeLinecap="round" />
    </g>
  );
}

export function CoastArt({ lit, fresh, name }: { lit: number; fresh?: boolean; name: string }): ReactElement {
  const id = useId();
  const newest = lit > 0 ? POINTS[lit - 1]! : null;
  const otters = useMemo(() => {
    const at = newest ?? { x: SHORE.width / 2, y: 42 };
    return { x: Math.min(SHORE.width - 44, Math.max(40, at.x)), y: at.y + 25 };
  }, [newest]);
  return (
    <svg viewBox={`0 0 ${SHORE.width} ${SHORE.height}`} className="block h-auto w-full" role="img" aria-label={`${name}. ${t('coast.aria', { n: lit, all: LANTERN.perCoast })}`}>
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1">
          <stop stopColor="#123a4d" />
          <stop offset="1" stopColor="#0a2230" />
        </linearGradient>
        <radialGradient id={`${id}g`}>
          <stop stopColor="#ffd98a" stopOpacity="0.750" />
          <stop offset="1" stopColor="#ffb445" stopOpacity="0" />
        </radialGradient>
      </defs>
      <rect width={SHORE.width} height={SHORE.height} fill={`url(#${id}s)`} />
      {STARS.map((s, i) => <circle key={i} cx={s.x} cy={s.y} r={s.r} fill="#d6ecf0" opacity="0.350" />)}
      <path d={SHORE_PATH} stroke="#2d5a68" strokeWidth="25" strokeLinecap="round" strokeLinejoin="round" fill="none" opacity="0.550" />
      <path d={SHORE_PATH} stroke="#8a7350" strokeWidth="17" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      <path d={SHORE_PATH} stroke="#b3986b" strokeWidth="11" strokeLinecap="round" strokeLinejoin="round" fill="none" />
      {POINTS.slice(0, lit).map((p, i) => <circle key={i} cx={p.x} cy={p.y} r={(i + 1) % 10 === 0 ? 15 : 10} fill={`url(#${id}g)`} />)}
      {POINTS.map((p, i) => {
        const post = (i + 1) % LANTERN.waypointEvery === 0;
        const on = i < lit;
        const r = on ? (post ? 4.200 : 2.900) : post ? 2.600 : 1.300;
        return (
          <circle
            key={i} cx={p.x} cy={p.y} r={r} className={fresh && i === lit - 1 ? 'eco-new-lantern' : undefined}
            fill={on ? '#fff0c2' : '#5d4b30'} stroke={on ? '#e08a1e' : '#5d4b30'} strokeWidth={on ? 1.200 : 0.500}
          />
        );
      })}
      <TinyOtter x={otters.x - 13} y={otters.y} />
      <TinyOtter x={otters.x + 15} y={otters.y + 1.500} flip />
    </svg>
  );
}
