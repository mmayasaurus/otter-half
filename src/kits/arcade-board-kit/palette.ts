// Colour tables for the kit's art: the ten sea tokens, plank tones, sand, water and frame palettes, plus the
// small colour helpers the draw modules share. Token and plank colours are fixed game-piece colours (the
// same in both themes); sand, water and frame have a day and a night palette.
//
// Do not change a token fill without re-running palette.test.ts — the fills were tuned so every pair stays
// apart for normal vision and for simulated protanopia, deuteranopia and tritanopia.

import { GLYPH_PATHS, type SeaGlyph } from './glyphs';

export type SeaTokenId =
  | 'amber' | 'teal' | 'coral' | 'violet' | 'moss' | 'pearl' | 'cobalt' | 'rose' | 'slate' | 'sun';

export interface SeaToken {
  id: SeaTokenId;
  /** Display name, e.g. 'Teal'. */
  name: string;
  /** Hex colours. */
  fill: string;
  shade: string;
  /** Glyph colour on top of `fill`. */
  ink: string;
  /** Glyph name for labels ('wave'). */
  glyph: SeaGlyph;
  /** SVG path data in a 100 x 100 box, shared by canvas and SVG. */
  glyphPath: string;
}

const CREAM = '#FFF8EC';
const BROWN = '#2B2118';

function token(id: SeaTokenId, name: string, fill: string, shade: string, ink: string, glyph: SeaGlyph): SeaToken {
  return Object.freeze({ id, name, fill, shade, ink, glyph, glyphPath: GLYPH_PATHS[glyph] });
}

export const SEA_TOKENS: Readonly<Record<SeaTokenId, SeaToken>> = Object.freeze({
  amber: token('amber', 'Amber', '#EF8C1A', '#AF5B00', BROWN, 'drop'),
  teal: token('teal', 'Teal', '#0C9399', '#005F64', BROWN, 'wave'),
  coral: token('coral', 'Coral', '#E94554', '#A50A2A', BROWN, 'branch'),
  violet: token('violet', 'Violet', '#7B42CA', '#4B0A89', CREAM, 'star'),
  moss: token('moss', 'Moss', '#568200', '#2B4F00', CREAM, 'leaf'),
  pearl: token('pearl', 'Pearl', '#F4F2EA', '#BCBBB4', BROWN, 'ring'),
  cobalt: token('cobalt', 'Cobalt', '#244698', '#02165C', CREAM, 'fish'),
  rose: token('rose', 'Rose', '#DB9ABE', '#A06988', BROWN, 'fan'),
  slate: token('slate', 'Slate', '#383E44', '#101419', CREAM, 'pebble'),
  sun: token('sun', 'Sun', '#FFCC00', '#C39700', BROWN, 'sun'),
});

/** The fixed distinguishability order; tokenSet(n) is its first n entries. */
export const SEA_TOKEN_ORDER: readonly SeaTokenId[] = Object.freeze([
  'amber', 'violet', 'teal', 'pearl', 'slate', 'sun', 'coral', 'cobalt', 'moss', 'rose',
] as const);

/** Laid under a bubble's see-through body so its glyph keeps its contrast over any board, day or night. */
export function bubbleUnderlay(id: SeaTokenId): string {
  const t = SEA_TOKENS[id];
  return t.ink === BROWN ? mix(t.fill, '#FFFFFF', 0.35) : t.fill;
}

/** Most distinguishable set of `count` tokens (clamped to 1..10). Nested: tokenSet(5) starts with tokenSet(4). */
export function tokenSet(count: number): SeaTokenId[] {
  const wanted = Number.isFinite(count) ? Math.floor(count) : 1;
  return SEA_TOKEN_ORDER.slice(0, Math.min(10, Math.max(1, wanted)));
}

/** 'Teal wave' — for aria labels and how-to text. The sun token's label is just 'Sun'. */
export function tokenLabel(id: SeaTokenId): string {
  const t = SEA_TOKENS[id];
  return t.glyph === 'sun' ? t.name : `${t.name} ${t.glyph}`;
}

// ---------- planks ----------

export type PlankTone = 'pale' | 'honey' | 'russet' | 'drift' | 'moss' | 'tar' | 'pearl';

export const PLANK_TONES: readonly PlankTone[] = Object.freeze([
  'pale', 'honey', 'russet', 'drift', 'moss', 'tar', 'pearl',
] as const);

export const PLANK_COLORS: Readonly<Record<PlankTone, { base: string; dark: string }>> = Object.freeze({
  pale: { base: '#E9D2A6', dark: '#B99A63' },
  honey: { base: '#D9A441', dark: '#9E6F1C' },
  russet: { base: '#B5623A', dark: '#7A3A1E' },
  drift: { base: '#A9A39A', dark: '#6F6A62' },
  moss: { base: '#8A9A4B', dark: '#56652A' },
  tar: { base: '#4A3F3A', dark: '#2A2320' },
  pearl: { base: '#F4EEE6', dark: '#C9BFD6' },
});

