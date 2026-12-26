import { describe, expect, it } from 'vitest';
import { GLYPH_PATHS } from './glyphs';
import {
  FRAME_COLORS, GHOST_EDGES, PLANK_COLORS, PLANK_RIMS, PLANK_TONES, SEA_TOKENS, SEA_TOKEN_ORDER, WATER_COLORS, parseHex, tokenLabel, tokenSet, type SeaTokenId,
} from './palette';

type V3 = [number, number, number];
const IDENTITY: V3[] = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
const PROTAN: V3[] = [[0.152286, 1.052583, -0.204868], [0.114503, 0.786281, 0.099216], [-0.003882, -0.048116, 1.051998]];
const DEUTAN: V3[] = [[0.367322, 0.860646, -0.227968], [0.280085, 0.672501, 0.047413], [-0.01182, 0.04294, 0.968881]];
const TRITAN: V3[] = [[1.255528, -0.076749, -0.178779], [-0.078411, 0.930809, 0.147602], [0.004733, 0.691367, 0.3039]];

const linear = (hex: string) =>
  parseHex(hex)!.map((v) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : ((v / 255 + 0.055) / 1.055) ** 2.4)) as V3;
const apply = (m: V3[], c: V3) => m.map((r) => Math.min(1, Math.max(0, r[0] * c[0] + r[1] * c[1] + r[2] * c[2]))) as V3;
function oklab([r, g, b]: V3): V3 {
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}
function worstPair(ids: readonly SeaTokenId[]): number {
  let worst = Infinity;
  for (const vision of [IDENTITY, PROTAN, DEUTAN, TRITAN]) {
    const labs = ids.map((id) => oklab(apply(vision, linear(SEA_TOKENS[id].fill))));
    labs.forEach((a, i) => labs.slice(i + 1).forEach((b) => {
      worst = Math.min(worst, 100 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]));
    }));
  }
  return worst;
}
const luminance = (hex: string) => { const [r, g, b] = linear(hex); return 0.2126 * r + 0.7152 * g + 0.0722 * b; };

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((p, q) => q - p) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

describe('ghost planks', () => {
  it.each(['day', 'night'] as const)('outlines every tone clearly on every %s well', (theme) => {
    const { sand, deck } = FRAME_COLORS[theme];
    const { top, bottom } = WATER_COLORS[theme];
    for (const tone of PLANK_TONES) {
      for (const [well, color] of Object.entries({ sand, deck, 'water top': top, 'water bottom': bottom })) {
        expect(contrast(GHOST_EDGES[theme][tone], color), `${tone} on ${well}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('planks', () => {
  /** What a plank stands on: the sand well, and the card surfaces of the app's two themes. */
  const grounds = { day: [FRAME_COLORS.day.sand, '#FFFAF0', '#F2E3C9'], night: [FRAME_COLORS.night.sand, '#14313D', '#1C3F4D'] };
  it.each(['day', 'night'] as const)('shows every tone at 3:1 by %s, by its rim or by its own colours', (theme) => {
    for (const tone of PLANK_TONES) {
      const rim = PLANK_RIMS[theme][tone];
      const colors = rim ? [rim] : [PLANK_COLORS[tone].base, PLANK_COLORS[tone].dark];
      for (const ground of rim ? [...grounds[theme], FRAME_COLORS[theme].deck] : grounds[theme]) {
        expect(Math.max(...colors.map((c) => contrast(c, ground))), `${tone} on ${ground}`).toBeGreaterThanOrEqual(3);
      }
    }
  });
});

describe('sea tokens', () => {
  it('keeps every pair apart for all four kinds of vision', () => {
    for (let n = 2; n <= 6; n++) expect(worstPair(tokenSet(n))).toBeGreaterThanOrEqual(13);
    expect(worstPair(SEA_TOKEN_ORDER)).toBeGreaterThanOrEqual(8.5);
  });

  it('keeps every glyph readable on its fill', () => {
    for (const t of Object.values(SEA_TOKENS)) {
      expect(contrast(t.fill, t.ink), t.id).toBeGreaterThanOrEqual(4);
    }
  });

  it('gives nested, clamped sets', () => {
    expect(SEA_TOKEN_ORDER).toEqual(['amber', 'violet', 'teal', 'pearl', 'slate', 'sun', 'coral', 'cobalt', 'moss', 'rose']);
    for (let n = 1; n <= 10; n++) expect(tokenSet(n)).toEqual(SEA_TOKEN_ORDER.slice(0, n));
    expect(tokenSet(0)).toHaveLength(1);
    expect(tokenSet(3.9)).toHaveLength(3);
    expect(tokenSet(99)).toHaveLength(10);
  });

  it('labels tokens and gives each its own glyph', () => {
    expect(SEA_TOKEN_ORDER.map(tokenLabel)).toEqual([
      'Amber drop', 'Violet star', 'Teal wave', 'Pearl ring', 'Slate pebble', 'Sun', 'Coral branch', 'Cobalt fish', 'Moss leaf', 'Rose fan',
    ]);
    expect(new Set(Object.values(SEA_TOKENS).map((t) => t.glyphPath)).size).toBe(10);
    for (const t of Object.values(SEA_TOKENS)) expect(t.glyphPath).toBe(GLYPH_PATHS[t.glyph]);
  });
});
