// The three dice skins. These are artwork colours, like an otter's fur: literal and the same in both themes.
import type { DiceSkin } from './types';

export const DICE_SKINS: readonly DiceSkin[] = [
  {
    id: 'pebble', name: 'Pebble', blurb: 'Smooth stones from the shallows. The house dice.',
    body: '#ECE5D8', shade: '#D8CFBF', edge: '#B8AD99', pip: '#2F3A40', texture: 'speckle',
  },
  {
    id: 'shell', name: 'Shell', blurb: 'Cream scallop with coral pips.',
    body: '#FBEFE3', shade: '#F1D8C3', edge: '#D9B79C', pip: '#9A332B', texture: 'ridges',
  },
  {
    id: 'seaglass', name: 'Sea glass', blurb: 'Tumbled green glass, frosted at the edges.',
    body: '#C4E8DD', shade: '#9ED4C6', edge: '#6FB5A5', pip: '#14484A', texture: 'frost',
  },
];

/**
 * How strongly a kept or set-aside die is drawn. Its value still matters, so the pips must keep 3:1 against the
 * faded body on every surface of both themes; `skins.test.ts` holds this number to that.
 */
export const KEPT_OPACITY = 0.7;

/** The colour token of the glow. The soft tokens are pale washes that vanish on a light page. */
export const GLOW_TOKEN = 'shell';

/** The skin with this id; pebble for a missing or unknown id. */
export function diceSkin(id: string | undefined): DiceSkin {
  return DICE_SKINS.find((s) => s.id === id) ?? DICE_SKINS[0]!;
}

function luminance(hex: string): number {
  const channel = (at: number): number => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio of two #RRGGBB colours, 1..21. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
