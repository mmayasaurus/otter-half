// One stalk: rock, stipe, blades, bulb lanterns, and fronds once it lies in the light. Drawn from theme tokens.
import { useEffect, useMemo, useRef, useState } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { animate } from 'motion/react';
import { seeded } from '../logic/text';
import type { StalkView } from '../logic/types';
import { FRONDS_DRAWN, blades, bulbs, stipe } from './geometry';
import type { Sprig } from './geometry';

/** Follows `target` with a small overshoot. Jumps on first paint, and whenever motion is reduced. */
export function useSpringTo(target: number, still: boolean): number {
  const [value, setValue] = useState(target);
  const at = useRef(target);
  useEffect(() => {
    if (at.current === target) return;
    if (still) {
      at.current = target;
      setValue(target);
      return;
    }
    const run = animate(at.current, target, {
      type: 'spring', duration: 0.42, bounce: 0.45,
      onUpdate: (v) => { at.current = v; setValue(v); },
      onComplete: () => { at.current = target; setValue(target); },
    });
    return () => run.stop();
  }, [target, still]);
  return value;
}

const BLADE = 'M0 0C6-9 16-13 27-9C20-2 10 3 0 0Z';
const VEIN = 'M2-1C10-7 17-9 23-8.4';
const BULB = 'M0 0C3.4 1.2 6.4 4.4 6.4 8.4A6.4 6.4 0 0 1-6.4 8.4C-6.4 4.4-3.4 1.2 0 0Z';

function Blade({ b, lit }: { b: Sprig; lit: boolean }): ReactNode {
  return (
    <g transform={`translate(${b.x.toFixed(1)} ${b.y.toFixed(1)}) scale(${(b.side * b.size).toFixed(2)} ${b.size.toFixed(2)})`}>
      <ellipse cx={2.4} cy={-1.6} rx={2.8} ry={2.2} fill="var(--hg-blade-lit)" />
      <path d={BLADE} fill={lit ? 'var(--hg-blade-lit)' : 'var(--hg-blade)'} stroke="var(--hg-stem)" strokeWidth={0.9} strokeLinejoin="round" />
      <path d={VEIN} fill="none" stroke="var(--hg-stem)" strokeWidth={0.8} strokeLinecap="round" opacity={0.7} />
    </g>
  );
}

