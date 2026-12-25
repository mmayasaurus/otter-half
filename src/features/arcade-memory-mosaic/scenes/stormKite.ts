// A windy beach, a striped kite with a very long tail, and a lighthouse doing its job.
import { rng } from '@/core/gamekit';
import { OUTLINE, bands, blob, ripples, scallop } from './brush';
import type { Ctx } from './brush';

export function draw(ctx: Ctx): void {
  const r = rng('storm-kite');
  bands(ctx, r, 0, 760, ['#33455f', '#40566f', '#53708a', '#6d8ea0', '#8fadb1', '#b7c5b4', '#dcd3ab'], 24);
  // Clouds in layers, blown to the right
  const cloud = (x: number, y: number, s: number, light: string, dark: string): void => {
    for (const [dx, dy, k] of [[-1.5, 0.15, 0.6], [-0.8, -0.2, 0.85], [0, -0.35, 1], [0.8, -0.1, 0.8], [1.5, 0.15, 0.55]] as const) blob(ctx, x + dx * s, y + dy * s + 10, s * k, s * k * 0.62, dark);
    for (const [dx, dy, k] of [[-1.4, 0.05, 0.52], [-0.8, -0.32, 0.72], [0, -0.48, 0.86], [0.8, -0.22, 0.68], [1.5, 0.04, 0.46]] as const) blob(ctx, x + dx * s, y + dy * s, s * k, s * k * 0.54, light);
    ctx.strokeStyle = dark;
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(x - s * 0.1, y - s * 0.3, s * 0.4, 3.5, 5.6);
    ctx.stroke();
  };
  cloud(140, 130, 96, '#8596ab', '#54657f');
  cloud(470, 90, 74, '#94a5b7', '#5d7089');
  cloud(800, 210, 104, '#a6b5bf', '#667c90');
  cloud(300, 330, 84, '#bcc8c6', '#7e95a0');
  cloud(690, 420, 74, '#d8dcc9', '#98aba8');
  cloud(70, 520, 80, '#e6dfc2', '#a9b5a8');
  // Rain curtain far off, slanted
  ctx.strokeStyle = 'rgba(50, 70, 96, 0.35)';
  ctx.lineWidth = 4;
  for (let i = 0; i < 42; i++) {
    const x = r.next() * 420;
    const y = 180 + r.next() * 420;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 26, y + 62);
    ctx.stroke();
  }
  // Sea, three bands of surf
  bands(ctx, r, 720, 980, ['#4f7f88', '#3b6d7c', '#2f5e70', '#417a80'], 12);
  ripples(ctx, r, 730, 960, 34, ['rgba(236, 244, 228, 0.55)', 'rgba(24, 58, 78, 0.45)']);
  // Lighthouse and its beam
  ctx.save();
  ctx.globalAlpha = 0.5;
  ctx.fillStyle = '#fff1b0';
  ctx.beginPath();
  ctx.moveTo(766, 478);
  ctx.lineTo(0, 372);
  ctx.lineTo(0, 556);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
  ctx.fillStyle = '#5b5563';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(900, 640);
  ctx.quadraticCurveTo(790, 628, 700, 676);
  ctx.quadraticCurveTo(670, 740, 610, 770);
  ctx.quadraticCurveTo(596, 830, 540, 862);
  ctx.lineTo(900, 880);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  for (const [x, y, w] of [[720, 740, 60], [800, 700, 70], [690, 812, 74], [840, 800, 60], [780, 852, 80]] as const) blob(ctx, x, y, w, 11, '#7c7480', 0.25);
  ctx.fillStyle = '#6f8f58';
  ctx.beginPath();
  ctx.moveTo(900, 624);
  ctx.quadraticCurveTo(790, 616, 696, 676);
  ctx.quadraticCurveTo(800, 656, 900, 668);
  ctx.fill();
  const stripes = ['#fbf3df', '#d2543f', '#fbf3df', '#d2543f', '#fbf3df'];
  stripes.forEach((c, i) => {
    const t0 = i / 5;
    const t1 = (i + 1) / 5;
    const half = (t: number): number => 28 + t * 16;
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(790 - half(t0), 506 + t0 * 146);
    ctx.lineTo(790 + half(t0), 506 + t0 * 146);
    ctx.lineTo(790 + half(t1), 506 + t1 * 146);
    ctx.lineTo(790 - half(t1), 506 + t1 * 146);
    ctx.fill();
    ctx.stroke();
  });
  ctx.fillStyle = '#ffe68a';
  ctx.fillRect(766, 456, 48, 50);
  ctx.strokeRect(766, 456, 48, 50);
  ctx.fillStyle = '#3d3f52';
  ctx.beginPath();
  ctx.moveTo(754, 456);
  ctx.quadraticCurveTo(790, 402, 826, 456);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();
  // Surf lines and sand
  const wave = (y: number, amp: number, fill: string): void => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.moveTo(0, 1200);
    for (let x = 0; x <= 900; x += 20) ctx.lineTo(x, y + x * 0.05 + Math.sin(x / 74 + y) * amp + Math.abs(Math.sin(x / 32 + y)) * -9);
    ctx.lineTo(900, 1200);
    ctx.fill();
  };
  wave(872, 11, '#f4f4e6');
  wave(890, 11, '#6fa39c');
  wave(922, 13, '#fbfaf0');
  wave(944, 12, '#9cc3b0');
  wave(970, 12, '#fffdf4');
  wave(988, 10, '#c9a878');
  wave(1010, 9, '#e3c48f');
  wave(1070, 14, '#efd6a3');
  for (let i = 0; i < 260; i++) blob(ctx, r.next() * 900, 1040 + r.next() * 160, 2 + r.next() * 3, 2, r.pick(['#a77f55', '#fff3d2', '#c9925f']));
  // Beach grass bending right
  ctx.lineCap = 'round';
  for (let i = 0; i < 60; i++) {
    const x = i < 38 ? r.next() * 250 - 20 : 640 + r.next() * 270;
    const h = 60 + r.next() * 110;
    ctx.strokeStyle = r.pick(['#6b7f45', '#8a9a52', '#4f6a40', '#a8aa62']);
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(x, 1206);
    ctx.quadraticCurveTo(x + h * 0.1, 1206 - h * 0.7, x + h * 0.75, 1206 - h);
    ctx.stroke();
  }
  scallop(ctx, 330, 1130, 34, -0.3, '#f3a48c', '#cf7460');
  scallop(ctx, 560, 1092, 26, 0.6, '#d8e4ea', '#8fa9ba');
  // The line, down to a stick in the sand
  ctx.strokeStyle = '#fff8e4';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(300, 236);
  ctx.quadraticCurveTo(330, 720, 470, 1120);
  ctx.stroke();
  ctx.strokeStyle = '#7a5636';
  ctx.lineWidth = 16;
  ctx.beginPath();
  ctx.moveTo(462, 1096);
  ctx.lineTo(480, 1176);
  ctx.stroke();
  // Tail zigzag right across the sky
  const tail: Array<[number, number]> = [];
  for (let i = 0; i <= 13; i++) tail.push([382 + i * 38, 306 + i * 17 + (i % 2 ? 46 : -30)]);
  ctx.strokeStyle = '#fbe9b9';
  ctx.lineWidth = 8;
  ctx.lineJoin = 'round';
  ctx.beginPath();
  tail.forEach(([x, y]) => ctx.lineTo(x, y));
  ctx.stroke();
  tail.forEach(([x, y], i) => {
    if (i === 0) return;
    ctx.fillStyle = ['#e8583f', '#f2b23a', '#2f9a93'][i % 3];
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 24, y - 17);
    ctx.lineTo(x - 20, y + 17);
    ctx.lineTo(x + 24, y - 17);
    ctx.lineTo(x + 20, y + 17);
    ctx.closePath();
    ctx.fill();
  });
  // The kite
  ctx.save();
  ctx.translate(290, 226);
  ctx.rotate(-0.72);
  const kite = new Path2D('M0 -176 L112 -22 L0 172 L-112 -22 Z');
  ctx.save();
  ctx.clip(kite);
  ['#e8583f', '#f6c04c', '#2f9a93', '#fdf0cf', '#d9477a', '#f2943a'].forEach((c, i) => {
    ctx.fillStyle = c;
    ctx.fillRect(-120, -180 + i * 60, 240, 60);
  });
  ctx.fillStyle = 'rgba(30, 20, 40, 0.14)';
  ctx.fillRect(0, -180, 130, 360);
  ctx.restore();
  ctx.strokeStyle = '#4c3440';
  ctx.lineWidth = 8;
  ctx.stroke(kite);
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(0, -176);
  ctx.lineTo(0, 172);
  ctx.moveTo(-112, -22);
  ctx.lineTo(112, -22);
  ctx.stroke();
  ctx.restore();
}
