// The water of an echo: the same numbers as the calm kit's pacer, so the two read as one family. Pure.
export const BOX = { w: 360, h: 320 } as const;
export const TROUGH_Y = 214;
export const CREST_Y = 154;
export const RIPPLE = 5;
export const SOLO = { x: 180, size: 172 } as const;
export const DUET = { x: [124, 236], size: 148 } as const;
/** Where the water meets an otter, down its square drawing. */
export const WATERLINE = 156 / 240;
/** Breath for the otter art moves in steps this fine, so it re-renders a few times a second at most. */
export const quantise = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 20) / 20;
/** Four steps for each way of the water, for reduced motion. */
export const inSteps = (v: number): number => Math.round(Math.min(1, Math.max(0, v)) * 4) / 4;

const K = (2 * Math.PI * 1.5) / BOX.w;
export const baseY = (lungs: number): number => TROUGH_Y - (TROUGH_Y - CREST_Y) * Math.min(1, Math.max(0, lungs));
export const surfaceY = (x: number, base: number, t: number, amp: number): number => base - amp * Math.sin(K * x + 0.6 * t);
/** Degrees, clockwise positive. */
export const tilt = (x: number, t: number, amp: number): number => (Math.atan(-amp * K * Math.cos(K * x + 0.6 * t)) * 180) / Math.PI;
export function surfacePath(base: number, t: number, amp: number): string {
  let d = `M-120 ${surfaceY(-120, base, t, amp).toFixed(1)}`;
  for (let x = -108; x <= 480; x += 12) d += `L${x} ${surfaceY(x, base, t, amp).toFixed(1)}`;
  return d;
}
export const waterPath = (base: number, t: number, amp: number): string => `${surfacePath(base, t, amp)}L480 1400L-120 1400Z`;

/** Recording: the water follows the thumb a little late, as water does. */
export const follow = (lungs: number, target: number, dtMs: number): number => lungs + (target - lungs) * (1 - Math.exp(-Math.max(0, dtMs) / 1400));

/** A kelp frond that roots far below the picture. */
export function frond(height: number): { stalk: string; blades: string } {
  const sway = (y: number): number => Math.sin(y / 26) * 5;
  let stalk = '';
  for (let y = -300; y <= height; y += 8) stalk += `${stalk ? 'L' : 'M'}${sway(y).toFixed(1)} ${-y}`;
  let blades = '';
  for (let y = height - 14, side = 1; y > -300; y -= 17, side = -side) {
    const len = side * (24 - (Math.max(0, y) / height) * 9);
    blades += `M${sway(y).toFixed(1)} ${-y}q${(len * 0.45).toFixed(1)} -13 ${len.toFixed(1)} -11q${(-len * 0.3).toFixed(1)} 11 ${(-len).toFixed(1)} 11Z`;
  }
  return { stalk, blades };
}
