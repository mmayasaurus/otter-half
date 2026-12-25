// Looking straight down into a tide pool in the morning, with paw prints leading out of it.
import { rng } from '@/core/gamekit';
import { OUTLINE, TAU, blob, scallop } from './brush';
import type { Ctx } from './brush';

function shore(ctx: Ctx, cx: number, cy: number, grow: number): void {
  ctx.beginPath();
  for (let i = 0; i <= 60; i++) {
    const a = (i / 60) * TAU;
    const d = 1 + 0.09 * Math.sin(a * 3 + 0.6) + 0.05 * Math.sin(a * 5 + 2);
    ctx.lineTo(cx + Math.cos(a) * (330 + grow) * d, cy + Math.sin(a) * (420 + grow) * d);
  }
  ctx.closePath();
}

function seaStar(ctx: Ctx, x: number, y: number, s: number, rot: number, fill: string, dot: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = fill;
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    const m = a + TAU / 10;
    ctx.quadraticCurveTo(Math.cos(a - 0.12) * s, Math.sin(a - 0.12) * s, Math.cos(a) * s, Math.sin(a) * s);
    ctx.quadraticCurveTo(Math.cos(a + 0.12) * s, Math.sin(a + 0.12) * s, Math.cos(m) * s * 0.42, Math.sin(m) * s * 0.42);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * TAU;
    for (let k = 1; k < 5; k++) blob(ctx, Math.cos(a) * s * k * 0.19, Math.sin(a) * s * k * 0.19, 5.5 - k * 0.6, 5.5 - k * 0.6, dot);
  }
  ctx.restore();
}

function anemone(ctx: Ctx, x: number, y: number, s: number, outer: string, inner: string): void {
  ctx.lineCap = 'round';
  for (const [n, len, w, color] of [[22, 1, 0.16, outer], [16, 0.72, 0.15, inner]] as const) {
    ctx.strokeStyle = color;
    ctx.lineWidth = s * w;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * TAU;
      const b = a + 0.35;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * s * 0.3, y + Math.sin(a) * s * 0.3);
      ctx.quadraticCurveTo(x + Math.cos(a) * s * 0.75 * len, y + Math.sin(a) * s * 0.75 * len, x + Math.cos(b) * s * len, y + Math.sin(b) * s * len);
      ctx.stroke();
    }
  }
  blob(ctx, x, y, s * 0.34, s * 0.34, outer, 0, 3);
  blob(ctx, x, y, s * 0.13, s * 0.1, '#5b2a4a');
}

function urchin(ctx: Ctx, x: number, y: number, s: number, fill: string): void {
  ctx.strokeStyle = fill;
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i < 26; i++) {
    const a = (i / 26) * TAU;
    const d = s * (i % 2 ? 1.5 : 1.3);
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.stroke();
  blob(ctx, x, y, s, s, fill, 0, 4);
  ctx.strokeStyle = '#f7e6f2';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(x - s * 0.36, y - s * 0.1, s * 0.18, 0.2, Math.PI - 0.2);
  ctx.moveTo(x + s * 0.54, y - s * 0.02);
  ctx.arc(x + s * 0.36, y - s * 0.1, s * 0.18, 0.2, Math.PI - 0.2);
  ctx.stroke();
}

