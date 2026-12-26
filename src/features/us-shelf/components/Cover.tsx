// A little cover drawn from the title (spec 6.2): seven shapes by kind, eight patterns, eight colour pairs, nothing stored.
// Always decorative: the title is printed beside it.
import { memo, useId, type ReactElement, type ReactNode } from 'react';
import { coverPlan, type Pattern } from '../logic/cover';
import type { Kind } from '../types';

interface Ink { ground: string; mark: string; letter: string; edge: string; deep: string }

/** Where the pattern is printed, where the initials sit, and what is drawn behind and in front. All in a 100 × 100 box. */
interface Shape { area: ReactNode; at: [number, number]; size: number; back?(i: Ink): ReactNode; front?(i: Ink): ReactNode }

const shade = 'rgb(from var(--oh-ink) r g b / 0.16)';

const SHAPES: Record<Kind, Shape> = {
  // a tin lid
  film: {
    area: <circle cx="50" cy="50" r="40" />, at: [50, 51], size: 32,
    back: (i) => <><circle cx="50" cy="52" r="46" fill={i.deep} /><circle cx="50" cy="50" r="46" fill={i.edge} /></>,
    front: (i) => (
      <>
        <circle cx="50" cy="50" r="40" fill="none" stroke={i.deep} strokeWidth="2" />
        {[45, 135, 225, 315].map((a) => <circle key={a} cx={50 + 43 * Math.cos((a * Math.PI) / 180)} cy={50 + 43 * Math.sin((a * Math.PI) / 180)} r="1.6" fill={i.deep} />)}
      </>
    ),
  },
  // a small rounded set on two legs
  series: {
    area: <rect x="13" y="27" width="74" height="52" rx="11" />, at: [50, 54], size: 28,
    back: (i) => (
      <>
        <path d="M37 6 L50 21 L66 4" fill="none" stroke={i.deep} strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M28 84 L23 95 M72 84 L77 95" stroke={i.deep} strokeWidth="5" strokeLinecap="round" />
        <rect x="6" y="20" width="88" height="67" rx="17" fill={i.edge} stroke={i.deep} strokeWidth="2" />
      </>
    ),
  },
  // spine, boards and the edge of the pages
  book: {
    area: <path d="M27 6 H78 Q84 6 84 12 V84 Q84 90 78 90 H27 Z" />, at: [56, 48], size: 29,
    back: (i) => (
      <>
        <path d="M22 88 H83 V96 H24 Q17 96 17 90 Z" fill="var(--oh-surface)" stroke={i.deep} strokeWidth="2" />
        <path d="M27 6 H23 Q16 6 16 13 V91 Q17 86 27 86 Z" fill={i.deep} />
      </>
    ),
    front: (i) => <><path d="M27 6 H78 Q84 6 84 12 V84 Q84 90 78 90 H27 Z" fill="none" stroke={i.deep} strokeWidth="2" /><path d="M33 6 V90" stroke={shade} strokeWidth="2" /></>,
  },
  // a rounded square with sound coming out of the corner
  podcast: {
    area: <rect x="8" y="18" width="70" height="74" rx="20" />, at: [43, 56], size: 30,
    back: (i) => (
      <g fill="none" stroke={i.deep} strokeWidth="5" strokeLinecap="round">
        <path d="M74 6 Q94 8 94 28" /><path d="M71 -4 Q105 -3 105 31" opacity="0.5" transform="translate(-6 7)" />
      </g>
    ),
    front: (i) => <rect x="8" y="18" width="70" height="74" rx="20" fill="none" stroke={i.deep} strokeWidth="2.5" />,
  },
  // a sleeve with the disc peeking out
  album: {
    area: <rect x="5" y="14" width="72" height="72" rx="4" />, at: [41, 51], size: 30,
    back: () => (
      <>
        <circle cx="64" cy="50" r="32" fill="var(--oh-ink)" opacity="0.88" />
        <circle cx="64" cy="50" r="26" fill="none" stroke="var(--oh-surface)" strokeWidth="1" opacity="0.35" />
        <circle cx="64" cy="50" r="19" fill="none" stroke="var(--oh-surface)" strokeWidth="1" opacity="0.35" />
      </>
    ),
    front: (i) => <rect x="5" y="14" width="72" height="72" rx="4" fill="none" stroke={i.deep} strokeWidth="2" />,
  },
  // a chunky tile
  game: {
    area: <rect x="11" y="8" width="78" height="76" rx="18" />, at: [50, 47], size: 32,
    back: (i) => <rect x="11" y="16" width="78" height="78" rx="19" fill={i.deep} />,
    front: (i) => <><rect x="11" y="8" width="78" height="76" rx="18" fill="none" stroke={i.deep} strokeWidth="2" /><path d="M22 22 Q24 15 32 14" fill="none" stroke="var(--oh-surface)" strokeWidth="3.5" strokeLinecap="round" opacity="0.6" /></>,
  },
  // a pebble
  other: {
    area: <path d="M50 10 C76 8 95 28 93 53 C91 79 70 91 46 90 C22 89 6 73 7 50 C8 28 26 12 50 10 Z" />, at: [50, 51], size: 32,
    back: (i) => <path d="M50 14 C76 12 95 32 93 57 C91 83 70 95 46 94 C22 93 6 77 7 54 C8 32 26 16 50 14 Z" fill={i.deep} />,
    front: () => <path d="M22 33 Q30 20 46 18" fill="none" stroke="var(--oh-surface)" strokeWidth="4" strokeLinecap="round" opacity="0.55" />,
  },
};