/**
 * Outline of a ghost plank (the landing preview): each tone's own hue, pushed dark by day and light by night
 * until it stands out on every well. palette.test.ts holds each one to 3:1 against sand, deck and water.
 */
export const GHOST_EDGES: Readonly<Record<BoardTheme, Readonly<Record<PlankTone, string>>>> = Object.freeze({
  day: Object.freeze({
    pale: '#4A3614', honey: '#523203', russet: '#5A2210', drift: '#3B3731', moss: '#2E3B11', tar: '#1E1815', pearl: '#433259',
  }),
  night: Object.freeze({
    pale: '#F2E2C2', honey: '#EBC469', russet: '#EE9A72', drift: '#C6C1BA', moss: '#BBCB7C', tar: '#B5A8A1', pearl: '#FBF8F4',
  }),
});

/**
 * Rim of a plank whose face matches what it stands on: pale wood and pearl by day, tar and russet by night. The other
 * tones need none. palette.test.ts holds each rim to 3:1 on the sand and deck wells and on both panel surfaces.
 */
export const PLANK_RIMS: Readonly<Record<BoardTheme, Readonly<Partial<Record<PlankTone, string>>>>> = Object.freeze({
  day: Object.freeze({ pale: '#7A5A24', pearl: '#6A5A84' }),
  night: Object.freeze({ tar: '#A3958D', russet: '#DD8A62' }),
});

/** The colour wet wood is pulled toward. */
export const WET_TINT = '#2A6E96';

// ---------- sand, water, frame (day / night) ----------

export type BoardTheme = 'day' | 'night';

export const SAND_COLORS: Readonly<Record<BoardTheme, {
  covered: string; coveredShadow: string; speckle: string; open: string; openShadow: string; mark: string;
}>> = Object.freeze({
  day: { covered: '#E8D3A0', coveredShadow: '#C2A76B', speckle: '#B8995A', open: '#CDEBE6', openShadow: '#8FC4BE', mark: '#C2413B' },
  night: { covered: '#8C7B5A', coveredShadow: '#5E5138', speckle: '#A8946A', open: '#1F4A52', openShadow: '#12323A', mark: '#F0705A' },
});

/** Colour of the driftwood flag stick on a marked sand cell. */
export const FLAG_STICK = '#7A5A36';

export const WATER_COLORS: Readonly<Record<BoardTheme, { top: string; bottom: string }>> = Object.freeze({
  day: { top: '#6FC3CF', bottom: '#2E8FA3' },
  night: { top: '#1E5C6B', bottom: '#0F3A47' },
});

export const FRAME_COLORS: Readonly<Record<BoardTheme, {
  wood: string; woodDark: string; sand: string; deck: string; seam: string;
}>> = Object.freeze({
  day: { wood: '#B99A63', woodDark: '#8C6E40', sand: '#F3E6C4', deck: '#D8BF8C', seam: '#B99A63' },
  night: { wood: '#6B5636', woodDark: '#4A3A22', sand: '#3A3526', deck: '#4E4230', seam: '#2E2619' },
});

// ---------- colour helpers ----------

export type Rgb = readonly [number, number, number];

/** '#rgb' or '#rrggbb' → [r, g, b] (0..255), or null for anything else. */
export function parseHex(color: string): Rgb | null {
  if (typeof color !== 'string') return null;
  const m = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(color.trim());
  if (!m) return null;
  let h = m[1]!;
  if (h.length === 3) h = h[0]! + h[0]! + h[1]! + h[1]! + h[2]! + h[2]!;
  const v = parseInt(h, 16);
  return [(v >> 16) & 255, (v >> 8) & 255, v & 255];
}

export function toHex(rgb: Rgb): string {
  const part = (v: number) => Math.min(255, Math.max(0, Math.round(v))).toString(16).padStart(2, '0');
  return `#${part(rgb[0])}${part(rgb[1])}${part(rgb[2])}`.toUpperCase();
}

/** Mix `a` toward `b` by t (0..1) in sRGB. Colours that are not hex are returned unchanged. */
export function mix(a: string, b: string, t: number): string {
  const ca = parseHex(a);
  const cb = parseHex(b);
  if (!ca || !cb) return a;
  const k = Math.min(1, Math.max(0, t));
  return toHex([ca[0] + (cb[0] - ca[0]) * k, ca[1] + (cb[1] - ca[1]) * k, ca[2] + (cb[2] - ca[2]) * k]);
}

export function lighten(color: string, t: number): string {
  return mix(color, '#FFFFFF', t);
}

export function darken(color: string, t: number): string {
  return mix(color, '#000000', t);
}

/** `rgba(r, g, b, a)` for a hex colour (non-hex colours are returned unchanged). */
export function withAlpha(color: string, alpha: number): string {
  const c = parseHex(color);
  if (!c) return color;
  return `rgba(${c[0]}, ${c[1]}, ${c[2]}, ${Math.min(1, Math.max(0, alpha))})`;
}
