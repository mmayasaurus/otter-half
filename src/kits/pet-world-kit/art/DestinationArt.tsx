// A place, drawn in layers: sky, far shore, water, the habitat, whoever is visiting, and a soft edge (spec 6.1).
// The art brings its own sky and light, so it reads the same in both themes.
import { useId } from 'react';
import type { ReactElement } from 'react';
import { useReducedMotion } from '@/core/fx';
import { destination } from '../destinations';
import type { Destination, DestinationArtProps, TimeOfDay } from '../types';
import { MOON_AT, SCENES, WATER_SHIFT } from './habitats';
import { darken, lighten, mix, wavePath } from './paint';
import './world.css';

const WATER_TOP = { low: 150, mid: 132, high: 114 } as const;
const LIGHT: Record<TimeOfDay, string | undefined> = {
  dawn: 'rgba(255,190,150,.18)', day: undefined, dusk: 'rgba(240,130,90,.22)', night: 'rgba(16,26,66,.34)',
};
const STARS = [[28, 26], [74, 14], [118, 38], [160, 18], [208, 30], [252, 12], [300, 34], [338, 18]] as const;
/** Deckled paper edge: small uneven steps round the card. */
const DECKLE = (() => {
  const nick = (i: number): number => [0, 2.2, 0.8, 3, 1.2, 2.6, 0.4, 1.8][i % 8]!;
  const top = Array.from({ length: 31 }, (_, i) => `${i * 12} ${nick(i)}`);
  const right = Array.from({ length: 19 }, (_, i) => `${360 - nick(i + 3)} ${(i + 1) * 12}`);
  const bottom = Array.from({ length: 31 }, (_, i) => `${360 - i * 12} ${240 - nick(i + 5)}`);
  const left = Array.from({ length: 19 }, (_, i) => `${nick(i + 1)} ${228 - i * 12}`);
  return `M${[...top, ...right, ...bottom, ...left].join('L')}Z`;
})();

/** The same place by night: a deep blue sky over darker water. */
const afterDark = (p: Destination['palette']): Destination['palette'] => ({
  sky: mix(p.sky, '#2b3a78', 0.8), water: mix(p.water, '#1b3a66', 0.45), accent: p.accent,
});

