// The Cove's sky and water. Everything is seeded, so both phones see the same kelp and the same rain.
import { memo, useId, useMemo } from 'react';
import type { CSSProperties, ReactNode } from 'react';
import { useReducedMotion } from '@/core/fx';
import { seeded } from './bib';
import { ART, BACKDROP, darken, mix } from './palette';
import './rig/otter.css';
import { timing, usePauseOffscreen } from './rig/life';
import type { FloatBackdropProps } from './types';

const H = 300;
const r1 = (v: number): number => Math.round(v * 10) / 10;

/** Waterline as a fraction of the height: 46%, 4% lower at low tide and 4% higher at high tide. */
export const waterlineAt = (tide: FloatBackdropProps['tide'] = 'mid'): number => (tide === 'low' ? 0.5 : tide === 'high' ? 0.42 : 0.46);
export const kelpCount = (kelp: number): number => 3 + Math.round(Math.min(1, Math.max(0, kelp)) * 6);

export interface Stalk { x: number; height: number; lean: number; phase: number; sec: number; canopy: number }
/** Kelp layout for a scene `w` wide with `depth` units of water. Pure. */
export function kelpStalks(kelp: number, w: number, depth: number): Stalk[] {
  const k = Number.isFinite(kelp) ? Math.min(1, Math.max(0, kelp)) : 0;
  const n = kelpCount(k);
  const rand = seeded('cove-kelp');
  return Array.from({ length: n }, (_, i) => {
    // Alternate from the two sides inward, so the middle stays clear for the otters.
    const side = i % 2 === 0 ? 0 : 1;
    const inward = (Math.floor(i / 2) + 0.35 + rand() * 0.4) / Math.ceil(n / 2);
    const x = side === 0 ? inward * w * 0.36 : w - inward * w * 0.36;
    const height = (0.25 + 0.75 * k) * depth * (0.85 + rand() * 0.15);
    return { x: r1(x), height: r1(height), lean: r1((rand() - 0.5) * 16), phase: rand(), sec: r1(4.5 + rand() * 3), canopy: k >= 0.9 ? (side === 0 ? 1 : -1) * r1(26 + rand() * 26) : 0 };
  });
}

function Kelp({ s, night, motion }: { s: Stalk; night: boolean; motion: boolean }): ReactNode {
  const dim = (c: string): string => (night ? darken(c, 0.4) : c);
  const [stalk, blade, bulb] = [dim(ART.kelpStalk), dim(ART.kelpBlade), dim(ART.kelpBulb)];
  const h = s.height;
  const at = (t: number): [number, number] => [r1(s.lean * Math.sin(t * Math.PI * 1.3)), r1(-h * t)];
  const n = Math.max(3, Math.round(h / 17));
  const [tx, ty] = at(1);
  const [mx, my] = at(0.5);
  return (
    <g transform={`translate(${s.x} 0)`}>
      <g className={motion ? 'ok-a ok-a-kelp' : undefined} style={motion ? timing(s.sec, s.phase) : undefined} strokeLinecap="round">
        <path d={`M0 12 Q${r1(mx * 1.6)} ${r1(my)} ${tx} ${ty}${s.canopy ? ` q${r1(s.canopy * 0.1)} -5 ${s.canopy} -3` : ''}`} fill="none" stroke={stalk} strokeWidth={3.4} />
        {Array.from({ length: n }, (_, i) => {
          const t = (i + 0.7) / n;
          const [x, y] = at(t);
          const flip = i % 2 === 0 ? 1 : -1;
          const len = 21 - t * 7;
          return (
            <g key={i} transform={`translate(${x} ${y}) scale(${flip} 1) rotate(-34)`}>
              <path d={`M0 0 Q${r1(len * 0.45)} -6.4 ${r1(len)} 1 Q${r1(len * 0.42)} 4.4 0 0Z`} fill={blade} />
              <circle cx={1.6} cy={-0.4} r={2.3} fill={bulb} />
            </g>
          );
        })}
        {s.canopy !== 0 && [0.35, 0.65, 0.95].map((t) => (
          <g key={t} transform={`translate(${r1(tx + s.canopy * t)} ${r1(ty - 4)}) scale(${Math.sign(s.canopy)} 1)`}>
            <path d="M0 0 Q8 6 17 3 Q9 -2.6 0 0Z" fill={blade} />
            <circle r={3} fill={bulb} />
          </g>
        ))}
      </g>
    </g>
  );
}

