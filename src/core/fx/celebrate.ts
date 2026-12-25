// celebrate(): a full-screen burst of confetti, shells, pearls, hearts or stars.
//
// One shared <canvas> is laid over the page (it never blocks touches), every running burst draws
// into it, and it removes itself as soon as the last piece has gone. Shapes are pre-rendered to
// small sprites, so a burst costs a handful of drawImage calls per frame. With reduced motion the
// burst becomes a still sprinkle that fades in and out.

import { haptics } from './haptics';
import { prefersReducedMotion } from './motion';
import { sfx } from './sfx';
import type { SfxName } from './synth';

export type CelebrateKind = 'confetti' | 'shells' | 'pearls' | 'hearts' | 'stars';

export interface CelebrateOptions {
  /**
   * Where the burst comes from: an element (its centre) or a point in viewport CSS pixels.
   * Default: horizontally centred, a little below the middle of the screen.
   */
  origin?: Element | { x: number; y: number } | null;
  /** 'burst' (default) shoots up from the origin and falls; 'rain' drifts down from the top edge. */
  style?: 'burst' | 'rain';
  /** Number of pieces (capped at 160). Default depends on the kind (confetti 90, others 30–40). */
  count?: number;
  /** Launch strength multiplier. Default 1. */
  power?: number;
  /** Cone width in degrees for 'burst'. Default 110; 360 explodes in all directions. */
  spread?: number;
  /** Override the colours (CSS colour strings). */
  colors?: readonly string[];
  /** Also play a sound: `true` picks one that suits the kind, or name a preset. Default false. */
  sound?: boolean | SfxName;
  /** Also fire a success haptic. Default false. */
  haptic?: boolean;
  /** CSS z-index of the overlay. Default 2147483000 (above sheets and dialogs). */
  zIndex?: number;
}

export interface CelebrateHandle {
  /** Resolves when this burst has finished (or was stopped). */
  done: Promise<void>;
  /** Remove this burst's pieces right away. */
  stop(): void;
}

const MAX_PIECES = 320;
const MAX_PER_BURST = 160;
const SPRITE_PX = 48; // logical size of a sprite cell

const DEFAULT_COUNT: Record<CelebrateKind, number> = { confetti: 90, shells: 30, pearls: 34, hearts: 30, stars: 38 };
const DEFAULT_SOUND: Record<CelebrateKind, SfxName> = {
  confetti: 'success',
  shells: 'coin',
  pearls: 'pearl',
  hearts: 'match',
  stars: 'levelup',
};

/**
 * Festive palettes. These are deliberately fixed rather than read from the theme: the semantic
 * tokens are tuned as TEXT colours per theme (dark ochre on cream, pale gold on navy), while the
 * pieces are little objects that should look the same bright shell, pearl or heart in both themes.
 */
const PALETTE: Record<CelebrateKind, readonly string[]> = {
  confetti: ['#f2705f', '#f6c453', '#2f9e95', '#b9a3e3', '#ffd9a8', '#7cc6e0'],
  shells: ['#f6c453', '#ffdf9c', '#f4a27f', '#fff1d6'],
  pearls: ['#f3ecff', '#d9ccf5', '#fdf7ff', '#cfe6f5'],
  hearts: ['#f2705f', '#f79a8c', '#e85d75', '#ffc2b8'],
  stars: ['#f6c453', '#ffe08a', '#fff3c4', '#f9a86b'],
};

// ---------------------------------------------------------------------------------------------
// Sprites
// ---------------------------------------------------------------------------------------------

type Variant = 0 | 1 | 2;

