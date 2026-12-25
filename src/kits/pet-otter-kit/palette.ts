// Art constants. This file is the one sanctioned place for raw hex in the kit (spec 4.5): coat, muzzle and
// backdrop colours are pictures of fur, sky and water, not interface colours, so they do not follow the theme.
import { COAT_TEXT } from './content';
import type { CoatId, OtterLook, OtterStage } from './types';

/** Frozen order: provisional otters pick `COAT_ORDER[h % 8]`. */
export const COAT_ORDER: readonly CoatId[] = ['kelp', 'driftwood', 'storm', 'sand', 'cocoa', 'ember', 'midnight', 'silvertip'];

const coat = (id: CoatId, base: string, shade: string, belly: string) => ({ ...COAT_TEXT[id], base, shade, belly });

export const COATS: Record<CoatId, { name: string; blurb: string; base: string; shade: string; belly: string }> = {
  kelp: coat('kelp', '#7A6A45', '#5C4F33', '#D9C9A0'),
  driftwood: coat('driftwood', '#A08C78', '#7E6C5B', '#E6DACB'),
  storm: coat('storm', '#6E7780', '#535B63', '#D5DADD'),
  sand: coat('sand', '#C9A777', '#A88758', '#F1E3C6'),
  cocoa: coat('cocoa', '#6A4632', '#4E3324', '#D8BFA6'),
  ember: coat('ember', '#A5552F', '#7F3F22', '#F0CDA8'),
  midnight: coat('midnight', '#2F3447', '#1F2333', '#B9BED0'),
  silvertip: coat('silvertip', '#5A5048', '#433B35', '#E4DED6'),
};

export const MUZZLES: Record<OtterLook['muzzle'], string> = { cream: '#F4E6CC', pale: '#FBF4E8', silver: '#DDE3E6' };

export const ART = {
  babyPale: '#F3E3C3',
  fleck: '#E8E6E1',
  silver: '#DDE3E6',
  rim: '#FBF1DC',
  ink: '#3B2B22',
  eye: '#2A211C',
  glint: '#FFFFFF',
  mouth: '#4A2F28',
  tongue: '#E88F86',
  blush: '#F08A7B',
  water: '#4FA3AD',
  waterLine: '#EAF7F5',
  waterNight: '#2A6477',
  kelpStalk: '#5E7F3A',
  kelpBlade: '#7FA04A',
  kelpBulb: '#B9A23F',
  cork: '#D9B88A',
  corkShade: '#B8925F',
  rope: '#F3E7D0',
  ropeShade: '#C9B594',
  wood: '#9A7653',
  woodShade: '#74563B',
  stone: '#8E9AA0',
  stoneShade: '#6B777D',
  cream: '#FBF1DC',
  seaglass: '#8FD0C0',
  wool: '#E9EEF2',
  woolShade: '#B9C6D2',
  lantern: '#FFD98A',
  shellPink: '#F2C3B4',
  shellPinkShade: '#D99A8A',
  reed: '#C9B46A',
  reedShade: '#9E8A47',
  leather: '#8A5A3C',
  coral: '#E7775F',
  blanket: '#D9806B',
  blanketStripe: '#F6E3BF',
  sand: '#E6D2A6',
  sandShade: '#CDB683',
  mud: '#7A5B43',
} as const;

function parse(hex: string): [number, number, number] {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
  const n = Number.parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const two = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');

/** Mix colour `a` toward `b` by `t` (0..1). */
export function mix(a: string, b: string, t: number): string {
  const [r1, g1, b1] = parse(a);
  const [r2, g2, b2] = parse(b);
  return `#${two(r1 + (r2 - r1) * t)}${two(g1 + (g2 - g1) * t)}${two(b1 + (b2 - b1) * t)}`.toUpperCase();
}
export const darken = (hex: string, t: number): string => mix(hex, '#000000', t);

/** WCAG relative luminance and contrast ratio, used by the contrast test. */
export function luminance(hex: string): number {
  const lin = parse(hex).map((v) => {
    const c = v / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * lin[0]! + 0.7152 * lin[1]! + 0.0722 * lin[2]!;
}
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

/** How pale the coat is at each stage: "pale" is the base mixed 55% toward the baby colour. */
const PALE_BY_STAGE: Record<OtterStage, number> = { fluff: 0.55, paddler: 0.55 * 0.25, pocketer: 0, forager: 0, raftmate: 0, keystone: 0 };

export interface FurColors {
  base: string; shade: string; belly: string; muzzle: string; outline: string; dark: string; crown: string;
  whisker: string; pale: number;
}

/** Darkest enough line for a coat: at least 3:1 against every daytime water colour, still tinted by the coat. */
function outlineOf(shade: string): string {
  let t = 0.42;
  while (t < 0.8 && luminance(darken(shade, t)) > 0.036) t += 0.02;
  return darken(shade, t);
}

/** Every fur colour of one otter, resolved for its coat, muzzle and stage. */
export function furColors(look: Pick<OtterLook, 'coat' | 'muzzle'>, stage: OtterStage, keepBabyCoat = false): FurColors {
  const c = COATS[look.coat] ?? COATS.kelp;
  const pale = keepBabyCoat ? PALE_BY_STAGE.fluff : PALE_BY_STAGE[stage];
  const base = mix(c.base, ART.babyPale, pale);
  const shade = mix(c.shade, ART.babyPale, pale * 0.8);
  const belly = mix(c.belly, ART.babyPale, pale * 0.5);
  const keystone = stage === 'keystone';
  const muzzleBase = MUZZLES[look.muzzle] ?? MUZZLES.cream;
  return {
    base, shade, belly,
    muzzle: keystone ? mix(muzzleBase, ART.silver, 0.5) : muzzleBase,
    outline: outlineOf(c.shade),
    dark: darken(c.shade, 0.35),
    crown: keystone ? mix(base, ART.silver, 0.5) : darken(base, 0.14),
    whisker: keystone ? ART.silver : mix(muzzleBase, c.shade, 0.25),
    pale,
  };
}

export type TimeOfDay = 'dawn' | 'day' | 'dusk' | 'night';
export const BACKDROP: Record<TimeOfDay, { sky: [string, string]; water: [string, string] }> = {
  dawn: { sky: ['#F7D9C4', '#FBEBD3'], water: ['#8FC1C4', '#5E9DA6'] },
  day: { sky: ['#CFEAF0', '#EAF6F2'], water: ['#63B3B8', '#2F8C96'] },
  dusk: { sky: ['#F2B8A0', '#C9A7C9'], water: ['#5B8FA3', '#35607A'] },
  night: { sky: ['#1D2B45', '#2C3F5E'], water: ['#1F4A5C', '#12303F'] },
};