const WAVE = 'q6.25 -9 12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0 t12.5 0';

function Print({ kind, shift: s }: { kind: Pattern; shift: number }): ReactElement {
  switch (kind) {
    case 'waves':
      return <g fill="none" stroke="currentColor" strokeWidth="4.5" strokeLinecap="round">{[4, 20, 36, 52, 68, 84, 100].map((y, n) => <path key={y} d={`M${-25 - s / 2 + (n % 2) * 6} ${y} ${WAVE}`} />)}</g>;
    case 'kelp':
      return (
        <g fill="currentColor">
          {[6, 30, 54, 78, 102].map((x, n) => (
            <g key={x} transform={`translate(${x - s / 3} ${n % 2 ? 12 : -4})`}>
              <path d="M0 110 Q10 92 0 74 T0 38 T0 2" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
              {[88, 66, 44, 22].map((y, k) => <ellipse key={y} cx={k % 2 ? -6 : 8} cy={y} rx="7.5" ry="3.6" transform={`rotate(${k % 2 ? 32 : -32} ${k % 2 ? -6 : 8} ${y})`} />)}
            </g>
          ))}
        </g>
      );
    case 'moons':
      return (
        <g fill="currentColor">
          {[[16, 14], [52, 24], [86, 12], [30, 52], [70, 58], [12, 88], [50, 92], [90, 88]].map(([x, y], n) => (
            <path key={`${x}`} d="M4 -9 A9 9 0 1 0 9 4 A7.5 7.5 0 0 1 4 -9 Z" transform={`translate(${x} ${y}) rotate(${s * 7 + n * 9}) scale(1.15)`} />
          ))}
        </g>
      );
    case 'stripes':
      return <g stroke="currentColor" strokeWidth="8" transform={`rotate(${s > 12 ? 32 : -32} 50 50)`}>{[-30, -12, 6, 24, 42, 60, 78, 96, 114, 132].map((x) => <path key={x} d={`M${x + s / 3} -40 V140`} />)}</g>;
    case 'pebbles':
      return (
        <g fill="currentColor">
          {[[12, 12, 9, 6], [40, 8, 7, 5], [70, 14, 11, 7], [95, 34, 8, 6], [22, 36, 11, 8], [54, 34, 7, 5], [8, 62, 8, 6], [80, 58, 10, 7], [38, 68, 9, 6], [62, 82, 12, 8], [18, 90, 11, 7], [92, 86, 7, 5]].map(([x, y, a, b], n) => (
            <ellipse key={n} cx={x} cy={y} rx={a} ry={b} transform={`rotate(${n * 37 + s * 4} ${x} ${y})`} />
          ))}
        </g>
      );
    case 'scales':
      return (
        <g fill="none" stroke="currentColor" strokeWidth="3.5">
          {[0, 1, 2, 3, 4, 5, 6].flatMap((row) => [-1, 0, 1, 2, 3, 4, 5].map((col) => {
            const x = col * 22 + (row % 2) * 11 + s / 4 - 4;
            const y = row * 16 - 4;
            return <path key={`${row}/${col}`} d={`M${x} ${y} A11 11 0 0 0 ${x + 22} ${y}`} />;
          }))}
        </g>
      );
    case 'sunrise':
      return (
        <g transform={`translate(${s / 3 - 4} 0)`}>
          <circle cx="50" cy="88" r="26" fill="currentColor" />
          <g stroke="currentColor" strokeWidth="5.5" strokeLinecap="round">
            {[-80, -57, -34, -11, 12, 35, 58, 81].map((a) => <path key={a} d="M50 52 V8" transform={`rotate(${a} 50 88)`} />)}
          </g>
        </g>
      );
    case 'beam':
      return (
        <g fill="currentColor" transform={s > 12 ? 'translate(100 0) scale(-1 1)' : undefined}>
          <path d="M20 34 L104 2 V52 Z" opacity="0.6" />
          <path d="M20 34 L-4 24 V44 Z" opacity="0.6" />
          <path d="M14 40 H26 L31 96 H9 Z M13 29 H27 V38 H13 Z M12 27 L20 19 L28 27 Z" />
          <path d={`M-20 92 ${WAVE}`} fill="none" stroke="currentColor" strokeWidth="4" />
        </g>
      );
  }
}

