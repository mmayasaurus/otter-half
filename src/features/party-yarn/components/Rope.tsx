// Progress as a rope with one knot per written line. The knots carry the writers' colours.
import { motion } from 'motion/react';
import { useReducedMotion } from '@/core/fx';

const WIDTH = 344;
const EDGE = 14;
const MID = 15;
const sag = (x: number): number => MID + Math.sin(x / 13) * 2.2;

export interface RopeProps {
  written: number;
  length: number;
  /** its knot gets a bow once it is tied */
  twistTurn: number;
  /** the colour of a turn's writer */
  colorOf: (turn: number) => string | undefined;
}

export function Rope({ written, length, twistTurn, colorOf }: RopeProps) {
  const reduced = useReducedMotion();
  const width = WIDTH;
  const step = (width - EDGE * 2) / (length + 0.5);
  const at = (t: number): number => EDGE + step * (t - 0.5);
  const points = Array.from({ length: Math.ceil((width - 18) / 4) }, (_, i) => `${i * 4},${sag(i * 4).toFixed(1)}`).join(' ');
  const end = width - 16;
  return (
    <svg viewBox={`0 0 ${width} 30`} className="mx-auto block h-7 w-full" role="img" aria-label={`${written} of ${length} knots`} preserveAspectRatio="xMidYMid meet">
      <polyline points={points} className="text-line-strong" fill="none" stroke="currentColor" strokeWidth={4} strokeLinecap="round" />
      <polyline points={points} className="text-surface" fill="none" stroke="currentColor" strokeWidth={1.2} strokeDasharray="1.5 4.5" strokeLinecap="round" />
      <g className="text-line-strong" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" fill="none">
        <path d={`M${end} ${MID}l9-5M${end} ${MID}h11M${end} ${MID}l9 5`} />
      </g>
      {Array.from({ length }, (_, i) => i + 1).map((t) => {
        const x = at(t);
        const y = sag(x);
        if (t > written) return <circle key={t} cx={x} cy={y} r={2.4} className="fill-bg stroke-line-strong" strokeWidth={1.4} />;
        return (
          <motion.g key={t} initial={reduced || t < written ? false : { scale: 0 }} animate={{ scale: 1 }} transition={{ type: 'spring', stiffness: 420, damping: 12 }}
            style={{ transformBox: 'fill-box', transformOrigin: 'center' }}>
            {t === twistTurn ? <path d={`M${x} ${y}c-3-7-9-7-8-3s5 4 8 3c3-7 9-7 8-3s-5 4-8 3`} className="fill-accent-soft stroke-accent" strokeWidth={1.5} strokeLinejoin="round" /> : null}
            <circle cx={x} cy={y} r={5} fill={colorOf(t) ?? 'currentColor'} className="stroke-surface text-ink-3" strokeWidth={1.5} />
          </motion.g>
        );
      })}
    </svg>
  );
}

/** The same count in a list row: a loop of rope with a bead per turn. */
export function RopeLoop({ written, length }: { written: number; length: number }) {
  const R = 16;
  return (
    <svg viewBox="0 0 44 44" className="size-11 shrink-0" aria-hidden="true">
      <circle cx={22} cy={22} r={R} className="fill-tone-soft stroke-line-strong" strokeWidth={2} />
      {Array.from({ length }, (_, i) => {
        const a = (i / length) * Math.PI * 2 - Math.PI / 2;
        const done = i < written;
        return <circle key={i} cx={22 + Math.cos(a) * R} cy={22 + Math.sin(a) * R} r={done ? 2.8 : 1.5} className={done ? 'fill-tone stroke-surface' : 'fill-line-strong'} strokeWidth={0.8} />;
      })}
      <text x={22} y={26.5} textAnchor="middle" className="nums fill-ink font-display text-[0.8rem] font-semibold">{written}</text>
    </svg>
  );
}
