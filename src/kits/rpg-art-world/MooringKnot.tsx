import type { JSX } from 'react';
import { useId } from 'react';
import { describeMooring } from './describe';
import { clamp, lerpPath, r1 } from './geom';
import { resolveRegion, warnUnknown } from './ids';
import { AMBER, INK, PAPER, ROPE, ROPE_SHADE, regionPalette } from './palette';
import { Art, safeSize, useAwake, useBeats, useLive, vars } from './rig';
import type { MooringKnotProps } from './types';

const LIT_MS = 700;
/** Two loops hooked through each other. This is the left rope from where it meets the knot; the right one is its mirror image. */
const LOOSE = 'M56 55C90 51 102 27 140 28C180 30 180 90 140 92C102 93 92 75 62 79';
const TIGHT = 'M72 56C98 52 110 42 134 43C158 44 158 78 134 79C110 80 98 69 78 70';
const mirror = (d: string): string => {
  let n = 0;
  return d.replace(/-?\d*\.?\d+/g, (v) => (n++ % 2 === 0 ? String(r1(240 - Number(v))) : v));
};
const pct = (v: number): number => (Number.isNaN(v) ? 0 : clamp(v, 0, 100));
export const sagOf = (pull: number): number => 22 - (20 * pct(pull)) / 100;

/** One half, from the knot out to the frame's edge: two loops that hang `sagOf(pull)` deep, with a soft crest between. */
export function halfPath(pull: number, x: number, y: number): string {
  const low = r1(56 + sagOf(pull));
  const stops = [[0.74, low], [0.48, 56], [0.2, low], [-0.14, 56]] as const;
  let from = [x, y] as const;
  return `M${x} ${y}${stops.map(([k, ty]) => {
    const tx = r1(x * k);
    const mid = r1((from[0] + tx) / 2);
    const d = `C${mid} ${from[1]} ${mid} ${ty} ${tx} ${ty}`;
    from = [tx, ty];
    return d;
  }).join('')}`;
}

function Rope({ d, color }: { d: string; color: string }): JSX.Element {
  return (
    <g fill="none" strokeLinecap="round" strokeLinejoin="round">
      <path d={d} stroke={INK} strokeWidth="14" />
      <path d={d} stroke={color} strokeWidth="11" />
      <path d={d} stroke={ROPE_SHADE} strokeWidth="11" strokeDasharray="1.600 7" strokeLinecap="butt" opacity={color === AMBER ? 0.55 : undefined} />
    </g>
  );
}

export function MooringKnot(p: MooringKnotProps): JSX.Element {
  const live = useLive(p.still);
  const clip = useId();
  const width = safeSize(p.size, 240);
  if (!resolveRegion(p.regionId)) warnUnknown('region', p.regionId);
  const { c } = regionPalette(p.regionId);
  const a = pct(p.ends.a);
  const b = pct(p.ends.b);
  const tight = Math.floor((a + b) / 2) / 100;
  const lit = p.lit === true;
  const awake = useAwake();
  const { beat } = useBeats(lit, [live ? LIT_MS : 250], p.onLit);
  const running = live && beat === 0;

  const bightA = lerpPath(LOOSE, TIGHT, tight).replace(/\s*([A-Z])\s*/g, '$1');
  const bightB = mirror(bightA);
  const [x = 56, y = 55] = bightA.slice(1).split(/[C ]/).map(Number);
  const halfA = halfPath(a, x, y);
  const halfB = mirror(halfPath(b, x, y));
  const whole = halfA + halfB + bightA + bightB;
  return (
    <Art p={p} label={describeMooring({ regionId: p.regionId, ends: { a, b }, lit })} box={[240, 120]} size={[width, width / 2]} live={live} clip
      style={vars({ '--rw-draw': `${LIT_MS}ms` })}>
      <clipPath id={clip}><path d="M0 0H138V60H104V120H0Z" /></clipPath>
      <g data-sag={`${r1(sagOf(a))} ${r1(sagOf(b))}`}>
        <path d={whole} fill="none" stroke={PAPER} strokeWidth="19" strokeLinecap="round" strokeLinejoin="round" />
        <Rope d={halfA + bightA} color={ROPE} />
        <Rope d={halfB + bightB} color={ROPE} />
        <g clipPath={`url(#${clip})`}><Rope d={halfA + bightA} color={ROPE} /></g>
        <path d={halfA + halfB} fill="none" stroke={c} strokeWidth="2.400" strokeLinecap="round" />
      </g>
      {/* The light waits for somebody to see it. */}
      {lit && (awake || beat > 0) && (
        <g className={live ? undefined : 'rw-fade'} data-lit="">
          {/* The light starts in the knot and runs out along both halves. */}
          <g className="rw-fade">
            <Rope d={bightA} color={AMBER} />
            <Rope d={bightB} color={AMBER} />
            <g clipPath={`url(#${clip})`}><Rope d={bightA} color={AMBER} /></g>
          </g>
          {[halfA, halfB].map((d, i) => (
            <path key={i} className={running ? 'rw-lit-line' : undefined} d={d} pathLength="1" strokeDasharray={running ? '1 2' : undefined} fill="none" stroke={AMBER} strokeWidth="11.500" />
          ))}
          <path className="rw-glow" d={whole} fill="none" stroke={AMBER} strokeWidth="24" strokeLinejoin="round" opacity="0.22" />
        </g>
      )}
    </Art>
  );
}