export function DestinationArt({
  id, width, height, timeOfDay = 'day', tide = 'mid', variant = 'scene', animate = true, dimmed = false, children, label,
}: DestinationArtProps): ReactElement {
  const uid = `pwk${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const reduced = useReducedMotion();
  const place = destination(id);
  // the grotto and the bight are painted dark already
  const dark = place.habitat === 'sea-cave' || place.habitat === 'bay';
  const night = timeOfDay === 'night' && !dark;
  const dest = night ? { ...place, palette: afterDark(place.palette) } : place;
  const { sky, water } = dest.palette;
  const { far: Far, feature: Feature } = SCENES[dest.habitat];
  const top = WATER_TOP[tide] + (WATER_SHIFT[dest.habitat] ?? 0);
  const postcard = variant === 'postcard';
  const fine = variant !== 'thumb' && !dimmed;
  const still = !animate || reduced || variant === 'thumb' || dimmed;
  const light = timeOfDay === 'night' && dark ? undefined : LIGHT[timeOfDay];
  const scene = { dest, top, fine, uid, night };
  const moon = night ? MOON_AT[dest.habitat] : undefined;

  return (
    <svg
      className="pwk-art" role="img" aria-label={label ?? (dimmed ? 'A misty outline of a place you have not been yet.' : dest.alt)}
      width={width} height={height} viewBox="0 0 360 240" preserveAspectRatio={postcard ? 'xMidYMid meet' : 'xMidYMid slice'}
      data-still={still ? '' : undefined}
    >
      <defs>
        <linearGradient id={`${uid}-sky`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor={dark ? darken(sky, 0.15) : night ? darken(sky, 0.3) : mix(sky, water, 0.14)} />
          <stop offset=".62" stopColor={dark || night ? lighten(sky, 0.12) : lighten(sky, 0.35)} />
        </linearGradient>
        <radialGradient id={`${uid}-edge`} cx=".5" cy=".46" r=".78">
          <stop offset=".68" stopColor={darken(water, 0.45)} stopOpacity="0" /><stop offset="1" stopColor={darken(water, 0.45)} stopOpacity=".2" />
        </radialGradient>
        {postcard && <clipPath id={`${uid}-frame`}><rect x="15" y="15" width="330" height="210" rx="3" /></clipPath>}
      </defs>
      {postcard && <path d={DECKLE} fill="#fdf6e6" />}
      <g clipPath={postcard ? `url(#${uid}-frame)` : undefined}>
        <rect x="-10" y="-10" width="380" height="260" fill={`url(#${uid}-sky)`} />
        <Far {...scene} />
        <g>
          <path className="pwk-drift" d={wavePath(top, 3, 60)} fill={dark ? lighten(water, 0.1) : mix(water, sky, 0.32)} />
          <path className="pwk-drift-back" d={wavePath(top + 17, 3.6, 76, -14)} fill={dark ? water : mix(water, sky, 0.12)} />
          <path className="pwk-drift" d={wavePath(top + 42, 4.2, 92, -30)} fill={dark ? darken(water, 0.18) : darken(water, 0.08)} />
        </g>
        <Feature {...scene} />
        {light && <rect x="-10" y="-10" width="380" height="260" fill={light} />}
        {moon && (
          <g transform={`translate(${moon[0]} ${moon[1]})`}>
            <circle r="34" fill="#fbeecb" opacity=".1" /><circle r="24" fill="#fbeecb" opacity=".12" />
            <path d="M4-16A16 16 0 1 0 14 9A13 13 0 0 1 4-16Z" fill="#fbeecb" />
          </g>
        )}
        {night && fine && dest.habitat === 'pier' && (
          <g fill="#ffd27a"><circle cx="263" cy="120" r="30" opacity=".12" /><circle cx="263" cy="120" r="18" opacity=".22" /><rect x="257.5" y="113" width="11" height="13" rx="4" fill="#ffe3a0" /></g>
        )}
        {night && (
          <g fill="#fff6dc">{STARS.map(([x, y], i) => <circle key={x} className="pwk-glim" style={{ animationDelay: `${-i * 0.7}s` }} cx={x} cy={y} r={i % 3 ? 1.3 : 1.9} />)}</g>
        )}
        {children}
        <rect x="-10" y="-10" width="380" height="260" fill={`url(#${uid}-edge)`} pointerEvents="none" />
        {dimmed && (
          <g>
            <rect x="-10" y="-10" width="380" height="260" fill="#8ea6ad" opacity=".72" />
            <path d="M-20 92C60 72 120 108 200 90S330 82 380 96V138C300 122 240 146 160 134S40 128-20 142Z" fill="#d3dfe0" opacity=".45" />
            <path d="M-20 172C80 152 150 186 230 168S340 166 380 174V206C300 194 220 214 140 204S30 198-20 212Z" fill="#d3dfe0" opacity=".4" />
          </g>
        )}
      </g>
      {postcard && (
        <g>
          <rect x="15" y="15" width="330" height="210" rx="3" fill="none" stroke="#e4d5b5" strokeWidth="1.4" />
          <g transform="translate(296 22) rotate(3)">
            <rect width="42" height="50" fill="#fdf6e6" stroke="#fdf6e6" strokeWidth="4" strokeDasharray="4 3" strokeLinecap="round" />
            <rect x="3.5" y="3.5" width="35" height="43" fill={mix(dest.palette.accent, '#fdf6e6', 0.12)} />
            <circle cx="21" cy="19" r="8" fill="#fff6dc" />
            <path d="M3.5 30q4.4-4 8.8 0t8.8 0t8.8 0t8.6 0V46.5H3.5Z" fill={water} /><path d="M3.5 38q4.4-3 8.8 0t8.8 0t8.8 0t8.6 0" stroke="#fff" strokeWidth="1.3" fill="none" opacity=".6" />
          </g>
          <g fill="none" stroke="#4a5560" strokeWidth="1.5" opacity=".55" transform="translate(284 64) rotate(-12)">
            <circle r="17" /><circle r="12" strokeDasharray="3 2.4" /><path d="M-46-7q6-3 12 0t12 0M-46 0q6-3 12 0t12 0M-46 7q6-3 12 0t12 0" />
          </g>
        </g>
      )}
    </svg>
  );
}
