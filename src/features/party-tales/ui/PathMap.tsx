// The chart of a tale: solid streams you have followed, faint ones you have not (spec 3.9). Nothing on it can be opened.
import { useMemo } from 'react';
import type { JSX } from 'react';
import { useReducedMotion } from '@/core/fx';
import { chartOf, edgesOf, mapOf } from '../logic/map';
import { MAP, chartText } from '../strings';
import type { Tale } from '../types';

export function PathMap({ tale, runs, draw }: { tale: Tale; runs: readonly { path: string[]; endingId: string }[]; draw?: readonly string[] | undefined }): JSX.Element {
  const still = useReducedMotion();
  const map = mapOf(tale);
  const chart = useMemo(() => chartOf(tale, runs), [tale, runs]);
  const drawn = useMemo(() => (draw ? edgesOf(map, draw) : new Set<string>()), [map, draw]);
  const endings = map.points.filter((p) => p.ending);
  const label = chartText(chart.streams, chart.endings.size, endings.length);
  // Followed streams last, so that a dotted line never crosses over a solid one.
  const edges = [...map.edges].sort((x, y) => Number(chart.followed.has(x.key)) - Number(chart.followed.has(y.key)));
  return (
    <figure data-map="" className="rounded-card bg-surface p-3 shadow-card">
      <svg viewBox={`0 0 ${map.width} ${map.height}`} role="img" aria-label={label} className="block h-auto w-full">
        {edges.map((e) => {
          const went = chart.followed.has(e.key);
          const fresh = drawn.has(e.key) && !still;
          return (
            <path key={e.key} d={e.d} fill="none" strokeLinecap="round" pathLength={fresh ? 1 : undefined} data-followed={went}
              className={went ? `stroke-tone ${fresh ? 'pt-draw' : ''}` : 'stroke-line-strong'}
              strokeWidth={went ? 4 : 2} strokeDasharray={went ? undefined : '1 7'} opacity={went ? 1 : 0.7} />
          );
        })}
        {map.points.map((p) => {
          if (p.ending) {
            const found = chart.endings.has(p.ending.id);
            return (
              <g key={p.id} transform={`translate(${p.x} ${p.y})`} data-ending={found ? 'found' : 'unknown'}>
                <circle r="17" className={found ? 'fill-shell-soft stroke-shell' : 'fill-surface-2 stroke-line-strong'} strokeWidth="2.4" strokeDasharray={found ? undefined : '4 4'} />
                <text textAnchor="middle" dominantBaseline="central" y="1" fontSize={found ? 17 : 15} fontWeight="800" className="fill-ink-2">{found ? p.ending.glyph : '?'}</text>
              </g>
            );
          }
          const seen = chart.visited.has(p.id);
          return p.kind === 'split'
            ? <rect key={p.id} x={p.x - 6} y={p.y - 6} width="12" height="12" rx="2.5" transform={`rotate(45 ${p.x} ${p.y})`} className={seen ? 'fill-surface stroke-tone' : 'fill-surface-2 stroke-line-strong'} strokeWidth="2.6" />
            : <circle key={p.id} cx={p.x} cy={p.y} r={p.kind === 'start' ? 8 : 6.5} className={seen ? (p.kind === 'start' ? 'fill-tone stroke-tone' : 'fill-surface stroke-tone') : 'fill-surface-2 stroke-line-strong'} strokeWidth="2.6" />;
        })}
      </svg>
      <figcaption className="flex flex-col gap-1 px-1 pt-2 text-[0.875rem] font-semibold leading-snug text-ink-2">
        <ul className="flex flex-wrap gap-x-3 gap-y-1">
          {endings.filter((p) => chart.endings.has(p.ending?.id as string)).map((p) => (
            <li key={p.id} className="font-bold text-ink">{`${p.ending?.glyph} ${p.ending?.title}`}</li>
          ))}
        </ul>
        {chart.hiddenStream ? <p>{MAP.thirdWay}</p> : null}
        {chart.allFound ? <p>{MAP.allFound}</p> : null}
      </figcaption>
    </figure>
  );
}
