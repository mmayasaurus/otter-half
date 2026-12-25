// Two otters paw in paw beside a little raft with a paper lantern, at dusk.
import { rng } from '@/core/gamekit';
import { DRIFT, OUTLINE, RIVER, bands, blob, floatingOtter, glow, kelp, ripples, star } from './brush';
import type { Ctx } from './brush';

export function draw(ctx: Ctx): void {
  const r = rng('lantern-raft');
  bands(ctx, r, 0, 560, ['#2b2a5c', '#46346f', '#6d3f7d', '#9c4a7c', '#c85f6f', '#e98663', '#f7b267', '#fcd58a']);
  for (let i = 0; i < 34; i++) star(ctx, r.next() * 900, r.next() * 250, 3 + r.next() * 7, r.pick(['#fff4cf', '#ffd9b8', '#d9d4ff']));
  // Low sun behind the far headland
  glow(ctx, 660, 520, 300, '#ffdf9e', 0.8);
  blob(ctx, 660, 512, 62, 62, '#fff0bf');
  ctx.fillStyle = '#7a4a78';
  ctx.beginPath();
  ctx.moveTo(0, 560);
  ctx.lineTo(0, 440);
  ctx.quadraticCurveTo(110, 372, 214, 438);
  ctx.quadraticCurveTo(300, 490, 392, 500);
  ctx.quadraticCurveTo(520, 520, 560, 562);
  ctx.fill();
  ctx.fillStyle = '#573a6b';
  ctx.beginPath();
  ctx.moveTo(900, 562);
  ctx.lineTo(900, 474);
  ctx.quadraticCurveTo(820, 470, 760, 562);
  ctx.fill();
  // Gulls crossing the cell lines
  ctx.strokeStyle = '#3a2a55';
  ctx.lineWidth = 6;
  ctx.lineCap = 'round';
  for (const [x, y, s] of [[180, 300, 34], [262, 262, 26], [334, 330, 20], [600, 200, 24]] as const) {
    ctx.beginPath();
    ctx.moveTo(x - s, y - s * 0.3);
    ctx.quadraticCurveTo(x - s * 0.4, y - s * 0.6, x, y);
    ctx.quadraticCurveTo(x + s * 0.4, y - s * 0.6, x + s, y - s * 0.3);
    ctx.stroke();
  }
  // Water
  bands(ctx, r, 556, 1200, ['#e7a06e', '#c77a76', '#9a5d80', '#6f4d82', '#4b4379', '#33396a', '#26305a', '#1b264a'], 10);
  ripples(ctx, r, 580, 1190, 90, ['rgba(255, 214, 150, 0.55)', 'rgba(255, 160, 120, 0.4)', 'rgba(30, 28, 80, 0.35)', 'rgba(190, 170, 235, 0.35)']);
  // Lantern light broken on the water
  for (let i = 0; i < 17; i++) {
    const y = 800 + i * 23;
    const w = 24 + i * 5 + r.next() * 26;
    blob(ctx, 318 + (r.next() - 0.5) * 34, y, w, 6, `rgba(255, 205, 110, ${0.75 - i * 0.034})`);
  }
  // Raft
  ctx.save();
  ctx.translate(316, 746);
  ctx.rotate(-0.05);
  for (let i = 0; i < 4; i++) {
    ctx.fillStyle = ['#8a5b3c', '#a06b45', '#7c5136', '#94633f'][i];
    ctx.strokeStyle = OUTLINE;
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.roundRect(-150 + i * 8, -26 + i * 18, 300 - i * 6, 26, 13);
    ctx.fill();
    ctx.stroke();
  }
  ctx.strokeStyle = '#efd9a7';
  ctx.lineWidth = 8;
  for (const x of [-96, 98]) {
    ctx.beginPath();
    ctx.moveTo(x, -30);
    ctx.lineTo(x + 10, 56);
    ctx.stroke();
  }
  ctx.strokeStyle = '#5f3d2a';
  ctx.lineWidth = 11;
  ctx.beginPath();
  ctx.moveTo(-60, -18);
  ctx.lineTo(-60, -286);
  ctx.quadraticCurveTo(-56, -316, 6, -306);
  ctx.stroke();
  ctx.restore();
  // Lantern
  glow(ctx, 318, 540, 250, '#ffc766', 0.95);
  ctx.fillStyle = '#ffd67d';
  ctx.strokeStyle = '#b0552e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(318, 540, 58, 72, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.lineWidth = 3;
  for (const k of [-0.62, -0.3, 0, 0.3, 0.62]) {
    ctx.beginPath();
    ctx.ellipse(318, 540 + k * 72, 58 * Math.sqrt(1 - k * k), 8, 0, 0, Math.PI);
    ctx.stroke();
  }
  blob(ctx, 318, 470, 26, 9, '#b0552e');
  blob(ctx, 318, 612, 24, 8, '#b0552e');
  blob(ctx, 318, 544, 22, 34, '#fff6d6');
  // The pair, paw in paw
  floatingOtter(ctx, 486, 906, 0.96, 0.06, RIVER);
  floatingOtter(ctx, 640, 1022, 0.98, -0.07, DRIFT);
  blob(ctx, 528, 948, 20, 14, RIVER.dark, 0.9, 4);
  blob(ctx, 548, 966, 20, 14, DRIFT.dark, 0.9, 4);
  ctx.strokeStyle = 'rgba(255, 224, 176, 0.65)';
  ctx.lineWidth = 5;
  for (const [x, y, w] of [[470, 976, 230], [650, 1094, 250], [606, 1118, 200]] as const) {
    ctx.beginPath();
    ctx.ellipse(x, y, w, 20, 0, 0.15, Math.PI - 0.15);
    ctx.stroke();
  }
  // Kelp leaning in
  for (const [x, h, lean, s] of [[36, 470, 90, 1.15], [104, 330, 70, 1], [-6, 300, 60, 1.1], [872, 430, -110, 1.15], [806, 270, -70, 1], [908, 560, -60, 1]] as const) {
    kelp(ctx, r, x, 1230, h, lean, '#1d3a3f', '#2f5b4c', s);
  }
}
