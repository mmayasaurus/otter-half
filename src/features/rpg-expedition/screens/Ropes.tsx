// Every rope of the chart as one still drawing under the stops.
import { memo, useMemo } from 'react';
import type { JSX } from 'react';
import type { ExpeditionDoc } from '@/kits/rpg-save';
import { chartHeight, nodeOf, ropesOf, rowsOf } from '../logic/map';

export const Ropes = memo(function Ropes({ exp, crumbsFrom }: { exp: ExpeditionDoc; crumbsFrom?: number }): JSX.Element {
  const ropes = useMemo(() => ropesOf(exp), [exp]);
  const height = chartHeight(rowsOf(exp.map));
  // after a regroup: biscuit crumbs along the stretch the pair walked down
  const crumbs = crumbsFrom === undefined ? [] : ropes.filter((r) => r.look === 'traveled' && (nodeOf(exp.map, r.to)?.row ?? 0) > crumbsFrom);
  return (
    <svg className={`exp-ropes ${exp.status === 'done' ? 'exp-glow' : ''}`} viewBox={`0 0 100 ${height}`} preserveAspectRatio="none" aria-hidden="true">
      {ropes.map((r) => (
        <g key={r.key}>
          <path className={r.look === 'ahead' ? 'exp-rope-ahead-edge' : 'exp-rope-edge'} d={r.d} />
          <path className={`exp-rope-${r.look}`} d={r.d} />
        </g>
      ))}
      {crumbs.map((r) => <path key={`c${r.key}`} className="exp-crumbs" d={r.d} />)}
    </svg>
  );
});