function Weather({ kind, w, line, motion }: { kind: NonNullable<FloatBackdropProps['weather']>; w: number; line: number; motion: boolean }): ReactNode {
  if (kind === 'clear') return null;
  const rand = seeded(`cove-${kind}`);
  if (kind === 'mist') {
    return (
      <g fill={ART.waterLine}>
        {[-34, -4, 34].map((dy, i) => (
          <g key={dy} className={motion ? 'ok-a ok-a-mist' : undefined} style={motion ? timing(9 + i * 3, i * 0.37) : undefined} opacity={0.34 - i * 0.05}>
            <path d={`M-30 ${line + dy} Q${w * 0.2} ${line + dy - 13} ${w * 0.48} ${line + dy - 3} T${w + 30} ${line + dy - 5} L${w + 30} ${line + dy + 13} Q${w * 0.7} ${line + dy + 24} ${w * 0.4} ${line + dy + 14} T-30 ${line + dy + 15}Z`} />
          </g>
        ))}
      </g>
    );
  }
  if (kind === 'glimmer') {
    return (
      <g fill="#E9FFF2">
        {Array.from({ length: 16 }, (_, i) => {
          const x = r1(14 + rand() * (w - 28));
          const y = r1(line + 16 + rand() * (H - line - 50));
          const size = 1.4 + rand() * 1.5;
          const phase = rand();
          return (
            <g key={i} transform={`translate(${x} ${y})`}>
              <g className={motion ? 'ok-a ok-a-glimmer' : undefined} style={motion ? timing(1.4 + phase * 1.8, phase) : undefined}>
                <circle r={size * 2.6} opacity={0.22} /><circle r={size} />
              </g>
            </g>
          );
        })}
      </g>
    );
  }
  // Drizzle and snow fall in small groups, so 24 drops cost eight moving layers.
  const snow = kind === 'snow';
  const groups = snow ? 5 : 8;
  const each = snow ? 4 : 3;
  const vars = (g: number): CSSProperties => ({ ...timing(snow ? 7 + g : 1.1 + (g % 4) * 0.14, g / groups), ['--ok-fall' as string]: `${line + (snow ? 30 : 60)}px` });
  return (
    <g>
      {Array.from({ length: groups }, (_, g) => (
        <g key={g} className={motion ? `ok-a ${snow ? 'ok-a-snow' : 'ok-a-rain'}` : undefined} style={motion ? vars(g) : undefined}>
          {Array.from({ length: each }, (_, i) => {
            const x = r1((g + i * groups + rand()) * (w / (groups * each)));
            const y = r1(motion ? rand() * 56 - 40 : rand() * (line + 30));
            return snow
              ? <circle key={i} cx={x} cy={y} r={r1(1.8 + rand() * 1.4)} fill="#FFFFFF" opacity={0.95} />
              : <path key={i} d={`M${x} ${y} l-2.6 11`} stroke="#F4FBFF" strokeWidth={1.7} strokeLinecap="round" opacity={0.75} />;
          })}
        </g>
      ))}
    </g>
  );
}

interface ArtProps { time: FloatBackdropProps['timeOfDay']; weather: NonNullable<FloatBackdropProps['weather']>; kelp: number; tide: NonNullable<FloatBackdropProps['tide']>; w: number; motion: boolean }

