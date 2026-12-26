// One piece of sea glass: a tumbled blob with light in it (spec 6.5, 11.2).
import { useId, type ReactElement } from 'react';
import './jar.css';
import { glassFill, glassPath, glassPoints, plainTone, type GlassTone } from './glass';

export interface GlassProps {
  /** The piece's id: it decides the outline and the plain tint. */
  seed: string;
  tone?: GlassTone;
  size: number;
  /** Face-down: a plain tint with a white haze, whatever `tone` says. */
  frosted?: boolean;
  /** Stamps are smaller chips. */
  chip?: boolean;
  /** Colour spreads from the middle, once. */
  flood?: boolean;
  /** Accessible name; without one the glass is decoration. */
  label?: string;
  className?: string;
}

/** The shapes of one piece around 0,0, for use inside another drawing. `edge` draws a firmer outline in that colour. */
export function GlassArt({ seed, tone, radius, frosted = false, haze, edge }: { seed: string; tone?: GlassTone; radius: number; frosted?: boolean; haze?: string; edge?: string }): ReactElement {
  const outline = glassPath(seed, radius);
  const [a, b, c] = glassPoints(seed).slice(3).map(([x, y]) => [x * radius * 0.72, y * radius * 0.72] as const);
  return (
    <>
      <path d={outline} style={{ fill: glassFill(frosted || !tone ? plainTone(seed) : tone), stroke: edge ?? 'color-mix(in oklab, var(--oh-line-strong) 70%, transparent)' }} fillOpacity={frosted ? 0.7 : 1} strokeWidth={radius * (edge ? 0.12 : 0.045)} />
      {frosted ? <path d={outline} fill={haze ?? '#fff'} fillOpacity={haze ? 1 : 0.28} /> : null}
      <path d={`M${a[0]} ${a[1]}L${b[0]} ${b[1]}L${c[0]} ${c[1]}Z`} fill="#fff" fillOpacity={frosted ? 0.26 : 0.3} stroke="#fff" strokeOpacity={0.2} strokeWidth={radius * 0.12} strokeLinejoin="round" />
    </>
  );
}

export function Glass({ seed, tone, size, frosted, chip, flood, label, className }: GlassProps): ReactElement {
  const id = `usj${useId().replace(/[^\w-]/g, '')}`;
  return (
    <svg viewBox="-50 -50 100 100" width={size} height={size} className={`block shrink-0 ${flood ? 'usj-flood' : ''} ${className ?? ''}`} role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : 'true'}>
      {frosted ? (
        <radialGradient id={id}>
          <stop offset="0" stopColor="#fff" stopOpacity="0.72" />
          <stop offset="1" stopColor="#fff" stopOpacity="0.06" />
        </radialGradient>
      ) : null}
      <GlassArt seed={seed} tone={tone} radius={chip ? 36 : 47} frosted={frosted} haze={frosted ? `url(#${id})` : undefined} />
    </svg>
  );
}
