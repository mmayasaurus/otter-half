// The bib: a throat patch generated from the member id. FROZEN — any change to the hash, the PRNG, the
// maths or the rounding changes every couple's bib. bib.test.ts pins a golden string to stop that.

/** FNV-1a, 32 bit, over UTF-16 code units. */
export function fnv1a32(text: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return h >>> 0;
}

/** mulberry32. Implemented here and frozen; do not swap for the game kit's rng. */
export function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** A seeded generator for any kit decoration that must match on both phones. */
export const seeded = (key: string): (() => number) => mulberry32(fnv1a32(key));

export const BIB_W = 40;
export const BIB_H = 26;
const KAPPA = 0.5523;

const fx = (v: number): string => String(Math.round(Math.min(BIB_W, Math.max(0, v)) * 10) / 10);
const fy = (v: number): string => String(Math.round(Math.min(BIB_H, Math.max(0, v)) * 10) / 10);
const pt = (x: number, y: number): string => `${fx(x)} ${fy(y)}`;

/** Deterministic SVG path data in a 40 x 26 box: one smooth main patch plus 0..3 small spots. */
export function bibPath(seed: string): string {
  const rand = mulberry32(fnv1a32(seed === '' ? 'otter' : seed));

  const n = 7 + Math.floor(rand() * 3);
  const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) {
    const angle = (2 * Math.PI * i) / n + (rand() - 0.5) * 0.5;
    const factor = 0.62 + rand() * 0.38;
    pts.push([20 + Math.cos(angle) * 17 * factor, 12 + Math.sin(angle) * 10 * factor]);
  }
  // Catmull-Rom (tension 0.5) to cubic Bezier, closed.
  let d = `M${pt(pts[0]![0], pts[0]![1])}`;
  for (let i = 0; i < n; i++) {
    const p0 = pts[(i - 1 + n) % n]!;
    const p1 = pts[i]!;
    const p2 = pts[(i + 1) % n]!;
    const p3 = pts[(i + 2) % n]!;
    const c1x = p1[0] + (p2[0] - p0[0]) / 6;
    const c1y = p1[1] + (p2[1] - p0[1]) / 6;
    const c2x = p2[0] - (p3[0] - p1[0]) / 6;
    const c2y = p2[1] - (p3[1] - p1[1]) / 6;
    d += `C${pt(c1x, c1y)} ${pt(c2x, c2y)} ${pt(p2[0], p2[1])}`;
  }
  d += 'Z';

  const spots = Math.floor(rand() * 4);
  for (let s = 0; s < spots; s++) {
    const r = 1.2 + rand() * 1.6;
    const cx = 4 + rand() * 32;
    const cy = 3 + rand() * 20;
    const k = r * KAPPA;
    d += `M${pt(cx + r, cy)}`
      + `C${pt(cx + r, cy + k)} ${pt(cx + k, cy + r)} ${pt(cx, cy + r)}`
      + `C${pt(cx - k, cy + r)} ${pt(cx - r, cy + k)} ${pt(cx - r, cy)}`
      + `C${pt(cx - r, cy - k)} ${pt(cx - k, cy - r)} ${pt(cx, cy - r)}`
      + `C${pt(cx + k, cy - r)} ${pt(cx + r, cy - k)} ${pt(cx + r, cy)}Z`;
  }
  return d;
}

/**
 * The hidden shape two bibs make together is a later feature (spec section 11). In v1 this returns
 * `bibPath(a)`, so callers can already lay out the space for it.
 */
export function bibMatch(a: string, _b: string): string {
  return bibPath(a);
}
