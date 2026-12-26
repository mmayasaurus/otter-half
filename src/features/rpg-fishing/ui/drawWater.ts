// Paints the water, the line and the gauge. It only looks at the game; nothing here decides anything, and nothing here is made anew per frame.
import { clamp, ease, lerp } from '@/core/gamekit';
import type { Id } from '@/kits/rpg-engine';
import { AMBER, INK, NIGHT_SEA, PAPER } from '@/kits/rpg-art-world';
import { STATUS_ZONES } from '../content/zones';
import { entryOf } from '../content';
import type { Bucket } from '../model';
import type { Game } from '../logic/phases';
import { CAST, REEL, WAIT } from '../logic/tuning';
import { BODY, TAIL } from './fishShapes';
import { depth, friendTarget, targetOf, type HeroPose, type Point, type Scene } from './scene';

/** Near the shore, and close to the jetty. The rest of the place's colors come from its backdrop. */
const SEA: Record<string, readonly [string, string]> = {
  'pebble-harbor': ['#7DBDB3', '#2C7C83'], 'greenhush': ['#5E9A78', '#1D4F4B'], 'the-mutterings': ['#6F7A97', '#2F3A56'],
};
/** The hour lies over the picture as one thin color. */
export const TINT: Record<Bucket, readonly [string, number]> = { early: ['#F6B7A0', 0.18], day: ['#FFFFFF', 0], dusk: ['#E0733A', 0.2], night: ['#14233F', 0.42] };
const RED = '#CE4A32';
const WOOD = '#B58A5C';
const WOOD_DARK = '#8A6440';

export interface Ring { x: number; y: number; t: number; big: number }
/** Everything the painter needs beside the game itself. One object for the whole visit. */
export interface View {
  scene: Scene; regionId: Id; bucket: Bucket; dark: boolean; calm: boolean;
  /** Two sizes of print, whole `font` strings. */
  small: string; word: string;
  /** Seconds the picture has been moving. It stands still when the picture does. */
  time: number; pose: HeroPose;
  rings: Ring[]; hop: number;
  friend: boolean; friendUp: number;
  sea: CanvasGradient | null; seaKey: string;
}
export function createView(scene: Scene, regionId: Id): View {
  return {
    scene, regionId, bucket: 'day', dark: false, calm: false, small: '700 14px sans-serif', word: '800 15px sans-serif', time: 0, pose: 'sit', rings: Array.from({ length: 10 }, () => ({ x: 0, y: 0, t: 9, big: 1 })),
    hop: 9, friend: false, friendUp: 0, sea: null, seaKey: '',
  };
}
export function ring(v: View, x: number, y: number, big = 1): void {
  let oldest = v.rings[0]!;
  for (const r of v.rings) if (r.t > oldest.t) oldest = r;
  oldest.x = x; oldest.y = y; oldest.t = 0; oldest.big = big;
}
export function moveView(v: View, dt: number): void {
  v.time += dt;
  v.hop += dt;
  for (let i = 0; i < v.rings.length; i++) v.rings[i]!.t += dt;
}

const RIPPLES = Array.from({ length: 26 }, (_, i) => ({ x: (i * 137.5) % 400, y: ((i * 61.8) % 100) / 100, w: 10 + ((i * 29) % 18), slow: i % 2 }));
const shadows = new Map<Id, { body: Path2D; tail: Path2D | null; root: readonly [number, number]; lamp: boolean }>();
function shadowOf(id: Id): NonNullable<ReturnType<typeof shadows.get>> {
  let s = shadows.get(id);
  if (!s) {
    const e = entryOf(id);
    const art = e?.kind === 'fish' ? e.def.art : null;
    const b = BODY[art?.body ?? 'round'];
    s = { body: new Path2D(b.d), tail: art && art.tail !== 'none' ? new Path2D(TAIL[art.tail]) : null, root: b.root, lamp: art?.mark === 'lamp' };
    shadows.set(id, s);
  }
  return s;
}

