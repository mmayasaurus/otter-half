// Dreams that happened, joined in date order (spec 3.6, 8.5).
import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { constellation, lineThrough } from '../logic/sky';
import { STAR } from './common';

export function Constellation({ rows, fresh, onStar, rowHeight = 96 }: {
  rows: readonly { id: string; tints: string[] }[];
  /** the star that has just joined: its line draws itself */
  fresh?: string;
  onStar?(id: string): void;
  rowHeight?: number;
}): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(340);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const read = (): void => setWidth(el.clientWidth || 340);
    read();
    if (typeof ResizeObserver === 'undefined') return;
    const watch = new ResizeObserver(read);
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const { points, height } = constellation(rows.map((r) => r.id), width, rowHeight);
  const at = fresh ? rows.findIndex((r) => r.id === fresh) : -1;
  // The new line runs to the star before it in time, or from the one after when it is the very first.
  const [a, b] = at > 0 ? [points[at - 1], points[at]] : at === 0 && points[1] ? [points[1], points[0]] : [];
  return (
    <div ref={box} aria-hidden="true" data-constellation={rows.length}>
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} className="block">
        {points.map((p, i) => {
          const q = points[i + 1];
          if (!q || (a && b && [p, q].includes(a) && [p, q].includes(b))) return null;
          return <path key={rows[i].id} d={lineThrough([p, q])} stroke="#fff4d6" strokeOpacity="0.55" strokeWidth="1.500" strokeDasharray="1 5" strokeLinecap="round" fill="none" />;
        })}
        {a && b && <path className="usw-draw" pathLength={1} d={lineThrough([a, b])} stroke="#ffd97a" strokeWidth="2.500" strokeLinecap="round" fill="none" />}
        {points.map((p, i) => {
          const { id, tints } = rows[i];
          const size = tints.length > 1 ? 26 : 20;
          return (
            <g key={id} transform={`translate(${p.x} ${p.y})`} onClick={onStar && (() => onStar(id))} className={onStar ? 'cursor-pointer' : undefined}>
              <circle r="22" fill="transparent" />
              <g className={id === fresh ? 'usw-born' : undefined}>
                <circle r={size * 0.8} fill={tints[0] ?? '#fff4d6'} opacity="0.35" />
                <path d={STAR} transform={`translate(${-size / 2} ${-size / 2}) scale(${size / 24})`} fill="#fff4d6" stroke={tints[1] ?? tints[0]} strokeWidth="1.600" strokeLinejoin="round" />
              </g>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
