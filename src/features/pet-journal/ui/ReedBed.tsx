// The reeds of a month, one per page. Purely a picture: whatever it tells is also said in words next to it.
import { useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { reedX, reedsFor } from '../logic/reeds';
import type { Reed, ReedHead } from '../logic/reeds';
import type { PageKind } from '../types';
import './reeds.css';

const W = 360;
const STEM = 'color-mix(in oklab, var(--oh-good) 72%, var(--oh-surface))';

const HEADS: Record<ReedHead, ReactNode> = {
  cattail: <><path d="M0 0v-8" stroke={STEM} strokeWidth={1.6} /><rect x={-3.6} y={0} width={7.2} height={19} rx={3.6} fill="var(--oh-warn)" /><path d="M-1.4 4v9" stroke="var(--oh-warn-soft)" strokeWidth={1.2} opacity={0.6} /></>,
  plume: (
    <g stroke="var(--oh-shell)" strokeWidth={1.8} fill="none">
      <path d="M0 20C-1 8-1 0 3-8" /><path d="M0 15c-5-2-7-6-7-10M0 9c-4-2-5-5-5-9M0 16c5-2 7-5 8-10M0 10c4-2 6-5 7-10M1 3c2-1 4-4 5-8" />
    </g>
  ),
  flower: <g transform="translate(0 3)">{[0, 72, 144, 216, 288].map((a) => <ellipse key={a} cx={0} cy={-5.2} rx={3.3} ry={5} fill="var(--oh-accent)" opacity={0.85} transform={`rotate(${a})`} />)}<circle r={3} fill="var(--oh-select)" /></g>,
  leaf: <path d="M0 14C-3 2 5-6 11-3c4 2 2 8-2 7" fill="none" stroke="var(--oh-good)" strokeWidth={2.6} />,
};

function Stalk({ reed, x, base, still, fresh, depth }: { reed: Reed; x: number; base: number; still: boolean; fresh: boolean; depth: number }): ReactNode {
  const h = reed.height;
  const style = { '--lean': `${reed.lean}deg`, '--pace': `${4 + reed.phase * 2}s`, '--late': `${-reed.phase * 5}s` } as CSSProperties;
  const side = reed.phase > 0.5 ? 1 : -1;
  return (
    <g transform={`translate(${x} ${base})`} opacity={0.78 + depth * 0.22}>
      <g className={fresh && !still ? 'rn-grow' : undefined}>
        <g className={still ? 'rn-reed' : 'rn-reed rn-sway'} style={style}>
          <path d={`M0 4C${side * 1.5} ${-h * 0.4} 0 ${-h * 0.7} 0 ${-h + 12}`} fill="none" stroke={STEM} strokeWidth={2.4} />
          <path d={`M0 0C${side * 5} ${-h * 0.25} ${side * 8} ${-h * 0.45} ${side * 13} ${-h * 0.58}C${side * 7} ${-h * 0.42} ${side * 3} ${-h * 0.2} 0 0Z`} fill={STEM} />
          <g transform={`translate(0 ${-h})`}>{HEADS[reed.head]}</g>
        </g>
      </g>
    </g>
  );
}

const TUFTS = [22, 61, 98, 142, 187, 229, 268, 309, 341];
export function ReedBed({ pages, fresh, height = 104, label, still, bank = true }: {
  pages: readonly { id: string; kind: PageKind }[];
  /** the reed that grows now */
  fresh?: string;
  height?: number;
  /** Leave out where the text beside it already says everything. */
  label?: string;
  still?: boolean;
  bank?: boolean;
}): ReactNode {
  const reduced = useReducedMotion();
  const reeds = useMemo(() => reedsFor(pages), [pages]);
  const base = height - 12;
  return (
    <svg viewBox={`0 0 ${W} ${height}`} className="block w-full" strokeLinecap="round" focusable="false" {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })}>
      {TUFTS.map((x, i) => (
        <path key={x} d={`M${x - 5} ${base + 3}q1-9-3-13M${x} ${base + 3}q0-12 ${i % 2 ? 2 : -2}-${16 + (i % 3) * 3}M${x + 5} ${base + 3}q0-8 5-12`} fill="none" stroke={STEM} strokeWidth={2} opacity={0.5} />
      ))}
      {reeds.map((r, i) => <Stalk key={r.id} reed={r} x={reedX(i, reeds.length, r.jitter, W)} base={base + (i % 3) * 2} still={still || reduced} fresh={r.id === fresh} depth={(i % 3) / 2} />)}
      {bank && <path d={`M0 ${base + 4}Q60 ${base - 3} 130 ${base + 3}T270 ${base + 2}T360 ${base + 3}V${height}H0Z`} fill="color-mix(in oklab, var(--oh-good-soft) 75%, var(--oh-warn-soft))" />}
    </svg>
  );
}
