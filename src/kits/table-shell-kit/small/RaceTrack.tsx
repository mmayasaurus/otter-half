import { useLayoutEffect, useRef, useState, type ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { TRACK_HEIGHT, trackLayout, trackNumber, trackRoom } from '../result';

const WIDTH = 328;

/** The race to a target: two lanes, two marker shapes. */
export function RaceTrack(
  { target, scores, marks = [], names, previous }:
  { target: number; scores: [number, number]; marks?: number[]; names?: [string, string]; previous?: [number, number] },
): ReactElement {
  const box = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(WIDTH);
  const still = useReducedMotion();
  useLayoutEffect(() => {
    const el = box.current;
    if (!el || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => entry && entry.contentRect.width > 0 && setWidth(entry.contentRect.width));
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  const room = trackRoom(target, scores); // one for all, or the marks would not share a scale
  const layout = trackLayout(target, scores, marks, width, room);
  const before = previous && trackLayout(target, previous, [], width, room);
  const goal = trackLayout(target, [target, target], [], width, room).lanes[0].x;
  const start = trackLayout(target, [0, 0], [], width, room).lanes[0].x;
  const slide = { transition: still ? 'none' : 'transform 300ms var(--ease-glide)' };
  const label = `Race to ${target}: ${names?.[0] ?? 'one side'} ${scores[0]}, ${names?.[1] ?? 'the other side'} ${scores[1]}.`;
  return (
    <div ref={box} className="w-full max-w-[420px]">
      <svg width={width} height={TRACK_HEIGHT} viewBox={`0 0 ${width} ${TRACK_HEIGHT}`} role="img" aria-label={label} className="block">
        {layout.ticks.map((t) => (
          <g key={t.label}>
            <line x1={t.x} x2={t.x} y1="4" y2="46" className="stroke-line-strong" strokeWidth="1.5" strokeDasharray="3 3" />
            <text x={t.x} y="55" textAnchor="middle" className="fill-ink-2 text-[10px] font-semibold">{trackNumber(Number(t.label))}</text>
          </g>
        ))}
        {layout.lanes.map((lane, i) => {
          const tone = i === 0 ? 'stroke-primary' : 'stroke-accent';
          const fill = i === 0 ? 'fill-primary' : 'fill-accent';
          const back = before?.lanes[i];
          return (
            <g key={i}>
              <line x1={start} x2={goal} y1={lane.y} y2={lane.y} className="stroke-line" strokeWidth="6" strokeLinecap="round" />
              <line x1={start} x2={Math.max(start, lane.x)} y1={lane.y} y2={lane.y} className={tone} strokeWidth="6" strokeLinecap="round" opacity="0.45" />
              {back && back.x !== lane.x && <circle cx={back.x} cy={back.y} r="6" className={fill} opacity="0.3" />}
              <g style={{ transform: `translate(${lane.x}px, ${lane.y}px)`, ...slide }}>
                {i === 0 ? (
                  <>
                    <circle r="9" className="fill-primary stroke-surface" strokeWidth="2" />
                    <circle r="3" className="fill-primary-ink" />
                  </>
                ) : (
                  <>
                    <rect x="-8.5" y="-8.5" width="17" height="17" rx="5" className="fill-accent stroke-surface" strokeWidth="2" />
                    <circle r="4" fill="none" className="stroke-accent-ink" strokeWidth="2" />
                  </>
                )}
              </g>
              <text x={width - 2} y={lane.y + 4.5} textAnchor="end" className="nums fill-ink text-[13px] font-bold">{`${trackNumber(scores[i]!)} / ${trackNumber(target)}`}</text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}
