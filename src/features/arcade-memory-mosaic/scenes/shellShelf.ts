// A driftwood shelf indoors on a rainy afternoon: collected shells, sea glass, a postcard, small lights.
import { rng } from '@/core/gamekit';
import type { Rng } from '@/core/gamekit';
import { DRIFT, OUTLINE, RIVER, TAU, blob, floatingOtter, glow, scallop, star } from './brush';
import type { Ctx } from './brush';

function plank(ctx: Ctx, r: Rng, y: number): void {
  ctx.fillStyle = 'rgba(50, 26, 40, 0.35)';
  ctx.fillRect(0, y + 44, 900, 26);
  const g = ctx.createLinearGradient(0, y, 0, y + 50);
  g.addColorStop(0, '#d3b08a');
  g.addColorStop(1, '#97704f');
  ctx.fillStyle = g;
  ctx.fillRect(-10, y, 920, 48);
  ctx.strokeStyle = '#6d4d38';
  ctx.lineWidth = 4;
  ctx.strokeRect(-10, y, 920, 48);
  ctx.lineWidth = 3;
  for (let i = 0; i < 16; i++) {
    const x = r.next() * 900;
    const yy = y + 8 + r.next() * 32;
    ctx.beginPath();
    ctx.moveTo(x, yy);
    ctx.quadraticCurveTo(x + 40, yy - 5, x + 60 + r.next() * 90, yy + 2);
    ctx.stroke();
  }
}

function jar(ctx: Ctx, r: Rng, x: number, base: number, w: number, h: number, glass: readonly string[]): void {
  ctx.fillStyle = 'rgba(214, 240, 236, 0.4)';
  ctx.beginPath();
  ctx.roundRect(x - w / 2, base - h, w, h, 22);
  ctx.fill();
  for (let yy = base - 14, row = 0; yy > base - h * 0.72; yy -= 21, row++) {
    for (let xx = x - w / 2 + 17 + (row % 2) * 9; xx < x + w / 2 - 11; xx += 25) {
      blob(ctx, xx, yy, 14, 11, r.pick(glass), r.next() * 3, 2.5);
      blob(ctx, xx - 4, yy - 3, 4, 2.5, 'rgba(255, 255, 255, 0.7)');
    }
  }
  ctx.strokeStyle = 'rgba(240, 255, 252, 0.9)';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(x - w / 2, base - h, w, h, 22);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(x - w / 2 + 16, base - h + 30);
  ctx.lineTo(x - w / 2 + 16, base - 60);
  ctx.stroke();
  ctx.fillStyle = '#c08a54';
  ctx.strokeStyle = OUTLINE;
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(x - w * 0.38, base - h - 26, w * 0.76, 34, 8);
  ctx.fill();
  ctx.stroke();
}

function spiral(ctx: Ctx, x: number, y: number, s: number, fill: string, line: string, flip = 1): void {
  blob(ctx, x, y, s, s * 0.86, fill, 0, 5);
  ctx.strokeStyle = line;
  ctx.lineWidth = s * 0.09;
  ctx.lineCap = 'round';
  ctx.beginPath();
  for (let i = 0; i <= 50; i++) {
    const a = (i / 50) * TAU * 2.2;
    const d = s * 0.8 * (1 - i / 56);
    ctx.lineTo(x + Math.cos(a) * d * flip, y + Math.sin(a) * d * 0.86);
  }
  ctx.stroke();
}

function auger(ctx: Ctx, x: number, base: number, h: number, colors: readonly string[]): void {
  for (let i = 0; i < 7; i++) {
    const t = i / 7;
    blob(ctx, x + i * 2, base - 22 - t * h, 34 * (1 - t * 0.86), h * 0.105, colors[i % colors.length], -0.22, 4);
  }
}

