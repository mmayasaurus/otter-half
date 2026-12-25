// The arcade otter: a small, flat, friendly otter for use inside game canvases, drawn in a 100 x 100 design
// box (origin at the centre) in three views and nine poses. It takes only colours from the member's look and
// is deliberately simpler than the Cove's otter art. Sprites are cached unrotated and unflipped; flip and
// rotation happen at blit time. The otter has no hit box — features define their own collision shapes.

import type { Member } from '@/core/sdk';
import { darken, lighten, mix, parseHex } from './palette';
import { getSprite, spriteSizeFor, type Ctx2D } from './sprites';

export type OtterPose = 'float' | 'swim' | 'dive' | 'leap' | 'aim' | 'bat' | 'cheer' | 'ouch' | 'sleep';

export interface OtterColors {
  body: string;
  /** The scarf. */
  accent: string;
  /** Default: `body` mixed 45% toward cream. */
  belly?: string;
}

/** Neutral palette for a bot or helper otter: grey fur, yellow scarf, clearly neither partner. */
export const BOT_OTTER_COLORS: OtterColors = Object.freeze({ body: '#8A8F98', belly: '#D9DCE0', accent: '#F7D94C' });

/** { body: member.otter.fur, belly: member.otter.belly, accent: member.color } */
export function otterColors(member: Member): OtterColors {
  return { body: member.otter.fur, belly: member.otter.belly, accent: member.color };
}

const TAU = Math.PI * 2;
const INK = '#2B2118';
const NOSE = '#3A2A22';
const CREAM = '#FFF3DC';
const RIM = 1.5;

interface Paint {
  body: string;
  belly: string;
  accent: string;
  accentDark: string;
  rim: string;
  /** The far arm and foot. */
  far: string;
  /** A paler patch behind the eyes of very dark fur, or null. */
  eyePatch: string | null;
}

/** WCAG-style relative luminance of a hex colour. */
function luminance(color: string): number {
  const c = parseHex(color);
  if (!c) return 0.5;
  const f = (v: number) => (v / 255 <= 0.04045 ? v / 255 / 12.92 : Math.pow((v / 255 + 0.055) / 1.055, 2.4));
  return 0.2126 * f(c[0]) + 0.7152 * f(c[1]) + 0.0722 * f(c[2]);
}

function makePaint(colors: OtterColors): Paint {
  const body = parseHex(colors.body) ? colors.body : BOT_OTTER_COLORS.body;
  const belly = colors.belly && parseHex(colors.belly) ? colors.belly : mix(body, CREAM, 0.45);
  const accent = parseHex(colors.accent) ? colors.accent : BOT_OTTER_COLORS.accent;
  // Very dark fur gets a light rim instead, or it would vanish into the night water.
  const lum = luminance(body);
  const rim = lum < 0.035 ? lighten(body, 0.4) : darken(body, 0.3);
  return { body, belly, accent, accentDark: darken(accent, 0.28), rim, far: darken(body, 0.12), eyePatch: lum < 0.07 ? lighten(body, 0.34) : null };
}

// ---------- path helpers (design units) ----------

type Trace = (ctx: Ctx2D) => void;

const circle = (cx: number, cy: number, r: number): Trace => (ctx) => {
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, TAU);
};
const oval = (cx: number, cy: number, rx: number, ry: number, rot = 0): Trace => (ctx) => {
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, rot, 0, TAU);
};
/** A limb from a to b, `ra` thick at the start and `rb` at the end (radii). */
const limb = (ax: number, ay: number, bx: number, by: number, ra: number, rb = ra): Trace => (ctx) => {
  const a = Math.atan2(by - ay, bx - ax);
  ctx.beginPath();
  ctx.arc(ax, ay, ra, a + Math.PI / 2, a - Math.PI / 2);
  ctx.arc(bx, by, rb, a - Math.PI / 2, a + Math.PI / 2);
  ctx.closePath();
};
const poly = (d: (ctx: Ctx2D) => void): Trace => (ctx) => {
  ctx.beginPath();
  d(ctx);
  ctx.closePath();
};

