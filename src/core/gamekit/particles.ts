// Pooled canvas particles. All particle data lives in typed arrays allocated once, so emitting and
// updating never allocates (no GC hitches mid-game). Particles are cosmetic: they use their own
// small random stream and must never influence game rules.

import { prefersReducedMotion } from '@/core/fx';

export type ParticleShape = 'circle' | 'square' | 'spark' | 'star' | 'heart' | 'ring';

/** A fixed number, or a `[min, max]` range sampled per particle. */
export type Span = number | readonly [number, number];

export interface EmitOptions {
  x: number;
  y: number;
  /** How many particles. Scaled by `particles.quality`. Default 12. */
  count?: number;
  /** Centre direction in radians (0 = right, -π/2 = up). Default -π/2. */
  angle?: number;
  /** Total angular width in radians around `angle`. Default 2π (all directions). */
  spread?: number;
  /** Launch speed in units per second. Default [60, 180]. */
  speed?: Span;
  /** Lifetime in seconds. Default [0.4, 0.8]. */
  life?: Span;
  /** Start size (diameter / edge length) in units. Default [3, 6]. */
  size?: Span;
  /** Size at the end of life as a multiple of the start size. Default 0 (shrinks away). */
  endScale?: number;
  /** Downward acceleration, units/s². Default 0. */
  gravity?: number;
  /** Fraction of velocity lost per second (0 = none, 3 = floaty). Default 0. */
  drag?: number;
  /** One CSS colour, or several to choose from per particle. Default '#ffffff'. */
  color?: string | readonly string[];
  /** Default 'circle'. */
  shape?: ParticleShape;
  /** Spin in radians per second (non-round shapes). Default 0. */
  spin?: Span;
  /** Start opacity. Default 1. Particles always fade out over the last part of their life. */
  alpha?: number;
  /** Spawn within this radius of (x, y) instead of exactly on it. Default 0. */
  radius?: number;
}

export interface Particles {
  /** Spawn particles. Returns how many were actually created (the pool may be full). */
  emit(options: EmitOptions): number;
  /** Ready-made bursts with a pleasant default look. */
  burst(kind: 'pop' | 'sparkle' | 'splash' | 'dust' | 'confetti', x: number, y: number, color?: string | readonly string[]): number;
  /** Advance all particles by `dt` seconds. */
  update(dt: number): void;
  /** Draw all particles with the context's current transform. */
  draw(ctx: CanvasRenderingContext2D): void;
  /** Remove every particle. */
  clear(): void;
  /** Live particles. */
  readonly count: number;
  /** Pool size (the hard cap). */
  readonly max: number;
  /**
   * Multiplier applied to every `count` (0..1). Starts at 1, or 0.35 when the player prefers
   * reduced motion. Lower it on slow devices.
   */
  quality: number;
}

export interface ParticlesConfig {
  /** Pool size. Default 160 — plenty for a phone; raise with care. */
  max?: number;
  /** Seed for the cosmetic random stream (only matters for visual tests). */
  seed?: number;
}

const TAU = Math.PI * 2;

function pickSpan(span: Span | undefined, fallbackMin: number, fallbackMax: number, r: number): number {
  if (span === undefined) return fallbackMin + (fallbackMax - fallbackMin) * r;
  if (typeof span === 'number') return span;
  return span[0] + (span[1] - span[0]) * r;
}

const SHAPE_CODE: Record<ParticleShape, number> = { circle: 0, square: 1, spark: 2, star: 3, heart: 4, ring: 5 };

function starPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 10; i++) {
    const rad = i % 2 === 0 ? r : r * 0.45;
    const a = -Math.PI / 2 + (i * Math.PI) / 5;
    const px = Math.cos(a) * rad;
    const py = Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}

function heartPath(ctx: CanvasRenderingContext2D, r: number): void {
  ctx.beginPath();
  ctx.moveTo(0, r * 0.9);
  ctx.bezierCurveTo(-r * 1.5, -r * 0.2, -r * 0.7, -r * 1.2, 0, -r * 0.4);
  ctx.bezierCurveTo(r * 0.7, -r * 1.2, r * 1.5, -r * 0.2, 0, r * 0.9);
  ctx.closePath();
}

