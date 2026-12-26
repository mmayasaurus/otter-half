// The few things a pose brings along (kelp wrap, blanket, splash, fur puffs, sleep bubbles) and the sky icons.
import type { ReactNode } from 'react';
import { ART, darken } from '../palette';
import type { SkyIcon } from '../types';
import type { PoseProp } from './poses';

/** Over the body, in rig coordinates. */
export function PropOnBody({ kind }: { kind: PoseProp }): ReactNode {
  if (kind === 'kelp-wrap') {
    const edge = darken(ART.kelpStalk, 0.35);
    const band = (d: string) => (
      <g fill="none" strokeLinecap="round">
        <path d={d} stroke={edge} strokeWidth={12.4} />
        <path d={d} stroke={ART.kelpBlade} strokeWidth={9.6} />
        <path d={d} stroke={ART.kelpStalk} strokeWidth={1.5} opacity={0.85} />
      </g>
    );
    return (
      <g>
        <path d="M157 178 q14 2 20 14 q-14 2 -23 -6Z M82 176 q-14 4 -18 17 q14 0 22 -10Z" fill={ART.kelpBlade} stroke={edge} strokeWidth={1.4} strokeLinejoin="round" />
        {band('M83 130 Q118 142 156 178')}
        {band('M158 134 Q122 146 85 176')}
        <circle cx={120.5} cy={150} r={6.4} fill={ART.kelpBulb} stroke={edge} strokeWidth={1.4} />
        <circle cx={118.6} cy={148} r={1.7} fill={ART.glint} opacity={0.7} />
      </g>
    );
  }
  if (kind === 'blanket') {
    const edge = darken(ART.blanket, 0.35);
    return (
      <g strokeLinejoin="round" strokeLinecap="round">
        <path d="M74 119 Q96 109 120 112 Q146 109 166 119 Q176 160 172 200 Q146 211 120 208 Q92 211 68 200 Q64 160 74 119Z" fill={ART.blanket} stroke={edge} strokeWidth={2.2} />
        <path d="M69.6 146 Q120 154 171 146 M67.4 172 Q120 180 173 172" stroke={ART.blanketStripe} strokeWidth={6} fill="none" opacity={0.9} />
        <path d="M74 119 Q96 109 120 112 Q146 109 166 119 Q168 126 168.6 130 Q144 121 120 124 Q94 121 71.6 130 Q72 125 74 119Z" fill={ART.blanketStripe} stroke={edge} strokeWidth={1.6} />
        <path d="M100 160 l5 5 l5 -5 M132 161 l5 5 l5 -5" stroke={edge} strokeWidth={1.5} fill="none" opacity={0.55} />
      </g>
    );
  }
  return null;
}

type FrontKind = 'splash' | 'puffs' | 'zzz' | 'reed-bed';

/** Around the otter. Splash and reed bed use coordinates centred on the root pivot; puffs and z's rig coordinates. */
export function PropFront({ kind, motion, delay = 0, color = ART.cream, outline = ART.ink }: { kind: FrontKind; motion: boolean; delay?: number; color?: string; outline?: string }): ReactNode {
  if (kind === 'splash') {
    const drops = [[-62, -4, -28], [-50, -26, -18], [-70, -30, -34], [62, -4, 28], [50, -26, 18], [70, -30, 34]] as const;
    return (
      <g className={motion ? 'ok-a ok-a-drop' : undefined} style={motion ? { animationDuration: '1.5s', animationDelay: `${delay}s` } : undefined}>
        {drops.map(([x, y, a]) => (
          <path key={`${x}${y}`} transform={`translate(${x} ${y}) rotate(${a})`} d="M0 -6 Q4.6 0.6 0 4.4 Q-4.6 0.6 0 -6Z" fill={ART.water} stroke={ART.waterLine} strokeWidth={1.1} />
        ))}
      </g>
    );
  }
  if (kind === 'puffs') {
    return (
      <g transform="translate(166 62)">
        <g className={motion ? 'ok-a ok-a-puff' : undefined} style={motion ? { animationDuration: '1.7s' } : undefined}>
          {([[4, 0, -20], [13, 8, 15], [8, -10, -50]] as const).map(([x, y, a]) => (
            <path key={x} transform={`translate(${x} ${y}) rotate(${a})`} d="M-4 2.4 Q-5 -2.6 -0.6 -2.8 Q1.4 -6 4 -2.4 Q7 0 3.6 2.6 Q0 4.6 -4 2.4Z" fill={color} stroke={outline} strokeWidth={1.2} strokeLinejoin="round" />
          ))}
        </g>
      </g>
    );
  }
  if (kind === 'zzz') {
    return (
      <g transform="translate(160 34)" fill="none" strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.8}>
        <g className="ok-a ok-a-z" style={{ animationDuration: '3.4s' }}>
          {[['ok-on-light', ART.ink], ['ok-on-dark', ART.cream]].map(([on, stroke]) => (
            <path key={on} className={on} stroke={stroke} d="M-2 -2 h10.5 l-10.5 11.5 h10.5 M13 -18 h7.5 l-7.5 8.5 h7.5" />
          ))}
        </g>
      </g>
    );
  }
  // reed bed
  return (
    <g strokeLinecap="round">
      <ellipse cx={0} cy={60} rx={74} ry={11} fill={ART.reed} stroke={ART.reedShade} strokeWidth={1.6} />
      <path d="M-66 60 L-34 56 M-58 65 L-14 62 M-20 68 L28 65 M20 58 L62 60 M34 67 L64 63 M-30 53 L10 52" stroke={ART.reedShade} strokeWidth={2} />
      <path d="M-72 58 l-7 -5 M70 57 l8 -5 M66 64 l9 1" stroke={ART.reed} strokeWidth={2.6} />
    </g>
  );
}

/** A 28 unit icon centred on (0,0). Four different shapes, so colour never carries the meaning. */
export function SkyGlyph({ icon }: { icon: SkyIcon }): ReactNode {
  const ink = { stroke: ART.ink, strokeLinecap: 'round', strokeLinejoin: 'round' } as const;
  switch (icon) {
    case 'sparkling':
      return (
        <g {...ink} strokeWidth={1.1}>
          <circle r={5.4} fill={ART.lantern} />
          <path d="M0 -13.4 L2.3 -7.6 H-2.3Z M0 13.4 L2.3 7.6 H-2.3Z M-13.4 0 L-7.6 2.3 V-2.3Z M13.4 0 L7.6 2.3 V-2.3Z" fill={ART.lantern} />
        </g>
      );
    case 'still':
      return (
        <g {...ink}>
          <path d="M-13 4 H13" strokeWidth={6.4} />
          <path d="M-13 4 H13" stroke={ART.water} strokeWidth={3.8} />
          <circle cy={-6} r={3.4} fill={ART.lantern} strokeWidth={1.4} />
        </g>
      );
    case 'choppy': {
      const d = 'M-13 4 Q-9 -7 -4.4 4 Q0 -7 4.4 4 Q9 -7 13 4';
      return (
        <g {...ink} fill="none">
          <path d={d} strokeWidth={6.4} />
          <path d={d} stroke={ART.water} strokeWidth={3.8} />
        </g>
      );
    }
    case 'foggy': {
      const d = 'M-8 -7 H9 M-13 0 H11 M-7 7 H12';
      return (
        <g {...ink} fill="none">
          <path d={d} strokeWidth={6.2} />
          <path d={d} stroke={ART.woolShade} strokeWidth={3.8} />
        </g>
      );
    }
    default:
      return null;
  }
}