/** Outline every part first and fill them all afterwards, so overlapping parts read as one silhouette. */
function group(ctx: Ctx2D, rim: string, parts: ReadonlyArray<readonly [Trace, string]>): void {
  ctx.strokeStyle = rim;
  ctx.lineWidth = RIM * 2;
  ctx.lineJoin = 'round';
  for (const [trace] of parts) {
    trace(ctx);
    ctx.stroke();
  }
  for (const [trace, color] of parts) {
    trace(ctx);
    ctx.fillStyle = color;
    ctx.fill();
  }
}

function fill(ctx: Ctx2D, trace: Trace, color: string): void {
  trace(ctx);
  ctx.fillStyle = color;
  ctx.fill();
}

function stroke(ctx: Ctx2D, color: string, width: number, draw: (ctx: Ctx2D) => void): void {
  ctx.strokeStyle = color;
  ctx.lineWidth = width;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  draw(ctx);
  ctx.stroke();
}

function at(ctx: Ctx2D, x: number, y: number, rot: number, scale: number, draw: () => void): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale(scale, scale);
  draw();
  ctx.restore();
}

// ---------- faces ----------

type Eyes = 'open' | 'closed' | 'happy' | 'focus' | 'brow' | 'squeeze';
type Mouth = 'smile' | 'grin' | 'flat' | 'wobble';

function eye(ctx: Ctx2D, x: number, y: number, kind: Eyes, side: -1 | 1): void {
  switch (kind) {
    case 'closed':
      stroke(ctx, INK, 1.7, (c) => c.arc(x, y - 1, 2.8, 0.25, Math.PI - 0.25));
      return;
    case 'happy':
      stroke(ctx, INK, 1.9, (c) => c.arc(x, y + 1.4, 3, Math.PI + 0.2, TAU - 0.2));
      return;
    case 'squeeze': // '>' on the left, '<' on the right
      stroke(ctx, INK, 1.9, (c) => {
        c.moveTo(x + side * 2.6, y - 2.6);
        c.lineTo(x - side * 1.8, y);
        c.lineTo(x + side * 2.6, y + 2.6);
      });
      return;
    default:
      break;
  }
  fill(ctx, circle(x, y, 2.6), INK);
  fill(ctx, circle(x + 0.9, y - 0.9, 0.9), '#FFFFFF');
  if (kind === 'focus') stroke(ctx, INK, 1.6, (c) => { c.moveTo(x - 3.3, y - 2.7); c.lineTo(x + 3.3, y - 2.7); });
  if (kind === 'brow') stroke(ctx, INK, 1.7, (c) => { c.moveTo(x - side * 3, y - 3.4); c.lineTo(x + side * 3, y - 5.4); });
}

/** Short whiskers fanning out from (x, y); `dir` is 1 for the right cheek, -1 for the left. */
function whiskers(ctx: Ctx2D, x: number, y: number, dir: -1 | 1, color: string): void {
  stroke(ctx, color, 1, (c) => {
    c.moveTo(x, y - 1.2); c.lineTo(x + dir * 7.5, y - 3);
    c.moveTo(x + dir * 0.4, y + 1.2); c.lineTo(x + dir * 7.8, y + 1.6);
    c.moveTo(x, y + 3.4); c.lineTo(x + dir * 6.6, y + 6);
  });
}