export function draw(ctx: Ctx): void {
  const r = rng('shell-shelf');
  const wall = ctx.createLinearGradient(0, 0, 900, 1200);
  ['#6b4a72', '#8c5570', '#b36a66', '#cf8a66'].forEach((c, i) => wall.addColorStop(i / 3, c));
  ctx.fillStyle = wall;
  ctx.fillRect(0, 0, 900, 1200);
  // Diamond wallpaper crossing every cell
  ctx.strokeStyle = 'rgba(255, 226, 190, 0.22)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  for (let x = -1200; x < 900; x += 92) {
    ctx.moveTo(x, 0);
    ctx.lineTo(x + 1200, 1200);
    ctx.moveTo(x + 1200, 0);
    ctx.lineTo(x, 1200);
  }
  ctx.stroke();
  for (let y = 46; y < 1200; y += 92) for (let x = 20; x < 900; x += 92) star(ctx, x, y - 40, 9, 'rgba(255, 224, 178, 0.55)');
  // Window corner with rain
  ctx.fillStyle = '#5b7f94';
  ctx.fillRect(560, 0, 340, 330);
  for (const [y, c] of [[60, '#6f94a5'], [130, '#7fa4ad'], [210, '#54808a'], [270, '#3f6b76']] as const) {
    ctx.fillStyle = c;
    ctx.beginPath();
    ctx.moveTo(560, y + 20);
    ctx.quadraticCurveTo(720, y - 24, 900, y + 14);
    ctx.lineTo(900, 330);
    ctx.lineTo(560, 330);
    ctx.fill();
  }
  ctx.strokeStyle = 'rgba(232, 246, 250, 0.75)';
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  for (let i = 0; i < 46; i++) {
    const x = 566 + r.next() * 330;
    const y = r.next() * 290;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 9, y + 30);
    ctx.stroke();
  }
  ctx.strokeStyle = '#f0dcb8';
  ctx.lineWidth = 26;
  ctx.strokeRect(560, -30, 380, 362);
  ctx.lineWidth = 14;
  ctx.beginPath();
  ctx.moveTo(735, 0);
  ctx.lineTo(735, 330);
  ctx.moveTo(560, 166);
  ctx.lineTo(900, 166);
  ctx.stroke();
  // Shelves
  plank(ctx, r, 470);
  plank(ctx, r, 804);
  plank(ctx, r, 1118);
  // Top shelf: a row of scallops, a big spiral
  ([['#f4a58c', '#d2705c'], ['#fdf0d0', '#d5ad74'], ['#cfe0ee', '#86a7c4'], ['#f0c2dc', '#b87aa4']] as const).forEach(([a, b], i) => scallop(ctx, 86 + i * 122, 416 - (i % 2) * 6, 58 - (i % 3) * 6, (i % 2 ? 1 : -1) * 0.12, a, b));
  spiral(ctx, 588, 408, 72, '#f7dfb6', '#b9744a');
  spiral(ctx, 716, 428, 50, '#e7b9a2', '#9c5348', -1);
  auger(ctx, 826, 470, 170, ['#f6e4bd', '#d99a62']);
  // Middle shelf: jars and the postcard
  jar(ctx, r, 116, 804, 150, 216, ['#5fc0a8', '#8fdcc6', '#3f9c9a', '#c9efe0']);
  jar(ctx, r, 300, 804, 126, 168, ['#6fa3dc', '#a8c8f0', '#4a78c2', '#e0ecfb']);
  ctx.save();
  ctx.translate(560, 690);
  ctx.rotate(0.07);
  ctx.fillStyle = 'rgba(50, 26, 40, 0.3)';
  ctx.fillRect(-138, -92, 292, 206);
  ctx.fillStyle = '#fff8e6';
  ctx.fillRect(-146, -104, 292, 206);
  ctx.save();
  ctx.beginPath();
  ctx.rect(-132, -90, 264, 178);
  ctx.clip();
  for (const [y, c] of [[-90, '#f7b267'], [-52, '#f08a5d'], [-14, '#c95d63'], [18, '#3d7f8c'], [52, '#2d6274']] as const) {
    ctx.fillStyle = c;
    ctx.fillRect(-132, y, 264, 130);
  }
  blob(ctx, 62, 4, 30, 30, '#ffe9a8');
  ctx.fillStyle = '#3d7f8c';
  ctx.fillRect(-132, 18, 264, 34);
  floatingOtter(ctx, -30, 42, 0.36, 0, RIVER);
  floatingOtter(ctx, 40, 66, 0.34, 0, DRIFT);
  ctx.restore();
  ctx.restore();
  spiral(ctx, 800, 748, 60, '#d6e6c6', '#6f8f58');
  // Bottom shelf
  auger(ctx, 84, 1118, 190, ['#c9dfe6', '#6f9fb4']);
  scallop(ctx, 224, 1050, 72, 0.1, '#f7c45e', '#c98327');
  spiral(ctx, 372, 1050, 66, '#f0d0c0', '#c05f5a');
  ctx.strokeStyle = '#ef7257';
  ctx.lineCap = 'round';
  const coral = (x: number, y: number, a: number, len: number, w: number): void => {
    const nx = x + Math.cos(a) * len;
    const ny = y + Math.sin(a) * len;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(nx, ny);
    ctx.stroke();
    if (w > 7) {
      coral(nx, ny, a - 0.5, len * 0.76, w * 0.72);
      coral(nx, ny, a + 0.42, len * 0.8, w * 0.72);
    }
  };
  coral(526, 1112, -Math.PI / 2, 62, 24);
  jar(ctx, r, 678, 1118, 130, 190, ['#f0a04b', '#f6c77f', '#d9723a', '#fbe3b4']);
  scallop(ctx, 818, 1052, 62, -0.1, '#e6d4f2', '#9f83c0');
  // Small lights strung along the top
  ctx.strokeStyle = '#3c2b3a';
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.moveTo(-10, 116);
  ctx.quadraticCurveTo(130, 250, 290, 150);
  ctx.quadraticCurveTo(420, 260, 556, 116);
  ctx.stroke();
  for (const [x, y] of [[36, 156], [96, 184], [160, 192], [226, 178], [290, 152], [350, 188], [414, 196], [474, 176], [524, 140]] as const) {
    glow(ctx, x, y + 18, 74, '#ffc65c', 0.75);
    blob(ctx, x, y + 20, 12, 17, '#fff0b8', 0, 3);
  }
}
