// Palettes (spec section 6). A board is an object, like a die: its colours are the same in Day and Night Cove.
// This is the only file of the kit that may contain colour literals.
import type { BoardTheme, PieceStyle } from './types';

export const PIECE_STYLES: readonly PieceStyle[] = [
  {
    id: 'seaglass', name: 'Sea glass', blurb: 'Tumbled smooth, frosted at the rim.', texture: 'frost',
    dark: { body: '#17595A', shade: '#0F4244', edge: '#BFE3D6' },
    light: { body: '#F7E7C6', shade: '#E6CD9C', edge: '#74451B' },
  },
  {
    id: 'pebble', name: 'River stone', blurb: 'Cool, heavy, very serious about strategy.', texture: 'speckle',
    dark: { body: '#3B4248', shade: '#2A3035', edge: '#D8DEDD' },
    light: { body: '#F1EDE4', shade: '#DAD3C4', edge: '#5A4F41' },
  },
  {
    id: 'shellwork', name: 'Shellwork', blurb: 'Plum and cream, carved on a slow afternoon.', texture: 'ridge',
    dark: { body: '#6A2F4B', shade: '#4F2138', edge: '#F6D2DC' },
    light: { body: '#FFF1E6', shade: '#F3D7C5', edge: '#8A3B35' },
  },
];

export const BOARD_THEMES: readonly BoardTheme[] = [
  {
    id: 'driftwood', name: 'Driftwood', blurb: 'Planks the tide brought in. The house board.', texture: 'planks',
    ground: '#EBD9B6', alt: '#CDA97C', well: '#4F7177', line: '#5E3F22', mark: '#0B474D', alert: '#8E1F16', wellMark: '#FFE7B0',
  },
  {
    id: 'tidechart', name: 'Tide chart', blurb: 'Hand-inked paper, slightly salty.', texture: 'chart',
    ground: '#E6EFE8', alt: '#A9C7C2', well: '#3F6670', line: '#2F5660', mark: '#1C3F66', alert: '#97281B', wellMark: '#FFE7B0',
  },
  {
    id: 'nightwater', name: 'Night water', blurb: 'Dark water, one lantern.', texture: 'ripples',
    ground: '#47707A', alt: '#2F525D', well: '#1C3640', line: '#C9DAD3', mark: '#FFE7B0', alert: '#FFC0AE', wellMark: '#FFE7B0',
  },
];

export const PEBBLE_TINTS = ['#E9C9A0', '#8FB7A6', '#D98F74', '#CFC4E0'] as const;
export const PEBBLE_EDGE = '#3A2C1C';
/** Under pieces and inside wells, always at low opacity. */
export const SHADOW = '#1A1206';
/** Highlights on pieces, always at low opacity. */
export const SHINE = '#FFFFFF';
/** The light line inside the focus ring. */
export const FOCUS_INNER = '#FFF8E8';
/** The Tide's wave. */
export const TIDE_INK = { water: '#8FD0D6', foam: '#F4FBF6', edge: '#17474F' } as const;

const first = <T extends { id: string }>(list: readonly T[], id: string | undefined): T =>
  list.find((x) => x.id === id) ?? (list[0] as T);
/** 'default' and unknown ids give the first entry. */
export const boardTheme = (id: string | undefined): BoardTheme => first(BOARD_THEMES, id);
export const pieceStyle = (id: string | undefined): PieceStyle => first(PIECE_STYLES, id);

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const v = parseInt(hex.slice(i, i + 2), 16) / 255;
    return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
/** WCAG contrast ratio of two '#rrggbb' colours. */
export function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}
