import type { ReactElement } from 'react';
import { PEBBLE_EDGE, PEBBLE_TINTS, SHADOW, SHINE } from './looks';
import { PEBBLE_R, pebblePositions } from './pebble-layout';

export function Pebble({ x, y, tint }: { x: number; y: number; tint: number }): ReactElement {
  return (
    <g transform={`translate(${x} ${y})`}>
      <ellipse cy={3} rx={PEBBLE_R} ry={PEBBLE_R - 1} fill={SHADOW} opacity={0.35} />
      <ellipse rx={PEBBLE_R} ry={PEBBLE_R - 1.5} fill={PEBBLE_TINTS[tint % PEBBLE_TINTS.length]} stroke={PEBBLE_EDGE} strokeWidth={2.4} transform={`rotate(${tint * 40})`} />
      <ellipse cx={-4} cy={-4.5} rx={4} ry={2.4} fill={SHINE} opacity={0.5} transform="rotate(-24 -4 -4.5)" />
    </g>
  );
}

/** A heap of pebbles. Above twelve the picture stops growing and the numeral carries the truth. */
export function Pebbles({ count, size, rx = 40, ry = 40, seed = 0, numeral = true }: {
  count: number; size?: number; rx?: number; ry?: number; seed?: number; numeral?: boolean;
}): ReactElement {
  const n = Math.max(0, Math.floor(count));
  const art = (
    <>
      {pebblePositions(n, seed, rx, ry).map((p, i) => <Pebble key={i} {...p} />)}
      {numeral && (
        <text y={14} textAnchor="middle" fontSize={40} fontWeight={800} className="font-body tabular-nums" fill={PEBBLE_TINTS[0]} stroke={PEBBLE_EDGE} strokeWidth={9} strokeLinejoin="round" style={{ paintOrder: 'stroke' }}>
          {n}
        </text>
      )}
    </>
  );
  if (size === undefined) return <g aria-hidden="true">{art}</g>;
  return (
    <svg width={size} height={size} viewBox="-50 -50 100 100" role="img" aria-label={n === 1 ? '1 pebble' : `${n} pebbles`} className="block shrink-0">
      {art}
    </svg>
  );
}