export function createParticles(config: ParticlesConfig = {}): Particles {
  const max = Math.max(1, Math.floor(config.max ?? 160));
  const px = new Float32Array(max);
  const py = new Float32Array(max);
  const vx = new Float32Array(max);
  const vy = new Float32Array(max);
  const age = new Float32Array(max);
  const life = new Float32Array(max);
  const size = new Float32Array(max);
  const endScale = new Float32Array(max);
  const gravity = new Float32Array(max);
  const drag = new Float32Array(max);
  const rot = new Float32Array(max);
  const spin = new Float32Array(max);
  const alpha = new Float32Array(max);
  const shape = new Uint8Array(max);
  const colorIndex = new Uint16Array(max);
  const palette: string[] = [];
  const paletteIndex = new Map<string, number>();
  let count = 0;

  // xorshift32: cheap cosmetic randomness, independent from gameplay streams.
  let seed = (config.seed ?? 0x9e3779b9) >>> 0 || 1;
  function rand(): number {
    seed ^= seed << 13;
    seed >>>= 0;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    seed >>>= 0;
    return seed / 4294967296;
  }

  function colorId(color: string): number {
    let id = paletteIndex.get(color);
    if (id === undefined) {
      if (palette.length >= 65535) return 0;
      id = palette.length;
      palette.push(color);
      paletteIndex.set(color, id);
    }
    return id;
  }

  const api: Particles = {
    emit(o) {
      const wanted = Math.round((o.count ?? 12) * Math.max(0, Math.min(1, api.quality)));
      const n = Math.min(Math.max(wanted, (o.count ?? 12) > 0 && api.quality > 0 ? 1 : 0), max - count);
      if (n <= 0) return 0;
      const angle = o.angle ?? -Math.PI / 2;
      const spread = o.spread ?? TAU;
      const colors = o.color ?? '#ffffff';
      const single = typeof colors === 'string' ? colorId(colors) : -1;
      const shapeCode = SHAPE_CODE[o.shape ?? 'circle'] ?? 0;
      for (let k = 0; k < n; k++) {
        const i = count++;
        const a = angle + (rand() - 0.5) * spread;
        const speed = pickSpan(o.speed, 60, 180, rand());
        let ox = 0;
        let oy = 0;
        if (o.radius) {
          const ra = rand() * TAU;
          const rr = Math.sqrt(rand()) * o.radius;
          ox = Math.cos(ra) * rr;
          oy = Math.sin(ra) * rr;
        }
        px[i] = o.x + ox;
        py[i] = o.y + oy;
        vx[i] = Math.cos(a) * speed;
        vy[i] = Math.sin(a) * speed;
        age[i] = 0;
        life[i] = Math.max(0.01, pickSpan(o.life, 0.4, 0.8, rand()));
        size[i] = pickSpan(o.size, 3, 6, rand());
        endScale[i] = o.endScale ?? 0;
        gravity[i] = o.gravity ?? 0;
        drag[i] = o.drag ?? 0;
        rot[i] = rand() * TAU;
        spin[i] = pickSpan(o.spin, 0, 0, rand());
        alpha[i] = o.alpha ?? 1;
        shape[i] = shapeCode;
        colorIndex[i] =
          single >= 0 ? single : colorId((colors as readonly string[])[Math.floor(rand() * colors.length)] ?? '#ffffff');
      }
      return n;
    },
    burst(kind, x, y, color) {
      switch (kind) {
        case 'pop':
          return api.emit({ x, y, count: 12, speed: [70, 190], life: [0.25, 0.5], size: [3, 6], drag: 2.5, color: color ?? '#ffffff' });
        case 'sparkle':
          return api.emit({
            x,
            y,
            count: 10,
            speed: [30, 120],
            life: [0.4, 0.8],
            size: [4, 8],
            shape: 'star',
            spin: [-6, 6],
            drag: 2,
            color: color ?? ['#ffe08a', '#fff6d6'],
          });
        case 'splash':
          return api.emit({
            x,
            y,
            count: 14,
            angle: -Math.PI / 2,
            spread: Math.PI * 0.9,
            speed: [90, 240],
            life: [0.35, 0.7],
            size: [2.5, 5],
            gravity: 620,
            color: color ?? ['#bfe9ee', '#e9fbfc', '#8fd3dc'],
          });
        case 'dust':
          return api.emit({
            x,
            y,
            count: 8,
            angle: -Math.PI / 2,
            spread: Math.PI,
            speed: [15, 55],
            life: [0.3, 0.6],
            size: [5, 10],
            endScale: 1.6,
            drag: 3,
            alpha: 0.5,
            color: color ?? '#d9c7a3',
          });
        case 'confetti':
          return api.emit({
            x,
            y,
            count: 24,
            angle: -Math.PI / 2,
            spread: Math.PI * 0.8,
            speed: [160, 360],
            life: [0.8, 1.4],
            size: [4, 8],
            endScale: 1,
            gravity: 520,
            drag: 1.2,
            shape: 'square',
            spin: [-10, 10],
            color: color ?? ['#f47c6b', '#f6c453', '#3aa39b', '#b9a3e3', '#ffffff'],
          });
      }
    },
    update(dt) {
      if (!(dt > 0)) return;
      let i = 0;
      while (i < count) {
        const a = age[i]! + dt;
        if (a >= life[i]!) {
          // Swap-remove: move the last live particle into this slot.
          const last = --count;
          if (i !== last) {
            px[i] = px[last]!;
            py[i] = py[last]!;
            vx[i] = vx[last]!;
            vy[i] = vy[last]!;
            age[i] = age[last]!;
            life[i] = life[last]!;
            size[i] = size[last]!;
            endScale[i] = endScale[last]!;
            gravity[i] = gravity[last]!;
            drag[i] = drag[last]!;
            rot[i] = rot[last]!;
            spin[i] = spin[last]!;
            alpha[i] = alpha[last]!;
            shape[i] = shape[last]!;
            colorIndex[i] = colorIndex[last]!;
          }
          continue;
        }
        age[i] = a;
        const d = drag[i]!;
        if (d > 0) {
          const keep = Math.max(0, 1 - d * dt);
          vx[i] = vx[i]! * keep;
          vy[i] = vy[i]! * keep;
        }
        vy[i] = vy[i]! + gravity[i]! * dt;
        px[i] = px[i]! + vx[i]! * dt;
        py[i] = py[i]! + vy[i]! * dt;
        rot[i] = rot[i]! + spin[i]! * dt;
        i++;
      }
    },
    draw(ctx) {
      if (count === 0) return;
      const prevAlpha = ctx.globalAlpha;
      let currentColor = -1;
      for (let i = 0; i < count; i++) {
        const t = age[i]! / life[i]!;
        const scale = 1 + (endScale[i]! - 1) * t;
        const s = size[i]! * scale;
        if (s <= 0.05) continue;
        // Full opacity for the first 60% of life, then a linear fade.
        const fade = t < 0.6 ? 1 : (1 - t) / 0.4;
        ctx.globalAlpha = prevAlpha * alpha[i]! * fade;
        const c = colorIndex[i]!;
        if (c !== currentColor) {
          currentColor = c;
          const css = palette[c] ?? '#ffffff';
          ctx.fillStyle = css;
          ctx.strokeStyle = css;
        }
        const x = px[i]!;
        const y = py[i]!;
        switch (shape[i]) {
          case 0:
            ctx.beginPath();
            ctx.arc(x, y, s / 2, 0, TAU);
            ctx.fill();
            break;
          case 1: {
            const r = rot[i]!;
            if (spin[i] === 0) {
              ctx.fillRect(x - s / 2, y - s / 2, s, s);
            } else {
              ctx.save();
              ctx.translate(x, y);
              ctx.rotate(r);
              // A tumbling card: squash one axis with the spin for a confetti flutter.
              ctx.scale(1, Math.cos(r * 1.7));
              ctx.fillRect(-s / 2, -s / 2, s, s);
              ctx.restore();
            }
            break;
          }
          case 2: {
            // A streak along the direction of travel.
            const len = Math.sqrt(vx[i]! * vx[i]! + vy[i]! * vy[i]!) || 1;
            const k = (s * 1.8) / len;
            ctx.lineWidth = Math.max(1, s * 0.35);
            ctx.lineCap = 'round';
            ctx.beginPath();
            ctx.moveTo(x, y);
            ctx.lineTo(x - vx[i]! * k, y - vy[i]! * k);
            ctx.stroke();
            break;
          }
          case 3:
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rot[i]!);
            starPath(ctx, s / 2);
            ctx.fill();
            ctx.restore();
            break;
          case 4:
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(Math.sin(rot[i]!) * 0.35);
            heartPath(ctx, s / 2);
            ctx.fill();
            ctx.restore();
            break;
          default:
            ctx.lineWidth = Math.max(1, s * 0.16);
            ctx.beginPath();
            ctx.arc(x, y, s / 2, 0, TAU);
            ctx.stroke();
            break;
        }
      }
      ctx.globalAlpha = prevAlpha;
    },
    clear() {
      count = 0;
    },
    get count() {
      return count;
    },
    max,
    quality: prefersReducedMotion() ? 0.35 : 1,
  };
  return api;
}