const at: Point = { x: 0, y: 0 };
const tip: Point = { x: 0, y: 0 };
const end: Point = { x: 0, y: 0 };
const mate: Point = { x: 0, y: 0 };
/** Where the line ends right now; also asked for by whoever makes splashes. */
export function lineEnd(g: Game, v: View, out: Point): void {
  const s = v.scene;
  targetOf(s, g.d, out);
  if (g.reel && (g.phase === 'reeling' || g.phase === 'landed')) {
    const p = g.phase === 'landed' ? 1 : g.reel.P / 100;
    const bx = out.x;
    const by = out.y;
    targetOf(s, 0, out);
    out.x = lerp(bx, out.x, p) + (g.reel.B - 50) * 0.8 * (s.right ? 1 : -1);
    out.y = lerp(by, out.y + 6, p * 0.9);
  }
}

function water(ctx: CanvasRenderingContext2D, v: View, still: boolean): void {
  const { shore, H } = v.scene;
  const key = `${v.regionId} ${H}`;
  if (!v.sea || v.seaKey !== key) {
    const [far, near] = SEA[v.regionId] ?? SEA['pebble-harbor']!;
    v.sea = ctx.createLinearGradient(0, shore, 0, H);
    v.sea.addColorStop(0, far);
    v.sea.addColorStop(1, near);
    v.seaKey = key;
  }
  ctx.fillStyle = v.sea;
  ctx.beginPath();
  ctx.moveTo(0, H);
  ctx.lineTo(0, shore);
  const roll = v.calm ? 0 : Math.sin(v.time * 0.8) * 1.2;
  for (let x = 0; x < 360; x += 40) ctx.quadraticCurveTo(x + 20, shore + (x % 80 ? -3 : 3) + roll, x + 40, shore);
  ctx.lineTo(360, H);
  ctx.fill();
  ctx.strokeStyle = PAPER;
  ctx.globalAlpha = 0.55;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, shore);
  for (let x = 0; x < 360; x += 40) ctx.quadraticCurveTo(x + 20, shore + (x % 80 ? -3 : 3) + roll, x + 40, shore);
  ctx.stroke();

  const t = v.calm || still ? v.time * 0.0001 : v.time;
  ctx.lineCap = 'round';
  for (let band = 0; band < 2; band++) {
    ctx.globalAlpha = band ? 0.3 : 0.18;
    ctx.beginPath();
    for (const r of RIPPLES) {
      if (r.slow !== band) continue;
      const y = shore + 14 + r.y * r.y * (H - shore - 20);
      const k = 0.6 + r.y;
      const x = ((r.x + t * (band ? 7 : 12) * k) % 420) - 30;
      ctx.moveTo(x, y);
      ctx.quadraticCurveTo(x + (r.w * k) / 2, y - 3 * k, x + r.w * k, y);
    }
    ctx.lineWidth = band ? 2 : 2.6;
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
  const [color, alpha] = TINT[v.bucket];
  if (alpha > 0) { ctx.globalAlpha = alpha; ctx.fillStyle = color; ctx.fillRect(0, shore, 360, H - shore); }
  if (v.dark) { ctx.globalAlpha = 0.24; ctx.fillStyle = NIGHT_SEA; ctx.fillRect(0, shore, 360, H - shore); }
  ctx.globalAlpha = 1;
}