function drawPiece(ctx: CanvasRenderingContext2D, kind: CelebrateKind, color: string, variant: Variant): void {
  const r = SPRITE_PX / 2;
  ctx.save();
  ctx.translate(r, r);
  ctx.fillStyle = color;
  ctx.strokeStyle = color;
  switch (kind) {
    case 'confetti': {
      if (variant === 0) {
        // paper strip
        const w = r * 1.5;
        const h = r * 0.8;
        ctx.beginPath();
        ctx.roundRect(-w / 2, -h / 2, w, h, r * 0.14);
        ctx.fill();
        ctx.globalAlpha = 0.22;
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(-w / 2, -h / 2, w, h * 0.42);
      } else if (variant === 1) {
        ctx.beginPath();
        ctx.arc(0, 0, r * 0.55, 0, Math.PI * 2);
        ctx.fill();
      } else {
        // ribbon curl
        ctx.lineWidth = r * 0.36;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(-r * 0.7, r * 0.3);
        ctx.bezierCurveTo(-r * 0.3, -r * 0.9, r * 0.3, r * 0.9, r * 0.7, -r * 0.3);
        ctx.stroke();
      }
      break;
    }
    case 'shells': {
      // A scallop: a fan with a wavy rim and soft ridges.
      const R = r * 0.84;
      const cy = r * 0.08;
      ctx.beginPath();
      ctx.moveTo(-r * 0.24, r * 0.82);
      ctx.quadraticCurveTo(-r * 0.86, r * 0.52, -R, cy);
      const lobes = 5;
      for (let i = 0; i < lobes; i++) {
        const a1 = Math.PI + ((i + 1) * Math.PI) / lobes;
        const mid = Math.PI + ((i + 0.5) * Math.PI) / lobes;
        ctx.quadraticCurveTo(Math.cos(mid) * R * 1.2, cy + Math.sin(mid) * R * 1.2, Math.cos(a1) * R, cy + Math.sin(a1) * R);
      }
      ctx.quadraticCurveTo(r * 0.86, r * 0.52, r * 0.24, r * 0.82);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = '#7a4b1e';
      ctx.lineWidth = r * 0.07;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let i = 1; i < lobes; i++) {
        const a = Math.PI + (i * Math.PI) / lobes;
        ctx.moveTo(0, r * 0.74);
        ctx.lineTo(Math.cos(a) * R * 0.86, cy + Math.sin(a) * R * 0.86);
      }
      ctx.stroke();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-r * 0.3, -r * 0.3, r * 0.2, r * 0.32, -0.6, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'pearls': {
      const R = r * 0.7;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      const shade = ctx.createRadialGradient(-R * 0.35, -R * 0.4, R * 0.1, 0, 0, R);
      shade.addColorStop(0, 'rgba(255,255,255,0.95)');
      shade.addColorStop(0.45, 'rgba(255,255,255,0.25)');
      shade.addColorStop(1, 'rgba(90,70,140,0.32)');
      ctx.fillStyle = shade;
      ctx.beginPath();
      ctx.arc(0, 0, R, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,0.9)';
      ctx.beginPath();
      ctx.arc(-R * 0.36, -R * 0.4, R * 0.16, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'hearts': {
      const s = r * 0.86;
      ctx.beginPath();
      ctx.moveTo(0, s * 0.92);
      ctx.bezierCurveTo(-s * 1.45, -s * 0.12, -s * 0.7, -s * 1.18, 0, -s * 0.36);
      ctx.bezierCurveTo(s * 0.7, -s * 1.18, s * 1.45, -s * 0.12, 0, s * 0.92);
      ctx.closePath();
      ctx.fill();
      ctx.globalAlpha = 0.4;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.ellipse(-s * 0.42, -s * 0.4, s * 0.16, s * 0.24, -0.7, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
    case 'stars': {
      const outer = r * 0.9;
      const inner = outer * (variant === 1 ? 0.38 : 0.5);
      const points = variant === 1 ? 4 : 5;
      ctx.lineJoin = 'round';
      ctx.lineWidth = r * 0.16;
      ctx.beginPath();
      for (let i = 0; i < points * 2; i++) {
        const rad = (i % 2 === 0 ? outer : inner) * 0.86;
        const a = -Math.PI / 2 + (i * Math.PI) / points;
        if (i === 0) ctx.moveTo(Math.cos(a) * rad, Math.sin(a) * rad);
        else ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
      }
      ctx.closePath();
      ctx.fill();
      ctx.stroke(); // rounds the points off
      ctx.globalAlpha = 0.45;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(-outer * 0.16, -outer * 0.2, outer * 0.13, 0, Math.PI * 2);
      ctx.fill();
      break;
    }
  }
  ctx.restore();
}

interface SpriteSheet {
  canvas: HTMLCanvasElement;
  cell: number; // device pixels per cell
  count: number;
}

/** Sprite sheets live only while the overlay is mounted (see `unmount`). */
const sheets = new Map<string, SpriteSheet>();

function getSprites(kind: CelebrateKind, colors: readonly string[], scale: number): SpriteSheet | null {
  const key = `${kind}|${scale}|${colors.join(',')}`;
  let sheet = sheets.get(key) ?? null;
  if (!sheet) {
    sheet = buildSprites(kind, colors, scale);
    if (sheet) sheets.set(key, sheet);
  }
  return sheet;
}

function buildSprites(kind: CelebrateKind, colors: readonly string[], dpr: number): SpriteSheet | null {
  const variants: Variant[] = kind === 'confetti' ? [0, 0, 1, 2] : kind === 'stars' ? [0, 0, 1] : [0];
  const count = colors.length * variants.length;
  const cell = Math.ceil(SPRITE_PX * dpr);
  const canvas = document.createElement('canvas');
  canvas.width = cell * count;
  canvas.height = cell;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  let i = 0;
  for (const color of colors) {
    for (const variant of variants) {
      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, i * cell, 0);
      try {
        drawPiece(ctx, kind, color, variant);
      } catch {
        /* an unsupported colour or path call leaves this cell empty */
      }
      ctx.restore();
      i++;
    }
  }
  return { canvas, cell, count };
}

// ---------------------------------------------------------------------------------------------
// Simulation
// ---------------------------------------------------------------------------------------------

interface Piece {
  burst: number; // owning burst id; 0 = free
  sheet: SpriteSheet | null;
  frame: number;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  rot: number;
  spin: number;
  phase: number; // flutter / sway phase
  flutter: number; // flutter speed (rad/s); 0 = no flip
  sway: number; // sideways sway amplitude px/s
  gravity: number;
  drag: number;
  terminal: number; // max fall speed
  age: number;
  life: number;
  delay: number;
  still: boolean; // reduced-motion piece: no movement, fade in and out
}

interface Burst {
  id: number;
  left: number;
  resolve: () => void;
}

const pieces: Piece[] = [];
const bursts = new Map<number, Burst>();
let nextBurstId = 1;
let canvas: HTMLCanvasElement | null = null;
let ctx2d: CanvasRenderingContext2D | null = null;
let dpr = 1;
let viewW = 0;
let viewH = 0;
let raf = 0;
let lastTime = 0;
let live = 0;

function rnd(min: number, max: number): number {
  return min + Math.random() * (max - min);
}

function fitCanvas(): void {
  if (!canvas || !ctx2d) return;
  viewW = window.innerWidth || document.documentElement.clientWidth || 360;
  viewH = window.innerHeight || document.documentElement.clientHeight || 640;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(viewW * dpr);
  canvas.height = Math.round(viewH * dpr);
}

function mount(zIndex: number): boolean {
  if (canvas) {
    canvas.style.zIndex = String(zIndex);
    return true;
  }
  const el = document.createElement('canvas');
  const context = el.getContext('2d');
  if (!context) return false;
  el.setAttribute('aria-hidden', 'true');
  el.dataset.fx = 'celebrate';
  const s = el.style;
  s.position = 'fixed';
  s.left = '0';
  s.top = '0';
  s.width = '100vw';
  s.height = '100vh';
  s.pointerEvents = 'none';
  s.zIndex = String(zIndex);
  s.contain = 'strict';
  canvas = el;
  ctx2d = context;
  fitCanvas();
  document.body.appendChild(el);
  window.addEventListener('resize', fitCanvas);
  return true;
}

function unmount(): void {
  if (raf) cancelAnimationFrame(raf);
  raf = 0;
  if (canvas) {
    window.removeEventListener('resize', fitCanvas);
    canvas.remove();
    // Release the backing store right away (iOS keeps a tight budget of canvas memory).
    canvas.width = 0;
    canvas.height = 0;
  }
  for (const sheet of sheets.values()) {
    sheet.canvas.width = 0;
    sheet.canvas.height = 0;
  }
  sheets.clear();
  canvas = null;
  ctx2d = null;
  pieces.length = 0;
  live = 0;
}

function release(p: Piece): void {
  const b = bursts.get(p.burst);
  p.burst = 0;
  p.sheet = null;
  live--;
  if (b && --b.left <= 0) {
    bursts.delete(b.id);
    b.resolve();
  }
}

function frame(time: number): void {
  raf = 0;
  if (!canvas || !ctx2d) return;
  const dt = Math.min(0.05, lastTime ? (time - lastTime) / 1000 : 1 / 60);
  lastTime = time;
  const ctx = ctx2d;
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  for (let i = 0; i < pieces.length; i++) {
    const p = pieces[i]!;
    if (p.burst === 0) continue;
    if (p.delay > 0) {
      p.delay -= dt;
      continue;
    }
    p.age += dt;
    if (p.age >= p.life || p.y > viewH + 80) {
      release(p);
      continue;
    }
    const t = p.age / p.life;
    let alpha: number;
    let squash = 1;
    if (p.still) {
      alpha = t < 0.25 ? t / 0.25 : t > 0.6 ? (1 - t) / 0.4 : 1;
    } else {
      p.vx -= p.vx * p.drag * dt;
      p.vy -= p.vy * p.drag * dt;
      p.vy += p.gravity * dt;
      if (p.vy > p.terminal) p.vy = p.terminal;
      p.phase += dt * 3.2;
      p.x += (p.vx + Math.sin(p.phase) * p.sway) * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      if (p.flutter > 0) squash = Math.cos(p.age * p.flutter + p.phase);
      alpha = t > 0.78 ? (1 - t) / 0.22 : 1;
    }
    const sheet = p.sheet;
    if (!sheet || alpha <= 0.01) continue;
    const cos = Math.cos(p.rot);
    const sin = Math.sin(p.rot);
    const k = (p.size / SPRITE_PX) * dpr;
    // rotate, then squash the local Y axis for the paper-flip look
    ctx.setTransform(cos * k, sin * k, -sin * k * squash, cos * k * squash, p.x * dpr, p.y * dpr);
    ctx.globalAlpha = alpha;
    ctx.drawImage(sheet.canvas, p.frame * sheet.cell, 0, sheet.cell, sheet.cell, -SPRITE_PX / 2, -SPRITE_PX / 2, SPRITE_PX, SPRITE_PX);
  }
  ctx.globalAlpha = 1;

  if (live > 0) raf = requestAnimationFrame(frame);
  else unmount();
}

function acquire(): Piece | null {
  if (live >= MAX_PIECES) return null;
  for (const p of pieces) if (p.burst === 0) return p;
  const p: Piece = {
    burst: 0,
    sheet: null,
    frame: 0,
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    size: 0,
    rot: 0,
    spin: 0,
    phase: 0,
    flutter: 0,
    sway: 0,
    gravity: 0,
    drag: 0,
    terminal: 0,
    age: 0,
    life: 1,
    delay: 0,
    still: false,
  };
  pieces.push(p);
  return p;
}

function resolveOrigin(origin: CelebrateOptions['origin']): { x: number; y: number } {
  if (origin && typeof (origin as Element).getBoundingClientRect === 'function') {
    const r = (origin as Element).getBoundingClientRect();
    return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
  }
  if (origin && typeof (origin as { x: number }).x === 'number' && typeof (origin as { y: number }).y === 'number') {
    return { x: (origin as { x: number }).x, y: (origin as { y: number }).y };
  }
  return { x: viewW / 2, y: viewH * 0.58 };
}

const SIZE: Record<CelebrateKind, readonly [number, number]> = {
  confetti: [10, 16],
  shells: [22, 34],
  pearls: [14, 24],
  hearts: [18, 32],
  stars: [16, 30],
};

const DONE: CelebrateHandle = { done: Promise.resolve(), stop: () => undefined };

/**
 * Throw a full-screen celebration. Safe to call anywhere, any number of times; overlapping bursts
 * share one canvas which removes itself when everything has landed.
 *
 *     celebrate('confetti');
 *     celebrate('shells', { origin: buttonEl, count: 12, sound: true });
 */
export function celebrate(kind: CelebrateKind, options: CelebrateOptions = {}): CelebrateHandle {
  try {
    if (typeof document === 'undefined' || typeof window === 'undefined' || !document.body) return DONE;
    if (!(kind in DEFAULT_COUNT)) return DONE;

    if (options.sound) sfx.play(options.sound === true ? DEFAULT_SOUND[kind] : options.sound);
    if (options.haptic) haptics.success();

    if (!mount(options.zIndex ?? 2147483000)) return DONE;
    const reduced = prefersReducedMotion();
    const colors = options.colors && options.colors.length > 0 ? options.colors : PALETTE[kind];
    const sheet = getSprites(kind, colors, dpr);
    if (!sheet) {
      if (live === 0) unmount();
      return DONE;
    }

    const origin = resolveOrigin(options.origin);
    const power = Math.min(3, Math.max(0.2, options.power ?? 1));
    const style = options.style ?? 'burst';
    const spread = ((options.spread ?? 110) * Math.PI) / 180;
    const wanted = Math.min(MAX_PER_BURST, Math.max(1, Math.round(options.count ?? DEFAULT_COUNT[kind])));
    const count = reduced ? Math.min(14, Math.max(6, Math.round(wanted / 5))) : wanted;
    const [minSize, maxSize] = SIZE[kind];

    const id = nextBurstId++;
    let resolve: () => void = () => undefined;
    const done = new Promise<void>((r) => {
      resolve = r;
    });
    const burst: Burst = { id, left: 0, resolve };

    for (let i = 0; i < count; i++) {
      const p = acquire();
      if (!p) break;
      p.burst = id;
      p.sheet = sheet;
      p.frame = Math.floor(Math.random() * sheet.count);
      p.size = rnd(minSize, maxSize);
      p.rot = rnd(0, Math.PI * 2);
      p.phase = rnd(0, Math.PI * 2);
      p.age = 0;
      p.still = reduced;
      burst.left++;
      live++;

      if (reduced) {
        // A calm sprinkle around the upper part of the screen (or around the origin).
        const around = options.origin != null;
        p.x = around ? origin.x + rnd(-viewW * 0.3, viewW * 0.3) : rnd(viewW * 0.08, viewW * 0.92);
        p.y = around ? origin.y + rnd(-viewH * 0.18, viewH * 0.12) : rnd(viewH * 0.12, viewH * 0.6);
        p.x = Math.min(viewW - 12, Math.max(12, p.x));
        p.y = Math.min(viewH - 12, Math.max(12, p.y));
        p.rot = kind === 'confetti' ? p.rot : rnd(-0.35, 0.35);
        p.vx = p.vy = p.spin = p.flutter = p.sway = p.gravity = p.drag = 0;
        p.terminal = 0;
        p.life = rnd(1.1, 1.5);
        p.delay = rnd(0, 0.25);
        continue;
      }

      p.delay = 0;
      if (style === 'rain') {
        p.x = rnd(-20, viewW + 20);
        p.y = rnd(-60, -10);
        p.vx = rnd(-30, 30);
        p.vy = rnd(60, 180) * power;
        p.delay = rnd(0, 0.9);
      } else {
        const angle = -Math.PI / 2 + rnd(-spread / 2, spread / 2);
        // Bias toward faster pieces so the burst opens wide, with a few stragglers.
        const speed = (340 + 560 * Math.sqrt(Math.random())) * power * Math.min(1.25, Math.max(0.75, viewH / 760));
        p.x = origin.x + rnd(-6, 6);
        p.y = origin.y + rnd(-6, 6);
        p.vx = Math.cos(angle) * speed;
        p.vy = Math.sin(angle) * speed;
      }

      switch (kind) {
        case 'confetti':
          p.gravity = 950;
          p.drag = 2.2;
          p.terminal = rnd(150, 260);
          p.spin = rnd(-7, 7);
          p.flutter = rnd(7, 14);
          p.sway = rnd(20, 70);
          p.life = rnd(2.2, 3.4);
          break;
        case 'hearts':
          // Hearts float: they lose their launch speed quickly, then drift upward.
          p.gravity = -90;
          p.drag = 2.6;
          p.terminal = 400;
          p.spin = 0;
          p.rot = rnd(-0.35, 0.35);
          p.flutter = 0;
          p.sway = rnd(18, 46);
          p.life = rnd(1.8, 2.8);
          if (style === 'rain') {
            p.gravity = 60;
            p.terminal = 150;
          }
          break;
        case 'pearls':
          p.gravity = 1250;
          p.drag = 0.6;
          p.terminal = 1400;
          p.spin = 0;
          p.rot = 0;
          p.flutter = 0;
          p.sway = 0;
          p.life = rnd(1.7, 2.4);
          break;
        case 'shells':
          p.gravity = 1150;
          p.drag = 0.8;
          p.terminal = 1200;
          p.spin = rnd(-5, 5);
          p.flutter = 0;
          p.sway = 0;
          p.life = rnd(1.8, 2.6);
          break;
        case 'stars':
          p.gravity = 520;
          p.drag = 1.6;
          p.terminal = 420;
          p.spin = rnd(-3, 3);
          p.flutter = 0;
          p.sway = rnd(0, 24);
          p.life = rnd(1.6, 2.6);
          break;
      }
    }

    if (burst.left === 0) {
      if (live === 0) unmount();
      return DONE;
    }
    bursts.set(id, burst);
    if (!raf) {
      lastTime = 0;
      raf = requestAnimationFrame(frame);
    }
    return {
      done,
      stop() {
        if (!bursts.has(id)) return;
        for (const p of pieces) if (p.burst === id) release(p);
        if (live <= 0) unmount();
      },
    };
  } catch {
    return DONE;
  }
}

/** Remove every running celebration immediately (e.g. when leaving a screen). */
export function clearCelebrations(): void {
  try {
    const pending = [...bursts.values()];
    bursts.clear();
    unmount();
    for (const b of pending) b.resolve();
  } catch {
    /* nothing to clear */
  }
}