/** The picture behind the children. Memoised: a pacer re-renders the scene every frame and none of this changes. */
const BackdropArt = memo(function BackdropArt({ time, weather, kelp, tide, w, motion }: ArtProps): ReactNode {
  const id = `ok${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const { sky, water } = BACKDROP[time];
  const night = time === 'night';
  const line = H * waterlineAt(tide);
  const stalks = useMemo(() => kelpStalks(kelp, w, H - line), [kelp, w, line]);
  const stars = useMemo(() => {
    const rand = seeded('cove-stars');
    return Array.from({ length: 12 }, (_, i) => [r1((i + 0.2 + rand() * 0.6) * (w / 12)), r1(12 + rand() * 88), r1(0.9 + rand() * 0.9)] as const);
  }, [w]);
  const rock = night ? '#3B4957' : mix(ART.stoneShade, water[1], 0.15);
  return (
    <svg className="ok-backdrop__art" viewBox={`0 0 ${w} ${H}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true" focusable="false">
      <defs>
        <linearGradient id={`${id}s`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={sky[0]} /><stop offset="1" stopColor={sky[1]} /></linearGradient>
        <linearGradient id={`${id}w`} x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor={water[0]} /><stop offset="1" stopColor={water[1]} /></linearGradient>
      </defs>
      <rect width={w} height={line + 4} fill={`url(#${id}s)`} />
      {night && stars.map(([x, y, r]) => <circle key={x} cx={x} cy={y} r={r} fill="#FFF6DA" opacity={0.85} />)}
      <path d={`M0 ${line} V${line - 9} Q${w * 0.16} ${line - 21} ${w * 0.33} ${line - 8} T${w * 0.62} ${line - 6} Q${w * 0.84} ${line - 24} ${w} ${line - 10} V${line}Z`} fill={mix(sky[1], water[0], 0.45)} />
      <rect y={line - 1} width={w} height={H - line + 1} fill={`url(#${id}w)`} />
      <rect y={line - 1} width={w} height={11} fill={mix(water[0], sky[1], 0.35)} opacity={0.6} />
      <g fill="none" stroke={night ? mix(water[0], ART.waterLine, 0.3) : ART.waterLine} strokeLinecap="round" strokeWidth={2} opacity={night ? 0.6 : 0.7}>
        <path d={`M${w * 0.08} ${line + 22} q14 5 30 0 M${w * 0.7} ${line + 17} q16 5 34 0 M${w * 0.42} ${line + 13} q10 3 22 0 M${w * 0.84} ${line + 52} q12 4 26 0 M${w * 0.16} ${line + 74} q14 5 30 0`} />
      </g>
      <g transform={`translate(0 ${H})`}>{stalks.map((s) => <Kelp key={s.x} s={s} night={night} motion={motion} />)}</g>
      {tide === 'low' && (
        <g>
          <path d={`M-6 ${line + 34} Q-2 ${line - 14} 24 ${line - 19} Q46 ${line - 22} 57 ${line - 2} Q66 ${line + 14} 78 ${line + 24} Q36 ${line + 42} -6 ${line + 34}Z`} fill={rock} stroke={darken(rock, 0.3)} strokeWidth={2} />
          <path d={`M14 ${line - 8} q10 -6 20 -3 M36 ${line + 10} q8 -4 16 1`} stroke={mix(rock, '#FFFFFF', 0.35)} strokeWidth={2.4} strokeLinecap="round" fill="none" />
          <path d={`M-6 ${line + 30} Q30 ${line + 43} 82 ${line + 24}`} stroke={ART.waterLine} strokeWidth={2.4} strokeLinecap="round" fill="none" opacity={0.75} />
          <g fill={ART.cream} stroke={darken(rock, 0.3)} strokeWidth={1}><path d={`M20 ${line + 8} l4 -7 l4 7Z M29 ${line + 13} l3.4 -6 l3.4 6Z`} /></g>
        </g>
      )}
      <Weather kind={weather} w={w} line={line} motion={motion} />
    </svg>
  );
});

/** Sky, water, kelp and weather, with its children floating on the waterline. */
export function FloatBackdrop({ timeOfDay, weather = 'clear', kelp, tide = 'mid', aspect = 4 / 3, animate = true, children }: FloatBackdropProps): ReactNode {
  const reduced = useReducedMotion();
  const ref = usePauseOffscreen<HTMLDivElement>(true);
  const time = BACKDROP[timeOfDay] ? timeOfDay : 'day';
  const dark = time === 'night' || time === 'dusk';
  const w = Math.round(H * (Number.isFinite(aspect) && aspect > 0 ? aspect : 4 / 3));
  return (
    <div ref={ref} className="ok-backdrop" style={{ aspectRatio: String(w / H) }} data-ok-dark={dark ? '' : undefined} data-ok-bright={dark ? undefined : ''}>
      <BackdropArt time={time} weather={weather} kelp={kelp} tide={tide} w={w} motion={animate && !reduced} />
      <div className="ok-backdrop__fade" />
      {children !== undefined && children !== null && <div className="ok-backdrop__float" style={{ top: `${waterlineAt(tide) * 100}%` }}>{children}</div>}
    </div>
  );
}
