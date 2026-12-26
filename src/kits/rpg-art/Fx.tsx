import { useEffect, useLayoutEffect, useRef } from 'react';
import type { CSSProperties, JSX, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { px, useUid } from './render';
import { KNOT, SCALLOP_LEFT, SCALLOP_RIGHT, SPARKLE } from './shapes/shared';
import type { FxKind } from './types';
import './rpg-art.css';

/** Milliseconds each effect plays; `onDone` follows 30 ms later. */
export const FX_MS: Record<FxKind, number> = {
  'splash': 420, 'glow': 600, 'spark': 360, 'knot-undo': 520, 'line-light': 900, 'shell-crack': 480, 'confetti': 1100,
};
/** With reduced motion: one still picture that fades. */
export const FX_STILL_MS = 240;
export const FX_STILL_DONE_MS = 260;
const TONE: Record<Exclude<FxKind, 'confetti'>, string> = {
  'splash': '#2F8FB0', 'glow': '#F2B84B', 'spark': '#E2B13C', 'knot-undo': '#C8A46A', 'line-light': '#F2B84B', 'shell-crack': '#F3EBDD',
};
const PARTY = ['#2F7F86', '#D8674F', '#E2B13C', '#9B78C8', '#58B8A0', '#DB7A8E'];
const EDGE = '#3A2E2A';

/** One flying piece: where it starts, where it ends, how far it turns. Still pieces are set down two thirds of the way. */
function Fly({ still, from, to, turn = 0, cls = 'fly', children }: {
  still: boolean; from: [number, number]; to: [number, number]; turn?: number; cls?: 'fly' | 'fall'; children: ReactNode;
}): JSX.Element {
  const [x, y] = [to[0] * 0.66, to[1] * 0.66];
  return (
    <g transform={`translate(${from[0]} ${from[1]})`}>
      {still
        ? <g transform={`translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${turn * 0.66})`}>{children}</g>
        : <g className={`rpga-anim-fx-${cls}`} style={{ '--dx': `${to[0]}px`, '--dy': `${to[1]}px`, '--turn': `${turn}deg` } as CSSProperties}>{children}</g>}
    </g>
  );
}
const polar = (deg: number, r: number): [number, number] => {
  const a = (deg * Math.PI) / 180;
  return [Math.round(Math.cos(a) * r * 10) / 10, Math.round(Math.sin(a) * r * 10) / 10];
};

const DROP = 'M0-3.4C1.6-1.2 2.4 0 2.4 1.2A2.4 2.4 0 0 1-2.4 1.2C-2.4 0-1.6-1.2 0-3.4Z';
/** Pennant, loop and knot: the raft's own confetti. */
const BITS: { d: string; line?: boolean }[] = [
  { d: 'M-2.6-2.2 3.2 0-2.6 2.2Z' },
  { d: 'M-2.4 1.8C-3.4-2.4 3.4-2.4 2.4 1.8M-2.4 1.8-3.4 3M2.4 1.8 3.4 3', line: true },
  { d: KNOT, line: true },
];

function picture(kind: FxKind, tone: string, still: boolean, uid: string): ReactNode {
  const anim = (name: string) => (still ? undefined : `rpga-anim-fx-${name}`);
  switch (kind) {
    case 'splash':
      return (
        <>
          <ellipse className={anim('ring')} cx={32} cy={36} rx={18} ry={7} fill="none" stroke={tone} strokeWidth={2} />
          {[-160, -130, -100, -72, -44, -16].map((deg, i) => (
            <Fly key={deg} still={still} from={[32, 34]} to={[polar(deg, 24)[0], polar(deg, 24)[1] + (i % 2 ? 1 : 5)]} turn={(i - 2.5) * 26}>
              <path d={DROP} fill={tone} stroke={EDGE} strokeWidth={0.8} />
            </Fly>
          ))}
        </>
      );
    case 'glow':
      return (
        <>
          <defs><radialGradient id={`rpga-${uid}-fx`}><stop offset={0} stopColor={tone} stopOpacity={0.9} /><stop offset={0.5} stopColor={tone} stopOpacity={0.45} /><stop offset={1} stopColor={tone} stopOpacity={0} /></radialGradient></defs>
          <circle className={anim('swell')} cx={32} cy={32} r={26} fill={`url(#rpga-${uid}-fx)`} />
        </>
      );
    case 'spark':
      return [-90, -18, 54, 126, 198].map((deg, i) => (
        <Fly key={deg} still={still} from={[32, 32]} to={polar(deg, i % 2 ? 19 : 23)} turn={90}>
          <path d={SPARKLE} transform={`scale(${i % 2 ? 0.9 : 1.3})`} fill={tone} stroke={EDGE} strokeWidth={0.7} />
        </Fly>
      ));
    case 'knot-undo':
      return (
        <g fill="none" transform="translate(32 32)">
          {[[EDGE, 5.4], [tone, 3.4]].map(([c, w]) => (
            <g key={c} stroke={c as string} strokeWidth={w as number}>
              <g className={anim('loosen')}><path d={KNOT} transform="scale(3.4)" vectorEffect="non-scaling-stroke" strokeWidth={w as number} /></g>
              {!still && <path className="rpga-anim-fx-draw" d="M-28 0H28" />}
            </g>
          ))}
        </g>
      );
    case 'line-light':
      return (
        <g fill="none" transform="translate(32 32)">
          <path d="M-30 0H30" stroke={EDGE} strokeWidth={3.6} opacity={0.55} />
          <path d="M-30 0H30" stroke="#C8A46A" strokeWidth={2.2} opacity={0.8} />
          <path className={anim('light')} d="M-30 0H30" pathLength={100} strokeDasharray="100 100" stroke={tone} strokeWidth={3} />
          <g className={anim('travel')} transform={still ? 'translate(30 0)' : undefined}>
            <circle r={4.6} fill={tone} opacity={0.35} /><circle r={2.6} fill={tone} stroke={EDGE} strokeWidth={0.8} />
          </g>
        </g>
      );
    case 'shell-crack':
      return (
        <g transform="translate(32 44)">
          {([[SCALLOP_LEFT, -1], [SCALLOP_RIGHT, 1]] as const).map(([d, side]) => (
            <g key={side} className={anim('tip')} style={{ '--turn': `${side * 18}deg`, '--dx': `${side * 4}px` } as CSSProperties} transform={still ? `translate(${side * 3} 1) rotate(${side * 12})` : undefined}>
              <path d={d} fill={tone} stroke={EDGE} strokeWidth={1.6} />
              <path d={side < 0 ? 'M-2.4-4-12-20M-1.4-5-5.6-24' : 'M2.4-4 12-20M1.4-5 6.4-24'} fill="none" stroke="#C99A8A" strokeWidth={1.5} />
            </g>
          ))}
          {[-125, -90, -55].map((deg, i) => (
            <Fly key={deg} still={still} from={[0, -16]} to={polar(deg, 22)} turn={(i - 1) * 120}>
              <path d="M-1.8-1.4 1.6-2 1 1.8Z" fill={tone} stroke={EDGE} strokeWidth={0.8} />
            </Fly>
          ))}
        </g>
      );
    case 'confetti':
      return Array.from({ length: 14 }, (_, i) => {
        const bit = BITS[i % 3]!;
        const color = i % 4 === 0 && tone ? tone : PARTY[i % PARTY.length]!;
        const x = 5 + ((i * 23) % 55);
        return (
          <Fly key={i} cls="fall" still={still} from={[x, 2 + (i * 7) % 11]} to={[((i * 5) % 9) - 4, 38 + (i * 11) % 14]} turn={(i % 2 ? 1 : -1) * (140 + i * 12)}>
            {bit.line
              ? <><path d={bit.d} fill="none" stroke={EDGE} strokeWidth={2.6} opacity={0.55} /><path d={bit.d} fill="none" stroke={color} strokeWidth={1.6} /></>
              : <path d={bit.d} fill={color} stroke={EDGE} strokeWidth={0.7} />}
          </Fly>
        );
      });
  }
}

export interface FxProps {
  kind: FxKind;
  /** Percent of the positioned parent, default [50, 50]. */
  at?: [number, number];
  /** Default 96. */
  size?: number;
  /** CSS colour; each kind has its own default. */
  tone?: string;
  /** Called once when the effect is over, never after unmount. */
  onDone?(): void;
}

/**
 * One short effect over its nearest positioned ancestor. It plays once when it mounts: to play it again, mount a new one
 * (change its `key`). Decorative and click-through; sound and haptics are the caller's.
 */
export function Fx(p: FxProps): JSX.Element {
  const kind: FxKind = Object.hasOwn(FX_MS, p.kind) ? p.kind : 'glow';
  return <FxRun key={kind} {...p} kind={kind} />;
}

function FxRun({ kind, at = [50, 50], size, tone, onDone }: FxProps): JSX.Element {
  const uid = useUid();
  const still = useReducedMotion();
  const done = useRef(onDone);
  const fired = useRef(false);
  const svg = useRef<SVGSVGElement>(null);
  useEffect(() => { done.current = onDone; }, [onDone]);
  // The still frame fades here and not in the stylesheet: under reduced motion the platform cuts every CSS animation to
  // nothing, and the picture would be gone before anyone saw it. A fade is not motion. Without it the frame just stays.
  useLayoutEffect(() => {
    if (still) svg.current?.animate?.([{ opacity: 1 }, { opacity: 1, offset: 0.4 }, { opacity: 0 }], { duration: FX_STILL_MS, fill: 'forwards' });
  }, [still]);
  useEffect(() => {
    if (fired.current) return undefined;
    const timer = setTimeout(() => {
      fired.current = true;
      done.current?.();
    }, still ? FX_STILL_DONE_MS : FX_MS[kind] + 30);
    return () => clearTimeout(timer);
  }, [kind, still]);
  const side = px(size, 96);
  return (
    <svg key={still ? 'still' : 'moving'} ref={svg} aria-hidden focusable="false" data-fx={kind} width={side} height={side} viewBox="0 0 64 64" overflow="visible"
      strokeLinecap="round" strokeLinejoin="round" className="rpga-fx" data-still={still || undefined}
      style={{ 'left': `${at[0]}%`, 'top': `${at[1]}%`, '--fx-ms': `${FX_MS[kind]}ms` } as CSSProperties}>
      {picture(kind, tone ?? (kind === 'confetti' ? '' : TONE[kind]), still, uid)}
    </svg>
  );
}