export const Cover = memo(function Cover({ title, kind, size, className }: { title: string; kind: Kind; size: number | string; className?: string }): ReactElement {
  const id = useId();
  const plan = coverPlan(title, kind);
  const shape = SHAPES[kind];
  const base = `var(--oh-${plan.colour})`;
  const soft = `var(--oh-${plan.colour}-soft)`;
  const ink: Ink = plan.bold
    ? { ground: base, mark: `color-mix(in oklab, ${soft} 42%, ${base})`, letter: `var(--oh-${plan.colour}-ink)`, edge: `color-mix(in oklab, ${base} 78%, ${soft})`, deep: `color-mix(in oklab, ${base} 72%, var(--oh-ink))` }
    : { ground: soft, mark: `color-mix(in oklab, ${base} 34%, ${soft})`, letter: base, edge: `color-mix(in oklab, ${soft} 70%, ${base})`, deep: `color-mix(in oklab, ${base} 80%, var(--oh-ink))` };
  const [x, y] = shape.at;
  return (
    <svg viewBox="0 0 100 100" width={size} height={size} aria-hidden="true" focusable="false" className={className} data-cover={`${plan.pattern}/${plan.colour}/${plan.bold ? 1 : 0}/${plan.initials}`} style={{ display: 'block', flex: 'none', overflow: 'visible' }}>
      <clipPath id={id}>{shape.area}</clipPath>
      {shape.back?.(ink)}
      <g clipPath={`url(#${id})`}>
        <rect width="100" height="100" fill={ink.ground} />
        <g style={{ color: ink.mark }}><Print kind={plan.pattern} shift={plan.shift} /></g>
        <text x={x} y={y} textAnchor="middle" dominantBaseline="central" className="font-display" fontSize={plan.initials.length > 1 ? shape.size : shape.size * 1.3} fontWeight="700"
          fill={ink.letter} stroke={ink.ground} strokeWidth="9" strokeLinejoin="round" paintOrder="stroke">{plan.initials}</text>
      </g>
      {shape.front?.(ink)}
    </svg>
  );
});
