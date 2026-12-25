// Small drawing helpers shared by the kit's SVG. Pure.
import { rng } from '../seeded';

function channels(hex: string): [number, number, number] {
  const n = parseInt(hex.slice(1), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

/** `t` of the way from one hex colour to another. */
export function mix(from: string, to: string, t: number): string {
  const a = channels(from);
  const b = channels(to);
  return '#' + a.map((v, i) => Math.round(v + ((b[i] as number) - v) * t).toString(16).padStart(2, '0')).join('');
}

export const lighten = (hex: string, t: number): string => mix(hex, '#ffffff', t);
export const darken = (hex: string, t: number): string => mix(hex, '#0b1c26', t);

export const r1 = (n: number): number => Math.round(n * 10) / 10;

/** A gentle wave from the left edge to the right, closed at the bottom of the picture. */
export function wavePath(y: number, amp: number, len: number, shift = 0): string {
  let d = `M${-40 + shift} ${y}`;
  for (let x = -40 + shift; x < 400; x += len) d += `q${len / 4} ${-amp} ${len / 2} 0t${len / 2} 0`;
  return `${d}V260H-40Z`;
}

/** An open wave line of a given width, for ripples and highlights. */
export function ripple(x: number, y: number, w: number, amp = 1.6): string {
  return `M${r1(x)} ${r1(y)}q${r1(w / 4)} ${-amp} ${r1(w / 2)} 0t${r1(w / 2)} 0`;
}

/** A pointed leaf from (0,0) along +x, `len` long and `w` thick. */
export function leaf(len: number, w: number): string {
  return `M0 0C${r1(len * 0.25)} ${-w} ${r1(len * 0.7)} ${-w * 0.8} ${len} ${r1(w * 0.3)}C${r1(len * 0.65)} ${r1(w * 0.7)} ${r1(len * 0.25)} ${r1(w * 0.6)} 0 0Z`;
}

/** A soft lumpy closed shape round a centre: stones, bushes, foam. */
export function blob(seed: string, cx: number, cy: number, rx: number, ry: number, n = 7, wobble = 0.14): string {
  const r = rng(seed);
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2;
    const k = 1 + (r.next() - 0.5) * 2 * wobble;
    return [cx + Math.cos(a) * rx * k, cy + Math.sin(a) * ry * k] as const;
  });
  const mid = (i: number): [number, number] => {
    const p = pts[i % n]!;
    const q = pts[(i + 1) % n]!;
    return [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
  };
  const [sx, sy] = mid(n - 1);
  let d = `M${r1(sx)} ${r1(sy)}`;
  for (let i = 0; i < n; i++) {
    const p = pts[i]!;
    const [mx, my] = mid(i);
    d += `Q${r1(p[0])} ${r1(p[1])} ${r1(mx)} ${r1(my)}`;
  }
  return `${d}Z`;
}

/** A four-pointed sparkle centred on (x, y). */
export function spark(x: number, y: number, s: number): string {
  const k = s * 0.22;
  return `M${r1(x)} ${r1(y - s)}L${r1(x + k)} ${r1(y - k)}L${r1(x + s)} ${r1(y)}L${r1(x + k)} ${r1(y + k)}L${r1(x)} ${r1(y + s)}L${r1(x - k)} ${r1(y + k)}L${r1(x - s)} ${r1(y)}L${r1(x - k)} ${r1(y - k)}Z`;
}