/** A face-on head centred on (0, 0): wide and flat on top, tiny low ears, a broad pale muzzle. */
function frontHead(ctx: Ctx2D, p: Paint, eyes: Eyes, mouth: Mouth, earsForward = false): void {
  const ex = earsForward ? 14.2 : 15.4;
  const ey = earsForward ? -10.6 : -8.6;
  const head = poly((c) => {
    c.moveTo(0, -14.5);
    c.bezierCurveTo(10, -14.5, 17, -9.5, 18.6, -1);
    c.bezierCurveTo(20.6, 8, 14, 16, 0, 16);
    c.bezierCurveTo(-14, 16, -20.6, 8, -18.6, -1);
    c.bezierCurveTo(-17, -9.5, -10, -14.5, 0, -14.5);
  });
  group(ctx, p.rim, [[circle(-ex, ey, 3.7), p.body], [circle(ex, ey, 3.7), p.body], [head, p.body]]);
  fill(ctx, circle(-ex - 0.5, ey - 0.4, 1.7), p.belly);
  fill(ctx, circle(ex + 0.5, ey - 0.4, 1.7), p.belly);

  // The pale lower face runs from cheek to cheek and up between the eyes.
  ctx.save();
  head(ctx);
  ctx.clip();
  fill(ctx, oval(0, 11.5, 17.5, 9.5), p.belly);
  fill(ctx, oval(0, 5, 9, 6), p.belly);
  ctx.restore();

  if (p.eyePatch) for (const s of [-1, 1]) fill(ctx, oval(s * 9, -2.6, 5, 4.7), p.eyePatch);
  eye(ctx, -9, -2.6, eyes, -1);
  eye(ctx, 9, -2.6, eyes, 1);
  if (mouth === 'grin') {
    fill(ctx, poly((c) => { c.moveTo(-4.4, 7.4); c.quadraticCurveTo(0, 8.6, 4.4, 7.4); c.quadraticCurveTo(3.6, 13.4, 0, 13.4); c.quadraticCurveTo(-3.6, 13.4, -4.4, 7.4); }), '#8C2F36');
    fill(ctx, oval(0, 11.8, 2, 1.2), '#F2959B');
  } else if (mouth === 'smile') {
    stroke(ctx, INK, 1.3, (c) => {
      c.moveTo(-4.6, 8); c.quadraticCurveTo(-2.2, 11, 0, 8);
      c.quadraticCurveTo(2.2, 11, 4.6, 8);
    });
  } else if (mouth === 'flat') {
    stroke(ctx, INK, 1.4, (c) => { c.moveTo(-3, 9.8); c.lineTo(3, 9.8); });
  } else {
    stroke(ctx, INK, 1.5, (c) => {
      c.moveTo(-4.8, 11); c.quadraticCurveTo(-3.2, 8.2, -1.6, 10.6);
      c.quadraticCurveTo(0, 13, 1.6, 10.6); c.quadraticCurveTo(3.2, 8.2, 4.8, 11);
    });
  }
  fill(ctx, poly((c) => { c.moveTo(-4.2, 2.6); c.quadraticCurveTo(0, 0.4, 4.2, 2.6); c.quadraticCurveTo(3.4, 6, 0, 7); c.quadraticCurveTo(-3.4, 6, -4.2, 2.6); }), NOSE);
  whiskers(ctx, -11, 7, -1, INK);
  whiskers(ctx, 11, 7, 1, INK);
}

/** A side-on head centred on (0, 0), facing right: long and low, with a blunt muzzle. */
function sideHead(ctx: Ctx2D, p: Paint, eyes: Eyes): void {
  const head = poly((c) => {
    c.moveTo(-15, 1);
    c.bezierCurveTo(-15, -9, -7, -13, 1, -12.5);
    c.bezierCurveTo(9, -12, 13, -7, 17, -4);
    c.bezierCurveTo(20.5, -1, 20, 7, 14, 9.5);
    c.bezierCurveTo(6, 13, -15, 14, -15, 1);
  });
  group(ctx, p.rim, [[head, p.body]]);
  ctx.save();
  head(ctx);
  ctx.clip();
  fill(ctx, oval(10, 7.5, 15, 8), p.belly);
  ctx.restore();
  group(ctx, p.rim, [[circle(-7.5, -6, 3.5), p.body]]);
  fill(ctx, circle(-7.2, -5.6, 1.6), p.belly);
  if (p.eyePatch) fill(ctx, oval(4.6, -4.6, 5, 4.7), p.eyePatch);
  eye(ctx, 4.6, -4.6, eyes, 1);
  fill(ctx, oval(17, -1.4, 3.2, 2.5, 0.5), NOSE);
  stroke(ctx, INK, 1.3, (c) => { c.moveTo(17, 3); c.quadraticCurveTo(12.6, 7.4, 8.4, 5); });
  whiskers(ctx, 10, 2.6, -1, INK);
}

// ---------- extras ----------