export function draw(ctx: Ctx): void {
  const r = rng('tide-pool');
  // Wet sand, warmer towards the top right
  const sand = ctx.createLinearGradient(900, 0, 0, 1200);
  ['#fbe2ab', '#f0c98d', '#dcae7b', '#c2946f'].forEach((c, i) => sand.addColorStop(i / 3, c));
  ctx.fillStyle = sand;
  ctx.fillRect(0, 0, 900, 1200);
  ctx.lineCap = 'round';
  for (let i = 0; i < 26; i++) {
    const y = i * 50 - 20;
    ctx.strokeStyle = i % 2 ? 'rgba(255, 244, 208, 0.55)' : 'rgba(150, 100, 70, 0.3)';
    ctx.lineWidth = 6;
    ctx.beginPath();
    for (let x = -20; x <= 920; x += 40) ctx.lineTo(x, y + Math.sin(x / 90 + i) * 13 + x * 0.12);
    ctx.stroke();
  }
  for (let i = 0; i < 420; i++) blob(ctx, r.next() * 900, r.next() * 1200, 1.5 + r.next() * 3, 1.5 + r.next() * 3, r.pick(['#a87650', '#fff3d0', '#8b6550', '#e39a7c']));
  const cx = 412;
  const cy = 520;
  // The pool, deeper towards the middle
  [['#a9cdb4', 26], ['#7cc4b8', 0], ['#4fafb0', -44], ['#3297a5', -100], ['#227f97', -168], ['#1a6885', -238]].forEach(([c, g]) => {
    shore(ctx, cx, cy, g as number);
    ctx.fillStyle = c as string;
    ctx.fill();
  });
  // Rings from a drop near the lower middle
  ctx.lineWidth = 6;
  for (let i = 1; i < 9; i++) {
    ctx.strokeStyle = `rgba(226, 250, 242, ${0.62 - i * 0.055})`;
    ctx.beginPath();
    ctx.ellipse(470, 560, i * 34, i * 38, 0.2, i * 0.5, i * 0.5 + 4.4);
    ctx.stroke();
  }
  for (let i = 0; i < 26; i++) {
    const a = r.next() * TAU;
    const d = r.next() * 260;
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(cx + Math.cos(a) * d, cy + Math.sin(a) * d * 1.3, 14 + r.next() * 20, a, a + 1.5);
    ctx.stroke();
  }
  // Ring of pebbles
  for (let i = 0; i < 64; i++) {
    const a = (i / 64) * TAU + r.next() * 0.05;
    const d = 1 + 0.09 * Math.sin(a * 3 + 0.6) + 0.05 * Math.sin(a * 5 + 2);
    const s = 22 + r.next() * 20;
    const px = cx + Math.cos(a) * 350 * d;
    const py = cy + Math.sin(a) * 440 * d;
    blob(ctx, px + 5, py + 8, s, s * 0.78, 'rgba(70, 50, 50, 0.3)', a);
    blob(ctx, px, py, s, s * 0.76, r.pick(['#8c8f9c', '#b3a79c', '#6f7c8b', '#c9b7a2', '#9a7f7d', '#7f9690']), a, 4);
    blob(ctx, px - s * 0.25, py - s * 0.25, s * 0.34, s * 0.16, 'rgba(255, 255, 255, 0.45)', a);
  }
  anemone(ctx, 250, 330, 78, '#e0709a', '#ffc2d2');
  anemone(ctx, 332, 236, 52, '#b06fd0', '#e6c6f5');
  anemone(ctx, 612, 690, 74, '#ef8a4e', '#ffd9a0');
  anemone(ctx, 224, 720, 56, '#8bc34f', '#e2f2ab');
  seaStar(ctx, 510, 316, 104, 0.4, '#ee6a4c', '#ffd3b0');
  seaStar(ctx, 314, 846, 78, 1.1, '#f3b23c', '#fff0c0');
  seaStar(ctx, 152, 548, 58, 0.1, '#b54f8f', '#ffd0e8');
  urchin(ctx, 382, 640, 44, '#5b3f86');
  urchin(ctx, 478, 806, 36, '#7a3f6f');
  urchin(ctx, 640, 480, 38, '#3f4c8c');
  // Hermit crab out for a walk
  ctx.strokeStyle = '#d2552f';
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (const [dx, dy] of [[-62, 44], [-36, 62], [40, 60], [66, 38]] as const) {
    ctx.moveTo(700, 236);
    ctx.quadraticCurveTo(700 + dx * 0.9, 236 + dy * 0.3, 700 + dx, 236 + dy);
  }
  ctx.stroke();
  blob(ctx, 654, 250, 26, 19, '#e8693f', -0.5, 4);
  blob(ctx, 740, 254, 30, 21, '#e8693f', 0.5, 4);
  for (const [i, c] of ['#f3d9b4', '#e2a87c', '#f8e6c6', '#cf8c66'].entries()) blob(ctx, 706 + i * 9, 206 - i * 12, 62 - i * 15, 54 - i * 13, c, 0.5, 4);
  for (const x of [676, 700]) {
    ctx.strokeStyle = '#d2552f';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, 252);
    ctx.lineTo(x - 6, 222);
    ctx.stroke();
    blob(ctx, x - 6, 218, 9, 9, '#2a2024');
    blob(ctx, x - 4, 215, 3, 3, '#ffffff');
  }
  // Paw prints out to the lower right corner
  for (let i = 0; i < 9; i++) {
    const t = i / 8;
    const x = 560 + t * 330 + (i % 2 ? 26 : -26);
    const y = 1000 + t * 170 - (i % 2 ? 24 : -24);
    blob(ctx, x, y, 20, 17, 'rgba(116, 74, 56, 0.62)', 0.5);
    for (let k = -2; k <= 2; k++) blob(ctx, x + 20 + Math.abs(k) * -5, y + k * 11 + 8, 6.5, 5, 'rgba(116, 74, 56, 0.62)', 0.5);
  }
  scallop(ctx, 116, 1096, 58, -0.4, '#f6a78b', '#d87a62');
  scallop(ctx, 286, 1130, 38, 0.5, '#fdf0d2', '#d9b27c');
  scallop(ctx, 826, 110, 52, 0.3, '#cfe3ef', '#86aac6');
  scallop(ctx, 842, 860, 40, -0.8, '#ecc6e2', '#b782ac');
}
