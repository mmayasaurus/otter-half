// Under the surface of a kelp forest; at the top, somebody is asleep.
import { rng } from '@/core/gamekit';
import { RIVER, TAU, bands, blob, floatingOtter, kelp, ripples } from './brush';
import type { Ctx } from './brush';

function fish(ctx: Ctx, x: number, y: number, s: number, rot: number, body: string, stripe: string): void {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.fillStyle = stripe;
  ctx.beginPath();
  ctx.moveTo(-s * 0.8, 0);
  ctx.lineTo(-s * 1.5, -s * 0.5);
  ctx.quadraticCurveTo(-s * 1.2, 0, -s * 1.5, s * 0.5);
  ctx.closePath();
  ctx.fill();
  blob(ctx, 0, 0, s, s * 0.5, body, 0, 3);
  ctx.strokeStyle = stripe;
  ctx.lineWidth = s * 0.16;
  ctx.beginPath();
  ctx.moveTo(-s * 0.2, -s * 0.36);
  ctx.quadraticCurveTo(0, 0, -s * 0.2, s * 0.36);
  ctx.stroke();
  blob(ctx, s * 0.55, -s * 0.08, s * 0.12, s * 0.12, '#20252c');
  ctx.restore();
}

export function draw(ctx: Ctx): void {
  const r = rng('kelp-nap');
  bands(ctx, r, 0, 190, ['#ffe9b8', '#ffd9a6', '#f8c3a0'], 8);
  bands(ctx, r, 180, 1200, ['#8fe0cf', '#62cdc2', '#3fb3b4', '#2b97a4', '#1f7c93', '#1a6480', '#184f6c', '#173c57', '#152d44'], 20);
  // Slanted light
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 8; i++) {
    const x = 60 + i * 128 + r.next() * 40;
    const w = 34 + r.next() * 56;
    const g = ctx.createLinearGradient(0, 190, 0, 1060);
    g.addColorStop(0, 'rgba(255, 246, 196, 0.42)');
    g.addColorStop(1, 'rgba(255, 246, 196, 0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.moveTo(x, 190);
    ctx.lineTo(x + w, 190);
    ctx.lineTo(x + w * 2 - 250, 1060);
    ctx.lineTo(x - 290, 1060);
    ctx.fill();
  }
  ctx.restore();
  for (const [x, h, lean] of [[90, 980, 60], [330, 940, -50], [560, 960, 70], [770, 990, -40]] as const) kelp(ctx, r, x, 1220, h, lean, '#1f6b67', '#2b8577', 1.05);
  // Loose schools of fish swimming up and across
  const school = (cx: number, cy: number, n: number, dir: number, body: string, stripe: string, spread: number): void => {
    for (let i = 0; i < n; i++) {
      const a = r.next() * TAU;
      const d = Math.sqrt(r.next()) * spread;
      fish(ctx, cx + Math.cos(a) * d * 1.5, cy + Math.sin(a) * d, 20 + r.next() * 13, dir + (r.next() - 0.5) * 0.35, body, stripe);
    }
  };
  school(610, 540, 15, -0.45, '#ffb35c', '#e2673c', 100);
  school(230, 760, 14, 0.35, '#f7e27a', '#d99a2f', 92);
  school(690, 930, 13, Math.PI + 0.3, '#ff9fb0', '#cf4f7c', 86);
  // Bubbles rising in strings
  for (const [x, y, n] of [[430, 1080, 18], [140, 600, 12], [800, 700, 14]] as const) {
    for (let i = 0; i < n; i++) {
      const s = 5 + r.next() * 13;
      const bx = x + Math.sin(i * 0.8) * 24 + r.next() * 10;
      const by = y - i * 40;
      if (by < 215) continue;
      ctx.strokeStyle = 'rgba(232, 255, 250, 0.8)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(bx, by, s, 0, TAU);
      ctx.stroke();
      blob(ctx, bx - s * 0.3, by - s * 0.3, s * 0.24, s * 0.24, '#ffffff');
    }
  }
  // Nearer kelp
  for (const [x, h, lean, s] of [[-10, 900, 110, 1.5], [196, 560, -70, 1.3], [470, 470, 60, 1.25], [690, 640, 70, 1.35], [905, 980, -90, 1.5]] as const) {
    kelp(ctx, r, x, 1230, h, lean, '#2f5d2f', '#6d9440', s);
  }
  // Sea bed
  ctx.fillStyle = '#24384a';
  ctx.beginPath();
  ctx.moveTo(0, 1200);
  for (let x = 0; x <= 900; x += 30) ctx.lineTo(x, 1118 + Math.sin(x / 70) * 16 + Math.sin(x / 31) * 8);
  ctx.lineTo(900, 1200);
  ctx.fill();
  for (let i = 0; i < 46; i++) blob(ctx, r.next() * 900, 1136 + r.next() * 60, 10 + r.next() * 22, 8 + r.next() * 12, r.pick(['#4b5d74', '#6a5b7a', '#38506a', '#8a6b74']), 0, 3);
  // The surface and the sleeper
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.85)';
  ctx.lineWidth = 9;
  ctx.beginPath();
  for (let x = -10; x <= 910; x += 20) ctx.lineTo(x, 190 + Math.sin(x / 58) * 9);
  ctx.stroke();
  ripples(ctx, r, 206, 330, 20, ['rgba(255, 255, 255, 0.6)', 'rgba(255, 233, 184, 0.55)']);
  floatingOtter(ctx, 330, 176, 1.12, -0.03, { ...RIVER, asleep: true });
  ctx.lineCap = 'round';
  for (const [w, c] of [[24, '#2f5d2f'], [14, '#7da548']] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(600, 330);
    ctx.quadraticCurveTo(520, 236, 440, 226);
    ctx.quadraticCurveTo(352, 214, 330, 138);
    ctx.moveTo(420, 128);
    ctx.quadraticCurveTo(436, 196, 380, 236);
    ctx.stroke();
  }
  for (const [x, y, a] of [[560, 280, 0.9], [470, 222, 2.6], [402, 218, 0.6], [596, 334, 1.4]] as const) blob(ctx, x, y, 36, 12, '#8fb552', a, 3);
  ctx.fillStyle = '#7a4a62';
  ctx.font = '700 44px Georgia, serif';
  for (const [x, y, s] of [[116, 92, 1], [82, 58, 0.75], [58, 30, 0.55]] as const) {
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(-0.25);
    ctx.scale(s, s);
    ctx.fillText('z', 0, 0);
    ctx.restore();
  }
}
