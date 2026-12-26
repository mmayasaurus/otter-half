// Small drawings: the moon, a wrapped gift, the garland, and the shoreline scenes. All SVG, all from tokens.
import { useId, type ReactElement, type ReactNode } from 'react';
import { rng } from '@/core/gamekit';
import { t } from '../strings';
import type { SeasonId, YourDay } from '../types';
import { DAY_TONE } from './tones';
import './almanac.css';

const TAU = Math.PI * 2;
const v = (name: string) => `var(--oh-${name})`;
const mix = (a: string, b: string, pct: number) => `color-mix(in oklab, ${a} ${pct}%, ${b})`;

// ----- moon -------------------------------------------------------------------------------------------------

/** The lit part of the disc for an age of 0..1. Waxing light sits on the right, seen from the north. */
export function moonPath(age: number, r: number): string {
  const a = ((age % 1) + 1) % 1;
  const k = Math.cos(a * TAU); // 1 = new, -1 = full
  const waxing = a < 0.5;
  const rx = (Math.abs(k) * r).toFixed(2);
  const outer = `A ${r} ${r} 0 0 ${waxing ? 1 : 0} 0 ${r}`;
  const inner = `A ${rx} ${r} 0 0 ${k > 0 === waxing ? 0 : 1} 0 ${-r}`;
  return `M 0 ${-r} ${outer} ${inner} Z`;
}

export function moonName(age: number): string {
  const a = ((age % 1) + 1) % 1;
  if (a < 0.05 || a > 0.95) return t('art.moon.new');
  if (a > 0.45 && a < 0.55) return t('art.moon.full');
  return t(a < 0.5 ? 'art.moon.waxing' : 'art.moon.waning');
}

/** The real phase. `south` mirrors it, as the moon does on the other side of the world. */
export function MoonGlyph({ age, size = 24, south, decorative }: { age: number; size?: number; south?: boolean; decorative?: boolean }): ReactElement {
  return (
    <svg
      width={size} height={size} viewBox="-12 -12 24 24" style={{ flex: 'none' }}
      {...(decorative ? { 'aria-hidden': true } : { role: 'img', 'aria-label': moonName(age) })}
    >
      <circle r="10.4" fill={mix(v('pearl'), v('surface'), 38)} stroke={v('pearl')} strokeWidth="1.2" />
      <g transform={south ? 'scale(-1 1)' : undefined}>
        <path d={moonPath(age, 9.4)} fill="#fff3cf" />
        <g fill="#d9c48d" opacity={Math.abs(age - 0.5) < 0.3 ? 0.55 : 0}>
          <circle cx="-2.6" cy="-2.6" r="1.7" />
          <circle cx="2.4" cy="2.9" r="1.2" />
        </g>
      </g>
    </svg>
  );
}

// ----- gift -------------------------------------------------------------------------------------------------

/** A parcel tied with kelp. Drawn in currentColor on the node's own fill. */
export function GiftBox({ size = 28, className }: { size?: number; className?: string }): ReactElement {
  return (
    <svg width={size} height={size} viewBox="0 0 28 28" aria-hidden className={className}>
      <path d="M14 9.4C9.8 9.6 6.2 8 7 5.4c.8-2.5 5.4-1 7 4Zm0 0c4.2.2 7.8-1.4 7-4-.8-2.5-5.4-1-7 4Z" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinejoin="round" />
      <rect x="5" y="13" width="18" height="11.4" rx="2.6" fill="currentColor" opacity="0.9" />
      <rect x="3.4" y="9.2" width="21.2" height="5" rx="1.8" fill="currentColor" />
      <path d="M14 9.4v15" stroke="var(--oh-tone)" strokeWidth="2.6" />
    </svg>
  );
}