function star(ctx: Ctx2D, x: number, y: number, r: number, points: number, inner: number, color: string, edge: string): void {
  const trace = poly((c) => {
    for (let i = 0; i < points * 2; i++) {
      const a = -Math.PI / 2 + (i * Math.PI) / points;
      const q = i % 2 === 0 ? r : r * inner;
      if (i === 0) c.moveTo(x + q * Math.cos(a), y + q * Math.sin(a));
      else c.lineTo(x + q * Math.cos(a), y + q * Math.sin(a));
    }
  });
  trace(ctx);
  ctx.lineJoin = 'round';
  ctx.lineWidth = 2;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.fillStyle = color;
  ctx.fill();
}

function bubble(ctx: Ctx2D, x: number, y: number, r: number): void {
  fill(ctx, circle(x, y, r), 'rgba(235, 250, 252, 0.75)');
  stroke(ctx, 'rgba(60, 130, 150, 0.8)', 1.1, (c) => c.arc(x, y, r, 0, TAU));
  fill(ctx, circle(x - r * 0.35, y - r * 0.35, r * 0.28), '#FFFFFF');
}

function drop(ctx: Ctx2D, x: number, y: number, r: number, rot: number): void {
  at(ctx, x, y, rot, 1, () => {
    const trace = poly((c) => {
      c.moveTo(0, -r * 1.9);
      c.quadraticCurveTo(r * 1.2, -r * 0.2, r, r * 0.3);
      c.arc(0, r * 0.3, r, 0, Math.PI);
      c.quadraticCurveTo(-r * 1.2, -r * 0.2, 0, -r * 1.9);
    });
    trace(ctx);
    ctx.strokeStyle = '#2F88A0';
    ctx.lineWidth = 1.6;
    ctx.stroke();
    ctx.fillStyle = '#BFE9F0';
    ctx.fill();
  });
}

// ---------- the three views ----------

/** Side view, facing right, centred roughly on the body. */
function sideOtter(ctx: Ctx2D, p: Paint, o: { arms: 'forward' | 'back' | 'tucked'; tail: number; eyes: Eyes }): void {
  const tail: Trace = (c) => {
    c.save();
    c.translate(-23, 3);
    c.rotate(o.tail);
    c.beginPath();
    c.moveTo(3, -6.5);
    c.quadraticCurveTo(-14, -6, -28, -3);
    c.quadraticCurveTo(-33, 0, -28, 3);
    c.quadraticCurveTo(-14, 6, 3, 6.5);
    c.closePath();
    c.restore();
  };
  const body: Trace = poly((c) => {
    c.moveTo(-29, 3);
    c.bezierCurveTo(-29, -9, -13, -13, 2, -12);
    c.bezierCurveTo(16, -11.5, 29, -9, 29, 1);
    c.bezierCurveTo(29, 11, 16, 15, 0, 15);
    c.bezierCurveTo(-15, 15, -29, 13, -29, 3);
  });
  const arm = (dx: number, dy: number): Trace =>
    o.arms === 'forward' ? limb(15 + dx, 8 + dy, 35 + dx, 15 + dy, 4, 3.4)
    : o.arms === 'back' ? limb(13 + dx, 8 + dy, -4 + dx, 20 + dy, 4, 3.4)
    : limb(14 + dx, 8 + dy, 1 + dx, 12 + dy, 3.8, 3.4);
  const kick = o.arms === 'back' ? 0.35 : -0.1;

  group(ctx, p.rim, [[arm(4, 1), p.far], [oval(-26, 11, 8.5, 4, 0.5 - kick), p.far]]);
  group(ctx, p.rim, [[tail, p.body], [body, p.body]]);
  ctx.save();
  body(ctx);
  ctx.clip();
  fill(ctx, oval(4, 14, 25, 8.5), p.belly);
  ctx.restore();
  group(ctx, p.rim, [[oval(-22, 14, 9, 4.2, 0.75 + kick), p.body]]);

  // Scarf: a band round the neck with its tail streaming back.
  const scarfTail: Trace = poly((c) => {
    c.moveTo(19, -11);
    c.quadraticCurveTo(10, -19, 1, -17.5);
    c.quadraticCurveTo(5, -14, 4.5, -10.5);
    c.quadraticCurveTo(12, -10.5, 19, -5);
  });
  group(ctx, p.accentDark, [[scarfTail, p.accent], [limb(19.5, -10.5, 23.5, 11, 3.8), p.accent]]);
  at(ctx, 33, -7, 0, 1, () => sideHead(ctx, p, o.eyes));
  group(ctx, p.rim, [[arm(0, 0), p.body]]);
}

