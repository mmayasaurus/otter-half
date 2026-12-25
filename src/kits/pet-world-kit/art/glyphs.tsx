// The moon as it is tonight, and the round badge of a discovery.
import { useId } from 'react';
import type { ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { moonLabel } from '../clock';
import { destination } from '../destinations';
import type { DiscoveryGlyphProps, DiscoveryKind } from '../types';
import { darken, lighten, mix, r1 } from './paint';
import './world.css';

/** The lit part of a disc of radius `r` centred on 0,0; the right side is lit while the moon is waxing. */
export function litPath(fraction: number, r: number): string {
  const f = ((fraction % 1) + 1) % 1;
  const waxing = f < 0.5;
  const k = Math.cos(2 * Math.PI * f); // 1 new, 0 quarter, -1 full
  const rx = r1(Math.abs(k) * r);
  const outer = waxing ? 1 : 0;
  // the terminator bulges toward the lit limb before the quarter and away from it after
  const inner = k > 0 ? 1 - outer : outer;
  return `M0 ${-r}A${r} ${r} 0 0 ${outer} 0 ${r}A${rx} ${r} 0 0 ${inner} 0 ${-r}Z`;
}

export function MoonGlyph({ fraction, size = 20, label }: { fraction: number; size?: number; label?: string }): ReactElement {
  const safe = Number.isFinite(fraction) ? fraction : 0;
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  return (
    <svg role="img" aria-label={label ?? moonLabel(safe)} width={size} height={size} viewBox="-12 -12 24 24" style={{ display: 'inline-block', verticalAlign: '-0.2em', flex: 'none' }}>
      <circle r="10.6" fill="#33475a" stroke="#8fa5b4" strokeWidth=".9" />
      <clipPath id={`pwkm${uid}`}><path d={litPath(safe, 10)} /></clipPath>
      <g clipPath={`url(#pwkm${uid})`}>
        <circle r="10.2" fill="#fdf0c8" />
        {size >= 18 && <g fill="#e5cf96"><circle cx="-3.4" cy="-3" r="2.3" /><circle cx="3.6" cy="1.4" r="2.9" /><circle cx="-1.6" cy="5.2" r="1.6" /><circle cx="4" cy="-5.4" r="1.3" /></g>}
      </g>
    </svg>
  );
}

const KIND_WORDS: Record<DiscoveryKind, string> = {
  creature: 'Somebody met', object: 'Something found', place: 'A place found', weather: 'Weather seen', sound: 'A sound heard',
};

function Mark({ kind, ink, accent }: { kind: DiscoveryKind; ink: string; accent: string }): ReactElement {
  const line = { stroke: ink, strokeWidth: 2.6, fill: 'none', strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (kind) {
    case 'creature':
      return <g fill={ink}><path d="M-9 6C-9 0-4-2 0-2S9 0 9 6C9 10 4 11 0 9C-4 11-9 10-9 6Z" /><ellipse cx="-9" cy="-3" rx="2.7" ry="3.6" transform="rotate(-24 -9 -3)" /><ellipse cx="9" cy="-3" rx="2.7" ry="3.6" transform="rotate(24 9 -3)" /><ellipse cx="-3.6" cy="-8" rx="2.7" ry="3.8" /><ellipse cx="3.6" cy="-8" rx="2.7" ry="3.8" /></g>;
    case 'object':
      return <g><path d="M0 9C-9 9-12 3-11-2L0-11L11-2C12 3 9 9 0 9Z" fill={accent} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" /><path d="M0-10V8M0-10L-6 6M0-10L6 6" stroke={ink} strokeWidth="1.7" strokeLinecap="round" /></g>;
    case 'place':
      return <g><path d="M0 11C-7 3-9 0-9-4A9 9 0 0 1 9-4C9 0 7 3 0 11Z" fill={accent} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" /><circle cy="-4" r="3.2" fill={ink} /></g>;
    case 'weather':
      return <g><circle cx="4" cy="-4" r="5" fill={accent} /><path d="M4-12.4V-11M11.4-6.6L12.6-7.2M10-10.4L9.2-9.6" {...line} strokeWidth="2" /><path d="M-7 8C-12 8-12 1-7 1C-6-4 2-4 3 1C8 0 9 8 4 8Z" fill={lighten(accent, 0.72)} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" /></g>;
    case 'sound':
      return <g><path d="M-9 8C-13 0-9-9 0-9C-3-5-4-2-3 2C-3 7-6 9-9 8Z" fill={accent} stroke={ink} strokeWidth="2.4" strokeLinejoin="round" /><path d="M3-4Q6 0 3 5M7.4-7Q12.4 0 7.4 8" {...line} /></g>;
  }
}

/** A badge in the colours of the place it was found. `fresh` gives it one pass of light. */
export function DiscoveryGlyph({ kind, destinationId, size = 48, fresh = false }: DiscoveryGlyphProps): ReactElement {
  const uid = useId().replace(/[^a-zA-Z0-9]/g, '');
  const reduced = useReducedMotion();
  const dest = destination(destinationId);
  const { sky, water, accent } = dest.palette;
  const dark = dest.habitat === 'sea-cave' || dest.habitat === 'bay';
  const ink = dark ? '#f4f7ea' : darken(water, 0.55);
  return (
    <svg className="pwk-art" style={{ flex: 'none' }} role="img" aria-label={`${KIND_WORDS[kind]} at ${dest.inText}`} width={size} height={size} viewBox="-24 -24 48 48" data-still={reduced || !fresh ? '' : undefined}>
      <clipPath id={`pwkd${uid}`}><circle r="20.6" /></clipPath>
      <circle r="22.6" fill={dark ? lighten(water, 0.35) : '#fffaf0'} /><circle r="22.6" fill="none" stroke={mix(accent, water, 0.3)} strokeWidth="1.6" />
      <g clipPath={`url(#pwkd${uid})`}>
        <rect x="-24" y="-24" width="48" height="48" fill={sky} /><path d="M-26 8q6.5-4 13 0t13 0t13 0t13 0V26H-26Z" fill={mix(water, sky, 0.3)} /><path d="M-26 14q6.5-4 13 0t13 0t13 0t13 0V26H-26Z" fill={water} opacity=".7" />
      </g>
      <g transform="translate(0 -1) scale(.98)"><Mark kind={kind} ink={ink} accent={accent} /></g>
      {fresh && (
        <g clipPath={`url(#pwkd${uid})`}>
          {reduced
            ? <circle r="19" fill="none" stroke={lighten(accent, 0.4)} strokeWidth="2.4" />
            : <path className="pwk-shimmer" d="M-10-30H2L-6 30H-18Z" fill={lighten(accent, 0.55)} opacity=".75" />}
        </g>
      )}
    </svg>
  );
}