/** The same box a moment later: the lid is up and what was in it shines out. For gifts that are Shells or Pearls. */
export function OpenedBox({ size = 96, pearl = false }: { size?: number; pearl?: boolean }): ReactElement {
  const glow = pearl ? 'var(--oh-pearl)' : 'var(--oh-shell)';
  return (
    <svg width={size} height={size} viewBox="0 0 96 96" aria-hidden>
      {[-52, -26, 0, 26, 52].map((deg, i) => (
        <path key={deg} className="al-twinkle" style={{ animationDelay: `${-i * 0.7}s` }} d="M48 14v13" stroke={glow} strokeWidth="4" strokeLinecap="round" transform={`rotate(${deg} 48 58)`} />
      ))}
      <g className="al-lid">
        <path d="M48 41c-8.6.3-15.8-2.7-14.2-8 1.6-5 11-2.2 14.2 8Zm0 0c8.6.3 15.8-2.7 14.2-8-1.6-5-11-2.2-14.2 8Z" fill="none" stroke="var(--oh-tone)" strokeWidth="4" strokeLinejoin="round" />
        <rect x="19" y="41" width="58" height="11" rx="4" fill="var(--oh-tone)" />
      </g>
      <path d="M26 60h44l-5-7H31Z" fill={glow} opacity="0.55" />
      <rect x="23" y="59" width="50" height="27" rx="5" fill="var(--oh-tone)" />
      <path d="M48 59v27" stroke="var(--oh-tone-soft)" strokeWidth="6" />
    </svg>
  );
}

// ----- garland ----------------------------------------------------------------------------------------------

/** Seven paper flags on a string, with the first letter of the label on the middle one. */
export function DayGarland({ kind, label, width = 220 }: { kind: YourDay['kind']; label?: string; width?: number }): ReactElement {
  const tone = DAY_TONE[kind];
  const letter = [...(label?.trim() ?? '')][0]?.toUpperCase();
  const at = (i: number) => {
    const x = 14 + i * 32;
    return { x, y: 8 + 17 * (1 - ((x - 110) / 110) ** 2) };
  };
  return (
    <svg width={width} height={width * 0.3} viewBox="0 0 220 66" role="img" aria-label={t(`art.garland.${kind}`)} style={{ maxWidth: '100%' }}>
      <path d="M0 6 Q110 44 220 6" fill="none" stroke={v('ink-3')} strokeWidth="1.8" strokeLinecap="round" />
      {Array.from({ length: 7 }, (_, i) => {
        const { x, y } = at(i);
        const middle = i === 3;
        const h = middle ? 34 : 26;
        const half = middle ? 16 : 12;
        const fill = middle || i % 2 === 1 ? v(tone) : mix(v(tone), v('surface'), 34);
        return (
          <g key={i} transform={`translate(${x} ${y})`}>
            <g className="al-sway" style={{ animationDelay: `${-i * 0.7}s` }}>
              <path d={`M${-half} -1 Q0 2 ${half} -1 L0 ${h} Z`} fill={fill} stroke={v(tone)} strokeWidth="1.2" strokeLinejoin="round" />
              {middle && letter && (
                <text y="15.5" textAnchor="middle" fontSize="15" fontWeight="700" fill={v(`${tone}-ink`)}>{letter}</text>
              )}
            </g>
          </g>
        );
      })}
    </svg>
  );
}

// ----- scenes -----------------------------------------------------------------------------------------------

export type SceneId = SeasonId | `tide.${string}`;

type Motif = 'rain' | 'sparkle' | 'leaves' | 'snow' | 'petals' | 'treasure' | 'stars' | 'glow' | 'storm' | 'lanterns' | 'slides';
interface SceneDef { night: boolean; tone: string; hills: string; motif: Motif }

const SCENES: Readonly<Record<string, SceneDef>> = {
  spring: { night: false, tone: 'primary', hills: 'good', motif: 'rain' },
  summer: { night: false, tone: 'shell', hills: 'adventure', motif: 'sparkle' },
  autumn: { night: false, tone: 'play', hills: 'play', motif: 'leaves' },
  winter: { night: false, tone: 'cove', hills: 'cove', motif: 'snow' },
  'tide.first-slides': { night: false, tone: 'cove', hills: 'cove', motif: 'slides' },
  'tide.petal-drift': { night: false, tone: 'together', hills: 'good', motif: 'petals' },
  'tide.treasure-tide': { night: false, tone: 'shell', hills: 'shell', motif: 'treasure' },
  'tide.falling-stars': { night: true, tone: 'shell', hills: 'cove', motif: 'stars' },
  'tide.glimmer-nights': { night: true, tone: 'cove', hills: 'cove', motif: 'glow' },
  'tide.golden-kelp': { night: false, tone: 'shell', hills: 'play', motif: 'leaves' },
  'tide.storm-watch': { night: true, tone: 'pearl', hills: 'ink-3', motif: 'storm' },
  'tide.lantern-nights': { night: true, tone: 'play', hills: 'pearl', motif: 'lanterns' },
};