/** Back-float: lying in the water, head at the left, belly up. */
function backOtter(ctx: Ctx2D, p: Paint, o: { stretched: boolean; eyes: Eyes; mouth: Mouth; breath: number }): void {
  const s = o.stretched;
  const tail: Trace = poly((c) => {
    c.moveTo(24, 3);
    c.quadraticCurveTo(s ? 40 : 38, s ? 5 : 8, s ? 46 : 44, s ? 8 : 15);
    c.quadraticCurveTo(s ? 47 : 47, s ? 13 : 19, s ? 42 : 40, s ? 13 : 20);
    c.quadraticCurveTo(30, 17, 20, 14);
  });
  const body: Trace = poly((c) => {
    const l = s ? -16 : -24;
    c.moveTo(l, 6);
    c.bezierCurveTo(l, -7, -6, -8, 8, -7.5);
    c.bezierCurveTo(24, -7, 34, -2, 34, 6);
    c.bezierCurveTo(34, 16, 22, 20, 6, 20);
    c.bezierCurveTo(-10, 20, l, 18, l, 6);
  });
  const swell = 1 + 0.06 * o.breath;
  const hx = s ? -13 : -26;
  const hy = s ? -4 : -6;

  // Stretched: both arms reach past the head, behind it.
  if (s) group(ctx, p.rim, [[limb(-8, -8, -43, -13, 4.6, 4.4), p.far], [limb(-6, 9, -43, 3, 4.8, 4.6), p.body]]);
  group(ctx, p.rim, [[tail, p.body], [body, p.body]]);
  ctx.save();
  body(ctx);
  ctx.clip();
  fill(ctx, oval(8, 4.5, 21 * swell, 10 * swell), p.belly);
  ctx.restore();
  if (s) {
    group(ctx, p.rim, [[oval(39, -1.5, 7.5, 3.6, -0.08), p.body], [oval(38, 5.5, 7.5, 3.6, 0.1), p.body]]);
  } else {
    group(ctx, p.rim, [[oval(33, -7, 4, 7.5, 0.35), p.body], [oval(39, -1, 4, 7.5, 0.7), p.body]]);
    fill(ctx, oval(33, -7.6, 1.9, 4.2, 0.35), p.belly);
    fill(ctx, oval(39, -1.6, 1.9, 4.2, 0.7), p.belly);
  }

  // Scarf, then the head resting on it.
  const nx = hx + 15;
  group(ctx, p.accentDark, [
    [poly((c) => { c.moveTo(nx + 1, 9); c.lineTo(nx + 12, 21); c.lineTo(nx + 3, 23.5); c.lineTo(nx - 5, 13); }), p.accent],
    [limb(nx + 1, -7, nx - 1, 13, 3.9), p.accent],
  ]);
  at(ctx, hx, hy, s ? -0.12 : -0.2, 1, () => frontHead(ctx, p, o.eyes, o.mouth));

  if (!s) {
    // Paws folded on the chest.
    group(ctx, p.rim, [[limb(4, 17, 6, 7.5, 4, 3.7), p.body], [limb(-1, -5, 0, 3.5, 4, 3.7), p.body]]);
  }
}

