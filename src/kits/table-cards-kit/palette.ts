// The only raw colours in the kit. Cards are objects, not app chrome: they keep a paper look in both themes.
// Everything around them (labels, counts, pills, rings) uses the app's semantic tokens.
import type { Suit } from './types';

export interface CardPalette {
  face: string;
  edge: string;
  dark: string;
  red: string;
  /** Four-colour deck only. */
  diamonds: string;
  clubs: string;
}

export const CARD_PALETTE: { light: CardPalette; dark: CardPalette } = {
  light: { face: '#FFFDF6', edge: '#D9CFBC', dark: '#22313A', red: '#C8402F', diamonds: '#1F6FB5', clubs: '#2E7D4F' },
  dark: { face: '#F1E9D8', edge: '#B9AE98', dark: '#22313A', red: '#B93A2B', diamonds: '#1B63A3', clubs: '#27704A' },
};

export const BACK_PALETTE = {
  kelp: { ground: '#0E4B4C', ribbonA: '#2C8076', ribbonB: '#4E9F8C', vein: '#A9D6BC', border: '#F6EBCF' },
  scallop: { ground: '#F1DCB4', shell: '#FBEFD3', line: '#CC5F45', border: '#D9765B' },
  night: { ground: '#14283F', deep: '#0E1D30', wave: '#E3B355', faint: '#4A6076', border: '#E3B355' },
} as const;

/** The CSS variable that colours a suit. */
export function suitVar(suit: Suit, fourColour: boolean): string {
  if (suit === 'spades') return 'var(--tck-dark)';
  if (suit === 'hearts') return 'var(--tck-red)';
  if (suit === 'diamonds') return fourColour ? 'var(--tck-diamonds)' : 'var(--tck-red)';
  return fourColour ? 'var(--tck-clubs)' : 'var(--tck-dark)';
}

const vars = (p: CardPalette): string =>
  `--tck-face:${p.face};--tck-edge:${p.edge};--tck-dark:${p.dark};--tck-red:${p.red};--tck-diamonds:${p.diamonds};--tck-clubs:${p.clubs}`;

export const PALETTE_CSS = `
:root{${vars(CARD_PALETTE.light)}}
:root[data-theme='dark']{${vars(CARD_PALETTE.dark)}}
@media (prefers-color-scheme:dark){:root:not([data-theme='light']):not([data-theme='dark']){${vars(CARD_PALETTE.dark)}}}
`;

function luminance(hex: string): number {
  const channel = (i: number): number => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * channel(1) + 0.7152 * channel(3) + 0.0722 * channel(5);
}

/** WCAG contrast ratio of two #rrggbb colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
