// Keyframes for the moving parts (spec 4.8). Offsets are in board units relative to where the piece comes to rest,
// so an interrupted step always rests in the right place. Transforms and opacity only.
import { DROP_BOUNCE_MS, HOP_MS, PROMOTE_SWAP_MS } from './scene';

export interface Motion {
  frames: Keyframe[];
  ms: number;
  easing?: string;
  /** Keep the last frame until the element goes away. */
  stay?: boolean;
}
export type Point = readonly [x: number, y: number];
interface Pose { x?: number; y?: number; s?: number; sx?: number; o?: number; at?: number }

const f = (n: number): string => (Math.round(n * 1000) / 1000).toString();
const frame = ({ x = 0, y = 0, s = 1, sx = 1, o, at }: Pose): Keyframe => ({
  transform: `translate(${f(x)}px, ${f(y)}px) scale(${f(s * sx)}, ${f(s)})`,
  ...(o !== undefined ? { opacity: o } : {}),
  ...(at !== undefined ? { offset: Math.min(1, Math.max(0, at)) } : {}),
});
const sample = (n: number, pose: (u: number) => Pose): Pose[] => Array.from({ length: n + 1 }, (_, i) => ({ ...pose(i / n), at: i / n }));
const arch = (u: number): number => 4 * u * (1 - u);

/** A point `u` (0..1) of the way along a path, measured by length. */
export function along(path: readonly Point[], u: number): Point {
  const lengths = path.slice(1).map((p, i) => Math.hypot(p[0] - (path[i] as Point)[0], p[1] - (path[i] as Point)[1]));
  let left = u * lengths.reduce((a, b) => a + b, 0);
  for (const [i, len] of lengths.entries()) {
    const a = path[i] as Point;
    const b = path[i + 1] as Point;
    if (left <= len && len > 0) return [a[0] + ((b[0] - a[0]) * left) / len, a[1] + ((b[1] - a[1]) * left) / len];
    left -= len;
  }
  return path[path.length - 1] as Point;
}

const from = (rest: Point, p: Point): { x: number; y: number } => ({ x: p[0] - rest[0], y: p[1] - rest[1] });

export function glide(path: readonly Point[], ms: number, lift = 0.05): Motion {
  const rest = path[path.length - 1] as Point;
  return { ms, easing: 'ease-in-out', frames: sample(8 * Math.max(1, path.length - 1), (u) => ({ ...from(rest, along(path, u)), s: 1 + lift * arch(u) })).map(frame) };
}

/** Arcs from stop to stop, `each` ms per landing. */
export function hops(path: readonly Point[], each: number = HOP_MS, height = 26, lift = 0.15): Motion {
  const rest = path[path.length - 1] as Point;
  const n = Math.max(1, path.length - 1);
  const frames = sample(8 * n, (u) => {
    const leg = Math.min(n - 1, Math.floor(u * n + 1e-9));
    const v = u * n - leg;
    const [x, y] = along([path[leg] as Point, path[leg + 1] ?? rest], v);
    return { x: x - rest[0], y: y - rest[1] - height * arch(v), s: 1 + lift * arch(v) };
  });
  return { ms: each * n, frames: frames.map(frame) };
}

/** One pebble leaves the hand and drops through the pits in turn. */
export function sowing(path: readonly Point[], liftMs: number, each: number): Motion {
  const seeds = hops(path, each, 34, 0.1);
  const ms = liftMs + seeds.ms;
  const [first] = path as [Point];
  const start = from(path[path.length - 1] as Point, first);
  const share = liftMs / ms;
  return {
    ms,
    frames: [
      frame({ ...start, s: 0.7, o: 0, at: 0 }),
      frame({ ...start, y: start.y - 10, s: 1.1, o: 1, at: share * 0.6 }),
      ...seeds.frames.map((k) => ({ ...k, opacity: 1, offset: share + (k.offset as number) * (1 - share) })),
    ],
  };
}

export function fall(height: number, ms: number): Motion {
  const total = ms + DROP_BOUNCE_MS;
  return {
    ms: total,
    frames: [
      ...sample(8, (u) => ({ y: -height * (1 - u * u) })).map((p) => frame({ ...p, at: ((p.at ?? 0) * ms) / total })),
      ...[0.5, 1].map((u) => frame({ y: -12 * (1 - (1 - u) ** 2), at: (ms + 90 * u) / total })),
      ...[0.5, 1].map((u) => frame({ y: -12 * (1 - u * u), at: (ms + 90 + 60 * u) / total })),
    ],
  };
}

export const appear = (ms: number): Motion => ({ ms, easing: 'ease-out', frames: [frame({ s: 0.6, o: 0 }), frame({ s: 1.06, o: 1, at: 0.65 }), frame({ o: 1 })] });
export const vanish = (ms: number): Motion => ({ ms, easing: 'ease-in', stay: true, frames: [frame({ o: 1 }), frame({ y: -14, s: 0.7, o: 0 })] });
export const squash = (ms: number): Motion => ({ ms, easing: 'ease-in', stay: true, frames: [frame({}), frame({ sx: 0.02 })] });
export const unsquash = (ms: number): Motion => ({ ms, easing: 'ease-out', frames: [frame({ sx: 0.02 }), frame({})] });
export const swell = (ms: number = PROMOTE_SWAP_MS): Motion => ({ ms, stay: true, frames: [frame({}), frame({ s: 1.1 })] });
export const settle = (ms: number): Motion => ({ ms, easing: 'ease-out', frames: [frame({ s: 1.1 }), frame({ s: 1.18, at: 0.3 }), frame({})] });
export const beats = (ms: number): Motion => ({ ms, easing: 'ease-in-out', frames: [1, 1.1, 1, 1.1, 1].map((s) => frame({ s })) });
export const glint = (ms: number): Motion => ({ ms, easing: 'ease-out', frames: [frame({}), frame({ s: 1.12, at: 0.35 }), frame({})] });
export const fadeIn = (ms: number): Motion => ({ ms, easing: 'linear', frames: [{ opacity: 0 }, { opacity: 1 }] });

/** The same motion played faster or slower. */
export const atSpeed = (m: Motion, speed: number): Motion => ({ ...m, ms: m.ms / speed });

/** `element.animate` where it exists; returns the way to stop it. Stopping one is ordinary here, not a failure. */
export function animate(el: Element | null | undefined, frames: Keyframe[], options: KeyframeAnimationOptions): () => void {
  if (!el || typeof el.animate !== 'function') return () => {};
  const a = el.animate(frames, options);
  a.finished?.catch(() => undefined); // rejects when cancelled; some DOMs report that as an unhandled error
  return () => a.cancel();
}

/** Plays a motion on an element. */
export function start(el: Element | null | undefined, m: Motion | null | undefined): () => void {
  if (!m) return () => {};
  return animate(el, m.frames, { duration: Math.max(1, m.ms), easing: m.easing ?? 'linear', fill: m.stay ? 'both' : 'none' });
}
