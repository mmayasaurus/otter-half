// Colour maths. Pure, no lookup tables, same result on every phone.

export type Rgb = [number, number, number];

const HEX = /^#[0-9a-f]{6}$/i;
export const isHex = (v: unknown): v is string => typeof v === 'string' && HEX.test(v);

export function hexToRgb(hex: string): Rgb {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
const byte = (v: number) => Math.min(255, Math.max(0, Math.round(v)));
export function rgbToHex([r, g, b]: Rgb): string {
  return `#${[r, g, b].map((v) => byte(v).toString(16).padStart(2, '0')).join('')}`.toUpperCase();
}

/** Per-channel sRGB blend: `t` = 0 gives `a`, 1 gives `b`. */
export function mix(a: string, b: string, t: number): string {
  const [x, y] = [hexToRgb(a), hexToRgb(b)];
  return rgbToHex([0, 1, 2].map((i) => x[i]! + (y[i]! - x[i]!) * t) as Rgb);
}

const toLinear = (c: number) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toGamma = (c: number) => (c <= 0.0031308 ? c * 12.92 : 1.055 * c ** (1 / 2.4) - 0.055);

/** sRGB hex to OKLab. */
export function oklab(hex: string): [number, number, number] {
  const [r, g, b] = hexToRgb(hex).map((v) => toLinear(v / 255)) as Rgb;
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

/** Dark enough to need help against dark water: a rim, or a ring round the eyes. */
export const isDark = (hex: string): boolean => oklab(hex)[0] < 0.42;

/** sRGB hex to OKLCH; the hue is in degrees. */
export function oklch(hex: string): [number, number, number] {
  const [L, a, b] = oklab(hex);
  return [L, Math.hypot(a, b), (Math.atan2(b, a) * 180) / Math.PI];
}

/** OKLCH to upper-case sRGB hex, channels clamped. */
export function fromOklch(L: number, C: number, hue: number): string {
  const h = (hue * Math.PI) / 180;
  const [a, b] = [C * Math.cos(h), C * Math.sin(h)];
  const l = (L + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (L - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (L - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return rgbToHex([
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((v) => toGamma(Math.min(1, Math.max(0, v))) * 255) as Rgb);
}

/** OKLab distance x 100, one decimal. Identical colours give 0; about 9 is "clearly not the same shade". */
export function colorDistance(hexA: string, hexB: string): number {
  const [a, b] = [oklab(hexA), oklab(hexB)];
  return Math.round(1000 * Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])) / 10;
}

const NAMED: readonly (readonly [string, string])[] = [
  ['brown', '#7A5236'], ['sand', '#CDAE8C'], ['gray', '#8A8D93'], ['green', '#557A45'], ['blue', '#34508A'],
  ['rust', '#C2532B'], ['violet', '#5A4A8A'], ['lilac', '#9B78C8'], ['black', '#35343B'], ['teal', '#2F7F86'],
  ['sea green', '#58B8A0'], ['pink', '#DB7A8E'], ['gold', '#DB9A12'], ['cream', '#EFEADF'], ['slate', '#4F7A8C'],
  ['plum', '#8A4A6B'], ['red', '#A8472F'], ['orange', '#D98A2B'],
];

/** The nearest of 18 plain colour words. */
export function colorWord(hex: string): string {
  let best = NAMED[0]!;
  let least = Infinity;
  for (const row of NAMED) {
    const d = colorDistance(hex, row[1]);
    if (d < least) [best, least] = [row, d];
  }
  return best[0];
}
