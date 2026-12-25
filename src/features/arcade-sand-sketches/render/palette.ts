// Picture pigments, papers and sand: the only raw colours in the module. Pictures look the same in both themes.
import { SEA_TOKENS, type SeaTokenId } from '@/kits/arcade-board-kit';
import type { PackPuzzle, PaletteKey, PaperKey } from '../content/pack';
import { patternPair, patternRing } from '../logic/pattern';

const TOKEN_OF: Readonly<Record<Exclude<PaletteKey, 'k' | 'w'>, SeaTokenId>> = {
  a: 'amber', t: 'teal', c: 'coral', v: 'violet', m: 'moss', p: 'pearl', b: 'cobalt', r: 'rose', s: 'slate', y: 'sun',
};
/** Two tokens are darkened or warmed so foam, pearl, slate and ink stay apart inside one picture. */
const PIGMENT: Readonly<Record<PaletteKey, string>> = {
  ...Object.fromEntries(Object.entries(TOKEN_OF).map(([k, id]) => [k, SEA_TOKENS[id].fill])) as Record<PaletteKey, string>,
  p: '#F4DFC8', s: '#8A93A6', k: '#2B3144', w: '#FFFDF5',
};
export const PAPER: Readonly<Record<PaperKey, string>> = { sand: '#E8D5B0', sea: '#BFE3E6', sky: '#CFE6F7', night: '#26304F' };

/** The six gift inks, in the order they are stored (1 to 6). */
export const INKS: readonly SeaTokenId[] = ['coral', 'teal', 'amber', 'cobalt', 'moss', 'slate'];
export const inkFill = (ink: number): string => SEA_TOKENS[INKS[ink - 1] ?? 'teal'].fill;

/** A finished picture: one colour per grain, `null` where the paper shows. */
export interface Picture { size: number; colors: ReadonlyArray<string | null>; paper: string }

export function packPicture(p: PackPuzzle): Picture {
  return {
    size: p.size, paper: PAPER[p.paper ?? 'sand'],
    colors: [...p.art.join('')].map((ch) => (ch === '.' ? null : PIGMENT[ch as PaletteKey])),
  };
}
export function patternPicture(seed: number, mask: ArrayLike<number>): Picture {
  const pair = patternPair(seed).map((id) => SEA_TOKENS[id].fill);
  return { size: 10, paper: PAPER.sand, colors: Array.from(mask, (v, i) => (v ? pair[patternRing(i)]! : null)) };
}
export function inkPicture(inks: ArrayLike<number>, size = 10): Picture {
  return { size, paper: PAPER.sand, colors: Array.from(inks, (v) => (v ? inkFill(v) : null)) };
}
/** One ink for everything: a gift whose wrapping was damaged. */
export function plainPicture(mask: ArrayLike<number>, size: number): Picture {
  return { size, paper: PAPER.sand, colors: Array.from(mask, (v) => (v ? inkFill(2) : null)) };
}
/** Who traced what: the two members' colours, and driftwood for grains nobody is remembered for. */
export function pawPicture(p: Picture, owners: ArrayLike<number>, seats: readonly [string, string]): Picture {
  return { ...p, colors: p.colors.map((c, i) => (c ? (owners[i] ? seats[owners[i]! - 1]! : '#A38C68') : null)) };
}
/** A shared grid still in progress: damp grooves, tinted by whoever traced them. */
export function progressPicture(states: ArrayLike<number>, owners: ArrayLike<number> | null, seats: readonly [string, string], size: number): Picture {
  return {
    size, paper: PAPER.sand,
    colors: Array.from(states, (s, i) => (s === 1 ? (owners?.[i] ? seats[owners[i]! - 1]! : '#A07B4F') : null)),
  };
}

export interface SandTones {
  sand: string; speck: string; line: string; guide: string; groove: string; grooveDeep: string; grooveRim: string;
  pebble: string; pebbleShine: string; pebbleShade: string; ripple: string; glow: string; shell: string; shellLine: string;
}
export const SAND: Readonly<Record<'light' | 'dark', SandTones>> = {
  light: {
    sand: '#F3E3BF', speck: '#DFC896', line: '#DCC799', guide: '#A98E5B', groove: '#A67A48', grooveDeep: '#855C31', grooveRim: '#C39A66',
    pebble: '#8C95A3', pebbleShine: '#C6CCD5', pebbleShade: '#6A7382', ripple: '#1E6E8C', glow: '#FFC93C', shell: '#FFF6E6', shellLine: '#C96A5B',
  },
  dark: {
    sand: '#5E5442', speck: '#746850', line: '#75684F', guide: '#B09B70', groove: '#E0B679', grooveDeep: '#C49A5E', grooveRim: '#F2D2A0',
    pebble: '#2E3542', pebbleShine: '#5A6476', pebbleShade: '#1C212B', ripple: '#7FD6EE', glow: '#FFD35C', shell: '#FFF6E6', shellLine: '#A5483A',
  },
};