/** Front view: upright from the waist, rising out of a pale ripple. */
function frontOtter(ctx: Ctx2D, p: Paint, o: { arms: 'up' | 'chin' | 'head'; eyes: Eyes; mouth: Mouth; swing: number }): void {
  const hy = o.arms === 'up' ? -8 : -13;
  // Water behind the body.
  fill(ctx, oval(0, 38, 38, 9.5), 'rgba(222, 244, 245, 0.92)');
  stroke(ctx, 'rgba(86, 160, 176, 0.75)', 1.3, (c) => c.ellipse(0, 38, 38, 9.5, 0, 0, TAU));

  const torso: Trace = poly((c) => {
    c.moveTo(-13, hy + 14);
    c.bezierCurveTo(-19, 18, -20.5, 30, -20, 38);
    c.quadraticCurveTo(0, 46, 20, 38);
    c.bezierCurveTo(20.5, 30, 19, 18, 13, hy + 14);
  });

  if (o.arms === 'up') {
    const arm = (side: -1 | 1): Trace => {
      const a = -Math.PI / 2 + side * (0.5 + o.swing);
      return limb(side * 13, 14, side * 13 + Math.cos(a) * 43, 14 + Math.sin(a) * 43, 4.8, 4.4);
    };
    group(ctx, p.rim, [[arm(-1), p.body], [arm(1), p.body]]);
  }
  group(ctx, p.rim, [[torso, p.body]]);
  ctx.save();
  torso(ctx);
  ctx.clip();
  fill(ctx, oval(0, 33, 12.5, 19), p.belly);
  ctx.restore();

  group(ctx, p.accentDark, [
    [poly((c) => { c.moveTo(5, hy + 17); c.lineTo(12.5, hy + 31); c.lineTo(4, hy + 32.5); c.lineTo(0, hy + 19); }), p.accent],
    [limb(-12, hy + 16, 12, hy + 16, 4), p.accent],
  ]);
  if (o.arms === 'head') {
    // Elbows out behind the cheeks; the paws come over the brow after the head.
    group(ctx, p.rim, [[limb(-15, 15, -26, 0, 4.6, 4.2), p.body], [limb(15, 15, 26, 0, 4.6, 4.2), p.body]]);
  }
  at(ctx, 0, hy, 0, 1, () => frontHead(ctx, p, o.eyes, o.mouth, o.arms === 'chin'));

  if (o.arms === 'head') {
    group(ctx, p.rim, [[limb(-26, 0, -9, -28, 4.2, 4.6), p.body], [limb(26, 0, 9, -28, 4.2, 4.6), p.body]]);
  } else if (o.arms === 'chin') {
    // Both paws hold up a shell cup, just under the chin.
    group(ctx, '#9A5B45', [[poly((c) => { c.moveTo(-10, 8); c.quadraticCurveTo(0, 4.5, 10, 8); c.quadraticCurveTo(9, 20, 0, 21); c.quadraticCurveTo(-9, 20, -10, 8); }), '#F6B79A']]);
    stroke(ctx, '#C97F63', 1.2, (c) => { for (const k of [-5, 0, 5]) { c.moveTo(k * 0.4, 19); c.lineTo(k * 1.2, 8.5); } });
    group(ctx, p.rim, [[limb(-17, 26, -10, 14, 4.8, 4.4), p.body], [limb(17, 26, 10, 14, 4.8, 4.4), p.body]]);
  }

  // Water in front of the waist.
  fill(ctx, poly((c) => { c.moveTo(-26, 39); c.quadraticCurveTo(-13, 34.5, 0, 38); c.quadraticCurveTo(13, 41, 26, 37); c.quadraticCurveTo(20, 47, 0, 47.4); c.quadraticCurveTo(-20, 47, -26, 39); }), 'rgba(222, 244, 245, 0.96)');
  stroke(ctx, 'rgba(86, 160, 176, 0.75)', 1.3, (c) => { c.moveTo(-26, 39); c.quadraticCurveTo(-13, 34.5, 0, 38); c.quadraticCurveTo(13, 41, 26, 37); });
}

// ---------- poses ----------

