// The moving water of the pad (spec 8), as plain maths: a target reading eases in, waves follow it. Pure.
export interface Water { x: number; y: number }

/** Amplitude in px: a flat calm at the bottom of the pad, a proper swell at the top. */
export const amplitude = (y: number): number => 1.5 + ((y + 1) / 2) ** 1.4 * 12;
/** Radians per second. */
export const speed = (y: number): number => 0.5 + ((y + 1) / 2) * 2.3;
/** 0 = round swell, 1 = sharp peaks (high energy, rough side). */
export const sharpness = ({ x, y }: Water): number => Math.max(0, Math.min(1, -x * 1.3)) * Math.max(0, Math.min(1, (y + 0.15) * 1.3));
/** Haze on the low, rough side; glints on the pleasant side. Both 0..1. */
export const haze = ({ x, y }: Water): number => Math.max(0, Math.min(1, -x * 1.2)) * Math.max(0, Math.min(1, -y * 1.2));
export const glint = ({ x, y }: Water): number => Math.max(0, Math.min(1, x)) * (0.55 + 0.45 * ((y + 1) / 2));

const TAU = Math.PI * 2;
/** One period of the surface: a sine that sharpens into a peaked triangle. */
export function surface(phase: number, sharp: number): number {
  const sine = Math.sin(phase);
  const t = (((phase / TAU) % 1) + 1) % 1;
  const peak = 1 - 4 * Math.abs(((t + 0.25) % 1) - 0.5);
  return sine * (1 - sharp) + peak * sharp;
}

/** The d of one wave line across a pad of `size` px. */
export function wavePath(size: number, baseline: number, w: Water, time: number, row: number): string {
  const amp = amplitude(w.y) * (1 - row * 0.09);
  const sharp = sharpness(w);
  const length = size / (2.2 + row * 0.35);
  const step = Math.max(4, size / 64);
  let d = '';
  for (let px = -step; px <= size + step; px += step) {
    const y = baseline - amp * surface((px / length) * TAU + time * speed(w.y) * (row % 2 ? -1 : 1) + row * 1.7, sharp);
    d += `${d ? 'L' : 'M'}${px.toFixed(1)} ${y.toFixed(1)}`;
  }
  return d;
}