/** A teardrop outline with its own inner light: "lit" is a shape and a brightness, not a colour. */
export function Bulb({ x, y, side, half = false, fresh = false, pearl = false }: { x: number; y: number; side: 1 | -1; half?: boolean; fresh?: boolean; pearl?: boolean }): ReactNode {
  const clip = `inset(${half ? '52%' : '0'} -20% -20% -20%)`;
  return (
    <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${side * -24})`} data-bulb={half ? 'half' : 'lit'}>
      <path d={BULB} transform="translate(0 1)" fill="var(--oh-surface)" fillOpacity={0.55} />
      <g className={fresh ? 'hg-fresh' : undefined}>
        {!half && <circle className="hg-glow" cy={8.6} r={15} fill="var(--oh-shell)" fillOpacity={0.2} />}
        <g style={{ clipPath: clip }}>
          <path d={BULB} transform="translate(0 1.6) scale(.86)" fill="var(--oh-select)" opacity={half ? 0.75 : 1} />
        </g>
        {!half && <ellipse cx={-1.8} cy={6.6} rx={1.5} ry={2.4} fill="var(--oh-surface)" opacity={0.9} />}
      </g>
      {pearl && <circle cy={8.8} r={3.6} fill="var(--oh-pearl-soft)" stroke="var(--oh-pearl)" strokeWidth={1} />}
      <path d={BULB} transform="translate(0 1)" fill="none" stroke="var(--oh-shell)" strokeWidth={1.5} strokeLinejoin="round" strokeDasharray={half ? '2.4 2' : undefined} />
    </g>
  );
}

export function Rock({ id, nub = false }: { id: string; nub?: boolean }): ReactNode {
  const flip = seeded(id, 'rock') < 0.5 ? -1 : 1;
  return (
    <g transform={`scale(${flip} 1)`}>
      <ellipse cy={5} rx={21} ry={4} fill="var(--hg-night)" opacity={0.16} />
      <path d="M-18 5C-19-3-11-8-3-8C6-9 17-5 18 5C12 8-12 8-18 5Z" fill="var(--hg-rock)" />
      <path d="M-13-1C-10-5-4-6 1-6" fill="none" stroke="var(--hg-rock-lit)" strokeWidth={2.2} strokeLinecap="round" />
      {/* the holdfast itself: the little hands that keep hold of the rock */}
      <g className={nub ? 'hg-nub' : undefined} fill="none" stroke="var(--hg-stem)" strokeWidth={2.4} strokeLinecap="round">
        <path d="M0-9C-3-6-8-6-10-1M0-9C-1-5-3-3-3 2M0-9C2-6 3-3 4 1M0-9C4-7 9-6 11-1" />
        <circle cy={-10} r={3.4} fill="var(--hg-blade-lit)" strokeWidth={1.4} />
      </g>
    </g>
  );
}

export interface StalkProps {
  id: string;
  view: Pick<StalkView, 'heightPct' | 'lanterns' | 'fronds' | 'stage' | 'openByMe' | 'openByPartner' | 'pearlWaiting'>;
  /** px from the seabed to the surface */
  depth: number;
  still: boolean;
  /** the way the top lies on the water */
  lean?: 1 | -1;
  /** index of the first bulb that lit while we were watching */
  freshFrom?: number;
  nub?: boolean;
}

/** Drawn with the rock at 0,0. Up is negative. */
export function Stalk({ id, view, depth, still, lean, freshFrom, nub }: StalkProps): ReactNode {
  const canopy = view.stage === 'canopy';
  const height = useSpringTo(depth * view.heightPct, still);
  const { shape, leaves, lamps } = useMemo(() => {
    const s = stipe(id, height, canopy, lean);
    return { shape: s, leaves: blades(id, s, height), lamps: bulbs(s, view.lanterns) };
  }, [id, height, canopy, lean, view.lanterns]);
  const session = view.openByMe || view.openByPartner;
  const sway = { '--hg-t': `${(6 + 3 * seeded(id, 'beat')).toFixed(1)}s`, animationDelay: `-${(6 * seeded(id, 'start')).toFixed(1)}s` } as CSSProperties;
  const crowns = canopy ? 1 + Math.min(FRONDS_DRAWN, view.fronds) : 0;
  return (
    <g>
      <g className={canopy ? undefined : 'hg-sway'} style={sway}>
        {view.stage !== 'holdfast' && (
          <>
            <path d={shape.path} transform="translate(0 -6)" fill="none" stroke="var(--hg-stem)" strokeWidth={3.6} strokeLinecap="round" />
            <g transform="translate(0 -6)">
              {leaves.map((b, i) => <Blade key={i} b={b} lit={i % 3 === 1} />)}
              {!canopy && <Blade b={{ ...shape.tip, side: shape.lean, size: 0.72 }} lit />}
              {!canopy && <Blade b={{ ...shape.tip, side: shape.lean === 1 ? -1 : 1, size: 0.6 }} lit={false} />}
              {Array.from({ length: crowns }, (_, i) => {
                const t = 1 - (0.3 * i) / 5;
                const p = shape.at(t);
                return <g key={i} transform={`translate(${p.x.toFixed(1)} ${p.y.toFixed(1)}) rotate(${shape.lean * (i % 2 ? 16 : -4)})`}><Blade b={{ x: 0, y: 0, side: i % 2 && i > 1 ? (shape.lean === 1 ? -1 : 1) : shape.lean, size: 1.15 }} lit={i % 2 === 0} /></g>;
              })}
              {lamps.map((b, i) => <Bulb key={i} x={b.x} y={b.y} side={b.side} fresh={freshFrom !== undefined && i >= Math.min(freshFrom, lamps.length - 1)} />)}
              {session && <Bulb x={shape.tip.x} y={shape.tip.y} side={shape.lean} half />}
              {view.pearlWaiting && <Bulb x={shape.at(0.84).x} y={shape.at(0.84).y} side={shape.lean} half pearl />}
            </g>
          </>
        )}
      </g>
      <Rock id={id} nub={nub} />
    </g>
  );
}