/** Repeatable scatter: the same scene looks the same on both phones. */
function scatter(seed: string, n: number, draw: (r: ReturnType<typeof rng>, i: number) => ReactNode): ReactNode[] {
  const r = rng(seed);
  return Array.from({ length: n }, (_, i) => draw(r, i));
}
const between = (r: ReturnType<typeof rng>, a: number, b: number) => a + r.next() * (b - a);

function MotifArt({ motif, seed }: { motif: Motif; seed: string }): ReactNode {
  switch (motif) {
    case 'rain':
      return scatter(seed, 12, (r, i) => (
        <g key={i} transform={`translate(${between(r, 10, 310)} ${between(r, 4, 40)})`}>
          <path className="al-drift" style={{ animationDuration: `${between(r, 5, 8)}s`, animationDelay: `${-between(r, 0, 8)}s` }}
            d="M0 0q3 5 0 7q-3-2 0-7Z" fill={mix(v('cove'), v('surface'), 55)} />
        </g>
      ));
    case 'sparkle':
      return scatter(seed, 9, (r, i) => (
        <path key={i} className="al-twinkle" style={{ animationDelay: `${-between(r, 0, 3)}s` }}
          transform={`translate(${between(r, 12, 308)} ${between(r, 84, 104)})`} d="M-9 0h18" stroke={v('surface')} strokeWidth="2" strokeLinecap="round" />
      ));
    case 'leaves':
      return scatter(seed, 12, (r, i) => (
        <g key={i} transform={`translate(${between(r, 8, 300)} ${between(r, 0, 50)})`}>
          <path className="al-drift" style={{ animationDuration: `${between(r, 8, 13)}s`, animationDelay: `${-between(r, 0, 12)}s` }}
            d="M0 0C4-6 11-5 13 1 8 5 3 5 0 0Zm-3 2 6-1" fill={i % 3 === 0 ? v('accent') : i % 3 === 1 ? v('shell') : v('play')}
            stroke={mix(v('play'), v('ink'), 70)} strokeWidth="0.8" />
        </g>
      ));
    case 'snow':
    case 'slides':
      return (
        <>
          {scatter(seed, 14, (r, i) => (
            <g key={i} transform={`translate(${between(r, 6, 314)} ${between(r, 0, 60)})`}>
              <circle className="al-drift" style={{ animationDuration: `${between(r, 8, 14)}s`, animationDelay: `${-between(r, 0, 12)}s` }}
                r={between(r, 1.4, 3)} fill="#fff" stroke={mix(v('cove'), 'transparent', 25)} strokeWidth="0.8" />
            </g>
          ))}
          {motif === 'slides' && (
            <g fill="none" stroke={mix(v('cove'), v('surface'), 45)} strokeWidth="3" strokeLinecap="round">
              <path d="M172 50Q196 60 226 86t52 13" />
              <path d="M183 47Q206 57 235 82t48 10" />
            </g>
          )}
        </>
      );
    case 'petals':
      return scatter(seed, 14, (r, i) => (
        <g key={i} transform={`translate(${between(r, 6, 300)} ${between(r, 0, 60)})`}>
          <path className="al-drift" style={{ animationDuration: `${between(r, 9, 14)}s`, animationDelay: `${-between(r, 0, 12)}s` }}
            d="M0 0c3-6 9-5 9 0-1 5-7 5-9 0Z" fill={i % 2 ? mix(v('together'), '#fff', 45) : mix(v('together'), '#fff', 25)} stroke={v('together')} strokeWidth="0.7" />
        </g>
      ));
    case 'treasure':
      return (
        <>
          <path d="M0 98Q80 86 160 95t160-4v35H0Z" fill={mix(v('shell'), v('surface'), 38)} />
          <ellipse cx="86" cy="104" rx="30" ry="6" fill={mix(v('cove'), v('surface'), 60)} />
          <ellipse cx="236" cy="108" rx="24" ry="5" fill={mix(v('cove'), v('surface'), 60)} />
          <path d="M140 104l3-6 3 6 6 .8-4.6 4 1.4 6-5.8-3.2-5.8 3.2 1.4-6-4.6-4Z" fill={v('accent')} />
          <path d="M194 112c-7 0-10-6-6-10s13-3 13 3-4 7-7 7Zm-4-9 5 8m2-9-3 9" fill={v('surface')} stroke={v('shell')} strokeWidth="1.4" />
          <circle cx="116" cy="112" r="3.4" fill={v('pearl')} />
          <circle className="al-twinkle" cx="115" cy="111" r="1.1" fill="#fff" />
        </>
      );
    case 'stars':
      return (
        <>
          {scatter(seed, 18, (r, i) => (
            <circle key={i} className="al-twinkle" style={{ animationDelay: `${-between(r, 0, 3)}s` }}
              cx={between(r, 6, 314)} cy={between(r, 5, 62)} r={between(r, 0.8, 1.9)} fill="#fff3cf" />
          ))}
          {[[60, 16], [150, 30], [252, 12]].map(([x, y], i) => (
            <g key={x} className="al-twinkle" style={{ animationDelay: `${-i}s` }}>
              <path d={`M${x} ${y}l38 17`} stroke="#fff3cf" strokeWidth="2" strokeLinecap="round" opacity="0.75" />
              <circle cx={x + 38} cy={y + 17} r="2.6" fill="#fff" />
            </g>
          ))}
        </>
      );
    case 'glow':
      return scatter(seed, 22, (r, i) => (
        <circle key={i} className="al-twinkle" style={{ animationDelay: `${-between(r, 0, 3)}s` }} cx={between(r, 6, 314)} cy={between(r, 80, 120)}
          r={between(r, 1.2, 3.2)} fill={i % 3 ? '#8ff0ee' : '#e6fffb'} />
      ));
    case 'storm':
      return (
        <>
          <g fill="#6f84a6">
            <path d="M18 34c-2-14 18-20 26-10 6-10 26-8 27 4 14-3 18 14 5 17H28c-8 0-12-6-10-11Z" />
            <path d="M190 26c-1-14 20-19 27-8 8-9 26-5 26 7 14-1 17 15 4 18h-46c-9 0-14-9-11-17Z" />
          </g>
          <path className="al-twinkle" d="M222 46l-9 15h8l-6 14 17-19h-9l7-10Z" fill="#ffe08a" />
          {scatter(seed, 14, (r, i) => {
            const x = between(r, 14, 300);
            const y = between(r, 46, 74);
            return <path key={i} d={`M${x} ${y}l-5 11`} stroke="#a9bcd8" strokeWidth="1.5" strokeLinecap="round" />;
          })}
        </>
      );
    case 'lanterns':
      return [[42, 88, 1], [104, 100, 1.25], [166, 86, 0.9], [214, 101, 1.15], [276, 90, 1]].map(([x, y, s], i) => (
        <g key={x} transform={`translate(${x} ${y}) scale(${s})`}>
          <g className="al-bob" style={{ animationDelay: `${-i * 1.1}s` }}>
            <ellipse cy="2" rx="17" ry="16" fill="#ffc76b" opacity="0.26" />
            <path d="M-8-9Q0-13 8-9L10 6Q0 10-10 6Z" fill="#ffb253" stroke="#8a4a10" strokeWidth="1.3" strokeLinejoin="round" />
            <path d="M-3-10-4 7M3-10 4 7" stroke="#d9832a" strokeWidth="1" />
            <ellipse cy="1" rx="3.4" ry="4.8" fill="#fff0b8" />
          </g>
          <path d="M-9 14h18M-5 18H5" stroke="#ffc76b" strokeWidth="1.8" strokeLinecap="round" opacity="0.6" />
        </g>
      ));
  }
}