function ringsOf(ctx: CanvasRenderingContext2D, v: View): void {
  ctx.strokeStyle = PAPER;
  ctx.lineWidth = 2;
  for (const r of v.rings) {
    if (r.t > 1.1) continue;
    const p = r.t / 1.1;
    ctx.globalAlpha = (1 - p) * 0.8;
    ctx.beginPath();
    ctx.ellipse(r.x, r.y, 6 + 26 * p * r.big, 2.4 + 10 * p * r.big, 0, 0, Math.PI * 2);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function fishShadow(ctx: CanvasRenderingContext2D, id: Id, x: number, y: number, size: number, alpha: number, left: boolean, sway: number): void {
  const s = shadowOf(id);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(left ? -size : size, size * 0.8);
  ctx.rotate(sway);
  // the mouth is where the hook is
  ctx.translate(-104, -38);
  ctx.globalAlpha = alpha;
  ctx.fillStyle = '#0E2A38';
  ctx.fill(s.body);
  if (s.tail) { ctx.save(); ctx.translate(s.root[0], s.root[1]); ctx.rotate(sway * 3); ctx.fill(s.tail); ctx.restore(); }
  if (s.lamp) { ctx.globalAlpha = Math.min(1, alpha * 2); ctx.fillStyle = AMBER; ctx.beginPath(); ctx.arc(104, 22, 7, 0, Math.PI * 2); ctx.fill(); }
  ctx.restore();
}

function bobber(ctx: CanvasRenderingContext2D, x: number, y: number, k: number, color: string, sunk: number): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(k, k);
  ctx.globalAlpha = 1 - sunk * 0.55;
  ctx.lineWidth = 1.8;
  ctx.strokeStyle = INK;
  ctx.fillStyle = PAPER;
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = color;
  ctx.beginPath(); ctx.arc(0, 0, 8, Math.PI, 0); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.arc(0, 0, 8, 0, Math.PI * 2); ctx.moveTo(-8, 0); ctx.lineTo(8, 0); ctx.moveTo(0, -8); ctx.lineTo(0, -15); ctx.stroke();
  ctx.fillStyle = INK;
  ctx.beginPath(); ctx.arc(0, -15, 1.8, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** The line from the rod to the water: `sag` pulls its middle down. Ten beads along it are the way home. */
function line(ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, sag: number, shiver: number, beads: number): void {
  const cx = (x0 + x1) / 2 + shiver;
  const cy = (y0 + y1) / 2 + sag;
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.quadraticCurveTo(cx, cy, x1, y1);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.globalAlpha = 0.45; ctx.lineWidth = 3.4; ctx.stroke();
  ctx.strokeStyle = PAPER; ctx.globalAlpha = 1; ctx.lineWidth = 1.8; ctx.stroke();
  if (beads < 0) return;
  ctx.strokeStyle = INK;
  ctx.lineWidth = 1.6;
  for (let i = 0; i < 10; i++) {
    // the first ones to fill are down by the fish
    const u = 0.94 - i * 0.096;
    const w = 1 - u;
    const x = w * w * x0 + 2 * w * u * cx + u * u * x1;
    const y = w * w * y0 + 2 * w * u * cy + u * u * y1;
    const full = beads >= i + 1;
    ctx.beginPath();
    ctx.arc(x, y, full ? 5 : 3.4, 0, Math.PI * 2);
    ctx.fillStyle = full ? AMBER : PAPER;
    ctx.fill();
    ctx.stroke();
  }
}

function rod(ctx: CanvasRenderingContext2D, hand: Point, bend: number, right: boolean, up: number): void {
  const m = right ? 1 : -1;
  tip.x = hand.x - m * (62 + bend * 20 - up * 30);
  tip.y = hand.y - 92 + bend * 34 - up * 16;
  const butt = 14;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(hand.x + m * butt * 0.6, hand.y + butt);
  ctx.quadraticCurveTo(hand.x - m * (24 + bend * 4), hand.y - 58 - bend * 16, tip.x, tip.y);
  ctx.strokeStyle = INK; ctx.lineWidth = 6; ctx.stroke();
  ctx.strokeStyle = '#D9A860'; ctx.lineWidth = 3; ctx.stroke();
  ctx.beginPath(); ctx.arc(hand.x + m * 2, hand.y + 5, 5, 0, Math.PI * 2);
  ctx.fillStyle = RED; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 1.8; ctx.stroke();
}

function jetty(ctx: CanvasRenderingContext2D, v: View): void {
  const { deck, H, right } = v.scene;
  ctx.save();
  if (!right) { ctx.translate(360, 0); ctx.scale(-1, 1); }
  ctx.lineJoin = 'round';
  ctx.strokeStyle = INK;
  ctx.lineWidth = 2.6;
  ctx.fillStyle = WOOD_DARK;
  for (let i = 0; i < 2; i++) { const x = i ? 318 : 206; ctx.beginPath(); ctx.rect(x, deck + 8, 15, H - deck); ctx.fill(); ctx.stroke(); }
  ctx.fillStyle = '#0E2A38'; ctx.globalAlpha = 0.18; ctx.fillRect(186, deck + 20, 174, 9); ctx.globalAlpha = 1;
  ctx.fillStyle = WOOD;
  ctx.beginPath(); ctx.roundRect(182, deck - 6, 198, 22, 5); ctx.fill(); ctx.stroke();
  ctx.lineWidth = 1.6; ctx.globalAlpha = 0.6;
  ctx.beginPath();
  for (let x = 222; x < 360; x += 32) { ctx.moveTo(x, deck - 5); ctx.lineTo(x - 3, deck + 15); }
  ctx.moveTo(184, deck + 5); ctx.lineTo(360, deck + 5);
  ctx.stroke(); ctx.globalAlpha = 1;
  // the bollard, with a turn of rope round it
  ctx.translate(-8, 0);
  ctx.lineWidth = 2.6;
  ctx.fillStyle = '#5A6872';
  ctx.beginPath(); ctx.roundRect(330, deck - 32, 24, 32, 4); ctx.fill(); ctx.stroke();
  ctx.beginPath(); ctx.roundRect(325, deck - 39, 34, 11, 5); ctx.fill(); ctx.stroke();
  ctx.strokeStyle = PAPER; ctx.lineWidth = 5;
  ctx.beginPath(); ctx.moveTo(331, deck - 14); ctx.quadraticCurveTo(342, deck - 9, 353, deck - 15); ctx.stroke();
  ctx.strokeStyle = WOOD_DARK; ctx.lineWidth = 1.4;
  ctx.beginPath(); ctx.moveTo(334, deck - 10); ctx.lineTo(338, deck - 15); ctx.moveTo(341, deck - 9); ctx.lineTo(345, deck - 14); ctx.moveTo(348, deck - 10); ctx.lineTo(352, deck - 15); ctx.stroke();
  ctx.restore();
}

function plate(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, align: 'left' | 'right', on: boolean): void {
  const w = text.length * 7.6 + 16;
  const left = align === 'left' ? x : x - w;
  ctx.beginPath(); ctx.roundRect(left, y - 12, w, 24, 9);
  ctx.fillStyle = on ? AMBER : PAPER; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = on ? 2.4 : 1.6; ctx.stroke();
  ctx.fillStyle = INK; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, left + w / 2, y + 1);
}

function aiming(ctx: CanvasRenderingContext2D, g: Game, v: View): void {
  const s = v.scene;
  ctx.strokeStyle = PAPER; ctx.lineWidth = 2; ctx.setLineDash(DASH);
  for (let i = 0; i < 2; i++) {
    targetOf(s, i ? CAST.middle : CAST.near, at);
    ctx.globalAlpha = 0.8;
    ctx.beginPath(); ctx.moveTo(0, at.y); ctx.lineTo(360, at.y); ctx.stroke();
  }
  ctx.setLineDash(SOLID); ctx.globalAlpha = 1;
  ctx.font = v.small;
  const zone = g.d < CAST.near ? 0 : g.d < CAST.middle ? 1 : 2;
  for (let i = 0; i < 3; i++) {
    targetOf(s, i === 0 ? CAST.near / 2 : i === 1 ? 50 : 83, at);
    plate(ctx, STATUS_ZONES[i]!, s.right ? 12 : 348, at.y, s.right ? 'left' : 'right', i === zone);
  }
  targetOf(s, g.d, at);
  ctx.fillStyle = PAPER; ctx.strokeStyle = INK; ctx.lineWidth = 1.2;
  for (let i = 1; i < 9; i++) {
    const u = i / 9;
    ctx.beginPath(); ctx.arc(lerp(tip.x, at.x, u), lerp(tip.y, at.y, u) - 190 * u * (1 - u), 2.6, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
  }
  ctx.strokeStyle = AMBER; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(at.x, at.y, 15, 6, 0, 0, Math.PI * 2); ctx.stroke();
}
const DASH = [7, 8];
const SOLID: number[] = [];

const WORDS = { tight: 'Tight', slack: 'Slack' } as const;
function gauge(ctx: CanvasRenderingContext2D, g: Game, v: View): void {
  const r = g.reel!;
  const { x, y, w, h } = v.scene.gauge;
  const yOf = (n: number): number => y + 8 + ((100 - n) / 100) * (h - 16);
  ctx.lineJoin = 'round';
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 16);
  ctx.fillStyle = PAPER; ctx.fill(); ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();
  const top = yOf(Math.min(100, r.B + r.W));
  const foot = yOf(Math.max(0, r.B - r.W));
  const inside = g.side === 0;
  ctx.save();
  ctx.beginPath(); ctx.roundRect(x + 4, top, w - 8, foot - top, 9);
  ctx.fillStyle = inside ? '#8CCB9B' : '#BFE0C2'; ctx.fill();
  ctx.clip();
  ctx.strokeStyle = '#2E6B46'; ctx.globalAlpha = 0.5; ctx.lineWidth = 2.4;
  ctx.beginPath();
  for (let i = top - w; i < foot + w; i += 9) { ctx.moveTo(x, i + w * 0.5); ctx.lineTo(x + w, i - w * 0.5); }
  ctx.stroke();
  ctx.restore();
  ctx.beginPath(); ctx.roundRect(x + 4, top, w - 8, foot - top, 9);
  ctx.strokeStyle = INK; ctx.lineWidth = 2.6; ctx.stroke();

  const worry = Math.max(r.strain, r.slack);
  const shake = worry > REEL.shake && !v.calm ? Math.sin(v.time * 70) * 2 : 0;
  const ny = yOf(r.T);
  const m = v.scene.right ? 1 : -1;
  const edge = v.scene.right ? x + w : x;
  ctx.beginPath();
  ctx.moveTo(edge - m * (w - 6) + shake, ny);
  ctx.lineTo(edge - m * 4 + shake, ny - 4);
  ctx.lineTo(edge + m * 12 + shake, ny - 11);
  ctx.lineTo(edge + m * 12 + shake, ny + 11);
  ctx.lineTo(edge - m * 4 + shake, ny + 4);
  ctx.closePath();
  ctx.fillStyle = inside ? AMBER : RED; ctx.fill();
  ctx.strokeStyle = INK; ctx.lineWidth = 2.4; ctx.stroke();
  if (inside) return;
  const tight = g.side > 0;
  ctx.font = v.word;
  const tx = edge + m * 19;
  const ty = clamp(ny, y + 14, y + h - 14);
  plate(ctx, tight ? WORDS.tight : WORDS.slack, tx + m * 18, ty, v.scene.right ? 'left' : 'right', true);
  ctx.fillStyle = INK;
  ctx.beginPath();
  const ax = tx + m * 7;
  if (tight) { ctx.moveTo(ax, ty - 7); ctx.lineTo(ax + 7, ty + 5); ctx.lineTo(ax - 7, ty + 5); } else { ctx.moveTo(ax, ty + 7); ctx.lineTo(ax + 7, ty - 5); ctx.lineTo(ax - 7, ty - 5); }
  ctx.closePath(); ctx.fill(); ctx.strokeStyle = PAPER; ctx.lineWidth = 1.4; ctx.stroke();
}

function friendLine(ctx: CanvasRenderingContext2D, v: View): void {
  const s = v.scene;
  friendTarget(s, mate);
  const y = mate.y + (v.calm ? 0 : Math.sin(v.time * 1.7 + 1) * 1.4) - v.friendUp * 14;
  const hx = s.friend.x + (s.right ? -14 : 14);
  line(ctx, hx + (s.right ? -22 : 22), s.friend.y - 24, mate.x, y - 8, 26, 0, -1);
  ctx.lineCap = 'round';
  ctx.strokeStyle = INK; ctx.lineWidth = 5; ctx.beginPath(); ctx.moveTo(hx, s.friend.y + 66); ctx.lineTo(hx + (s.right ? -22 : 22), s.friend.y - 24); ctx.stroke();
  ctx.strokeStyle = '#A9C77A'; ctx.lineWidth = 2.4; ctx.stroke();
  bobber(ctx, mate.x, y, depth(s, mate.y), '#3F78A8', 0);
}

export function drawWater(ctx: CanvasRenderingContext2D, g: Game, v: View): void {
  const s = v.scene;
  const { phase, plan } = g;
  const telling = phase === 'nibble' && g.tellT >= 0;
  const hush = telling && plan?.tell === 'hush';
  water(ctx, v, hush);
  ringsOf(ctx, v);
  if (v.friend) friendLine(ctx, v);

  lineEnd(g, v, end);
  const reeling = phase === 'reeling' && g.reel !== null;
  const k = depth(s, end.y);
  const half = v.calm ? 0.5 : 1;

  if (reeling || phase === 'take' || phase === 'nibble') {
    const p = reeling ? g.reel!.P / 100 : 0;
    const size = (0.3 + 0.34 * p) * k * (plan!.oddity ? 0.7 : 1);
    const look = reeling ? 0.34 + 0.22 * p : phase === 'take' ? 0.34 : 0.2;
    const away = phase === 'nibble' ? 16 - 6 * Math.min(1, g.t) : 2;
    fishShadow(ctx, plan!.species, end.x + (s.right ? -away : away), end.y + 10 * k, size, look, !s.right, v.calm ? 0 : Math.sin(v.time * (reeling ? 9 : 3)) * 0.06);
  }

  const bend = phase === 'aiming' ? 0.15 + (g.d / 100) * 0.6 : reeling ? 0.25 + (g.reel!.T / 100) * 0.85 : phase === 'take' ? 0.7 : phase === 'flying' ? -0.35 * (1 - Math.min(1, g.t / 0.3)) : 0.1;
  jetty(ctx, v);
  rod(ctx, s.hand[v.pose], bend, s.right, v.pose === 'cheer' ? 1 : 0);

  if (phase === 'aiming') aiming(ctx, g, v);
  else if (phase === 'flying') {
    const u = clamp(g.t / CAST.flight, 0, 1);
    const e = ease.outQuad(u);
    // it goes a touch too far and settles
    const over = Math.sin(Math.PI * u) * 6;
    const x = lerp(tip.x, end.x, e) + (s.right ? -over : over);
    const y = lerp(tip.y, end.y, e * e) - Math.sin(Math.PI * u) * 58;
    line(ctx, tip.x, tip.y, x, y, -34 * (1 - u), 0, -1);
    bobber(ctx, x, y, lerp(0.8, k, u), RED, 0);
  } else if (phase === 'waiting' || phase === 'nibble' || phase === 'take') {
    let x = end.x;
    let y = end.y;
    let sunk = 0;
    if (telling) {
      const u = g.tellT / WAIT.tell;
      if (plan!.tell === 'tap') y += Math.abs(Math.sin(u * Math.PI * 2)) * 4 * half * 1.6;
      else if (plan!.tell === 'tug') y += Math.sin(u * Math.PI) * 10 * half;
      else if (plan!.tell === 'drift') x += Math.sin(u * Math.PI) * 14 * half * (s.right ? -1 : 1);
    } else if (phase === 'take') { sunk = Math.min(1, g.t / 0.15); y += 13 * sunk; } else if (!v.calm) y += Math.sin(v.time * 2.2) * 1.5;
    if (v.hop < 0.4) y -= Math.sin((v.hop / 0.4) * Math.PI) * 9 * half;
    line(ctx, tip.x, tip.y, x, y - 12 * k, phase === 'take' ? 4 : 22, 0, -1);
    bobber(ctx, x, y, k, RED, sunk);
  } else if (reeling) {
    const { T, B, P, W } = g.reel!;
    const nearTop = T > B + W * 0.4;
    line(ctx, tip.x, tip.y, end.x, end.y, nearTop ? 0 : (100 - T) * 0.45, nearTop && !v.calm ? Math.sin(v.time * 60) : 0, P / 10);
    gauge(ctx, g, v);
  }
}