function paintOtter(ctx: Ctx2D, S: number, p: Paint, pose: OtterPose, frame: 0 | 1, breath: number): void {
  ctx.translate(S / 2, S / 2);
  ctx.scale(S / 100, S / 100);
  switch (pose) {
    case 'float':
      at(ctx, 0, 2, 0, 1, () => backOtter(ctx, p, { stretched: false, eyes: 'open', mouth: 'smile', breath }));
      break;
    case 'sleep':
      at(ctx, 0, 6, 0, 1, () => backOtter(ctx, p, { stretched: false, eyes: 'closed', mouth: 'smile', breath }));
      bubble(ctx, -1, -28, 9);
      stroke(ctx, '#2C6F86', 2, (c) => { c.moveTo(-3.8, -31.4); c.lineTo(1.8, -31.4); c.lineTo(-3.8, -24.8); c.lineTo(1.8, -24.8); });
      bubble(ctx, -8.5, -17.5, 2.2);
      break;
    case 'bat':
      backOtter(ctx, p, { stretched: true, eyes: 'brow', mouth: 'flat', breath: 0 });
      break;
    case 'swim':
      at(ctx, 2, 1, frame === 1 ? 0.03 : -0.03, 0.88, () =>
        sideOtter(ctx, p, { arms: frame === 1 ? 'back' : 'forward', tail: frame === 1 ? -0.26 : 0.06, eyes: 'open' }));
      break;
    case 'dive':
      bubble(ctx, -14, -35, 4.2);
      bubble(ctx, -3, -42, 2.8);
      at(ctx, 1, 4, 0.61, 0.86, () => sideOtter(ctx, p, { arms: 'tucked', tail: 0.42, eyes: 'open' }));
      break;
    case 'leap':
      at(ctx, 1, -3, -0.61, 0.86, () => sideOtter(ctx, p, { arms: 'forward', tail: -0.3, eyes: 'happy' }));
      drop(ctx, -13, 38, 3.4, 0.3);
      drop(ctx, -24, 42, 2.6, 0.5);
      drop(ctx, -40, 41, 3, 0.2);
      break;
    case 'aim':
      frontOtter(ctx, p, { arms: 'chin', eyes: 'focus', mouth: 'smile', swing: 0 });
      break;
    case 'cheer':
      frontOtter(ctx, p, { arms: 'up', eyes: 'happy', mouth: 'grin', swing: frame === 1 ? 0.14 : -0.14 });
      star(ctx, -40, -10, 5, 4, 0.36, '#FFE08A', '#B98600');
      star(ctx, 40, -2, 4, 4, 0.36, '#FFE08A', '#B98600');
      break;
    case 'ouch':
      frontOtter(ctx, p, { arms: 'head', eyes: 'squeeze', mouth: 'wobble', swing: 0 });
      star(ctx, 32, -32, 7, 5, 0.46, '#FFD24A', '#B07A00');
      break;
  }
}

const TWO_FRAMES: Readonly<Partial<Record<OtterPose, true>>> = { swim: true, cheer: true };
const BREATHES: Readonly<Partial<Record<OtterPose, true>>> = { float: true, sleep: true };
/** Breath is quantised to this many steps so a breathing otter reuses a handful of sprites. */
const BREATH_STEPS = 6;

/**
 * Draw the arcade otter CENTRED on (x, y) in a `size x size` box. `flip` mirrors it horizontally, `rotation`
 * (radians) turns it about the centre after the flip, `frame` picks the animation frame (ignored by
 * one-frame poses) and `breath` (0..1) swells the belly of `float` and `sleep`.
 */
export function drawArcadeOtter(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  pose: OtterPose,
  colors: OtterColors,
  opts?: { flip?: boolean; alpha?: number; frame?: 0 | 1; breath?: number; rotation?: number },
): void {
  if (!(size > 0)) return;
  const alpha = opts?.alpha ?? 1;
  if (!(alpha > 0)) return;
  const frame: 0 | 1 = TWO_FRAMES[pose] && opts?.frame === 1 ? 1 : 0;
  const rawBreath = opts?.breath ?? 0;
  const breath = BREATHES[pose] && rawBreath > 0 ? Math.round(Math.min(1, rawBreath) * BREATH_STEPS) : 0;
  const d = spriteSizeFor(ctx, size);
  const image = getSprite(
    `otter|${pose}|${frame}|${breath}|${colors.body}|${colors.belly ?? ''}|${colors.accent}|${d}`, d, d,
    (c, S) => paintOtter(c, S, makePaint(colors), pose, frame, breath / BREATH_STEPS),
  );
  const flip = opts?.flip === true;
  const rotation = opts?.rotation ?? 0;
  if (!flip && rotation === 0 && alpha >= 1) {
    ctx.drawImage(image, x - size / 2, y - size / 2, size, size);
    return;
  }
  ctx.save();
  if (alpha < 1) ctx.globalAlpha *= alpha;
  ctx.translate(x, y);
  if (rotation !== 0) ctx.rotate(rotation);
  if (flip) ctx.scale(-1, 1);
  ctx.drawImage(image, -size / 2, -size / 2, size, size);
  ctx.restore();
}