/** A shoreline for a season or a small tide. 320 × 126 units, cropped to the height it is given. */
export function Scene({ id, height = 112, children }: { id: SceneId; height?: number; children?: ReactNode }): ReactElement {
  const uid = useId().replace(/[^\w-]/g, '');
  const def = SCENES[id] ?? SCENES.winter;
  const { night } = def;
  const water = night ? '#1d3b63' : mix(v('cove'), v('surface'), 42);
  const water2 = night ? '#16304f' : mix(v('cove'), v('surface'), 58);
  const hill = night ? '#1a3152' : mix(v(def.hills), v('surface'), id === 'winter' || id === 'tide.first-slides' ? 14 : 48);
  const hill2 = night ? '#13263f' : mix(v(def.hills), v('surface'), id === 'winter' || id === 'tide.first-slides' ? 24 : 64);
  return (
    <svg className="al-scene" height={height} viewBox="0 0 320 126" preserveAspectRatio="xMidYMax slice" aria-hidden>
      <defs>
        <linearGradient id={`${uid}s`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" style={{ stopColor: night ? 'var(--al-night-1)' : mix(v(def.tone), v('surface'), 38) }} />
          <stop offset="0.72" style={{ stopColor: night ? 'var(--al-night-2)' : mix(v(def.tone), v('surface'), 12) }} />
        </linearGradient>
      </defs>
      <rect width="320" height="126" fill={`url(#${uid}s)`} />
      {id === 'summer' && <circle cx="246" cy="34" r="17" fill="#ffd76a" stroke={v('shell')} strokeWidth="1.4" />}
      {id === 'spring' && <path d="M206 34c-1-10 15-13 20-5 6-6 19-3 19 5 9 0 10 11 1 12h-34c-8 0-11-9-6-12Z" fill={v('surface')} opacity="0.92" />}
      {id === 'winter' && (
        <g fill="none" strokeLinecap="round" opacity="0.6">
          <path d="M20 26Q80 4 140 24t150-8" stroke={v('good')} strokeWidth="7" opacity="0.5" />
          <path d="M40 38Q110 18 170 36t130-10" stroke={v('pearl')} strokeWidth="5" opacity="0.5" />
        </g>
      )}
      <path d="M0 74Q40 46 92 62t92-8q44-20 136 14v58H0Z" fill={hill} />
      <path d="M0 84Q64 62 130 78t190-10v58H0Z" fill={hill2} />
      {!night && id !== 'summer' && id !== 'tide.treasure-tide' && (
        <g fill={id === 'winter' || id === 'tide.first-slides' ? v('surface') : mix(v(def.hills), v('ink'), 78)} stroke={mix(v(def.hills), v('ink'), 55)} strokeWidth="1">
          {[[34, 72, 1], [49, 74, 0.75], [276, 71, 1.05], [294, 74, 0.8]].map(([x, y, s]) => (
            <path key={x} transform={`translate(${x} ${y}) scale(${s})`} d="M0-24 7-11H3L9 0H-9L-3-11H-7Z" strokeLinejoin="round" />
          ))}
        </g>
      )}
      <path d="M0 92q20-5 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v34H0Z" fill={water} />
      <path d="M0 106q20-5 40 0t40 0 40 0 40 0 40 0 40 0 40 0 40 0v20H0Z" fill={water2} />
      <MotifArt motif={def.motif} seed={id} />
      {children}
    </svg>
  );
}

/** The small round emblem a walked path leaves on its shelf card. */
export function PathEmblem({ icon, size = 44, walked }: { icon: string; size?: number; walked?: boolean }): ReactElement {
  return (
    <span className="relative grid flex-none place-items-center" style={{ width: size, height: size }} aria-hidden>
      <svg width={size} height={size} viewBox="0 0 44 44" className="absolute inset-0">
        <circle cx="22" cy="22" r="20.5" fill="var(--oh-tone-soft)" stroke="var(--oh-tone)" strokeWidth={walked ? 2.4 : 1.4} strokeDasharray={walked ? undefined : '3 3.4'} />
        {walked && <circle cx="22" cy="22" r="17" fill="none" stroke="var(--oh-tone)" strokeWidth="1" />}
      </svg>
      <span className="relative" style={{ fontSize: size * 0.44, lineHeight: 1 }}>{icon}</span>
    </span>
  );
}
