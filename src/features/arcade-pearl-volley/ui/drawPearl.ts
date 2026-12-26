// The pearl in its five looks: a smooth ball, a pattern of its own and an outline in the opposite tone, so that it reads
// against day and night water without its colour.
import type { Look } from '../content/looks';

const TAU = Math.PI * 2;
const DARK_RIM = '#17343C';
const LIGHT_RIM = '#FFF6DF';

function star(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
  ctx.beginPath();
  for (let i = 0; i < 8; i++) {
    const d = i % 2 ? r * 0.38 : r;
    const a = (i * TAU) / 8;
    ctx.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d);
  }
  ctx.closePath();
  ctx.fill();
}

/** Centred on (x, y); `r` is the radius without the outline. */
export function drawPearl(ctx: CanvasRenderingContext2D, x: number, y: number, r: number, look: Look): void {
  if (r <= 0.5) return;
  const dark = look.pattern === 'stars';
  ctx.save();
  ctx.translate(x, y);
  ctx.beginPath();
  ctx.arc(0, 0, r + 2, 0, TAU);
  ctx.fillStyle = dark ? LIGHT_RIM : DARK_RIM;
  ctx.fill();
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, TAU);
  ctx.fillStyle = look.fill;
  ctx.fill();
  ctx.clip();

  // A soft shade along the lower right, then the pattern, then the light.
  ctx.beginPath();
  ctx.arc(-r * 0.28, -r * 0.3, r * 1.12, 0, TAU);
  ctx.rect(r * 2, -r * 2, -r * 4, r * 4);
  ctx.fillStyle = dark ? 'rgba(10, 16, 60, 0.35)' : 'rgba(120, 84, 70, 0.2)';
  ctx.fill('evenodd');

  ctx.strokeStyle = look.mark;
  ctx.fillStyle = look.mark;
  ctx.lineWidth = Math.max(1, r * 0.2);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  if (look.pattern === 'swirl') {
    for (let i = 0; i <= 22; i++) {
      const a = i * 0.42;
      const d = r * (0.08 + i * 0.036);
      ctx.lineTo(Math.cos(a) * d, Math.sin(a) * d);
    }
    ctx.stroke();
  } else if (look.pattern === 'bands') {
    for (const at of [-0.12, 0.42]) {
      ctx.moveTo(-r, r * (at + 0.24));
      ctx.quadraticCurveTo(0, r * at, r, r * (at + 0.1));
    }
    ctx.stroke();
  } else if (look.pattern === 'zigzag') {
    ctx.moveTo(-r, r * 0.3);
    ctx.lineTo(-r * 0.5, -r * 0.15);
    ctx.lineTo(0, r * 0.35);
    ctx.lineTo(r * 0.5, -r * 0.15);
    ctx.lineTo(r, r * 0.3);
    ctx.stroke();
  } else if (look.pattern === 'stars') {
    star(ctx, r * 0.24, r * 0.2, r * 0.46);
    star(ctx, -r * 0.42, r * 0.42, r * 0.26);
    star(ctx, r * 0.42, -r * 0.5, r * 0.24);
  }

  ctx.fillStyle = dark ? 'rgba(255, 255, 255, 0.6)' : 'rgba(255, 255, 255, 0.95)';
  ctx.beginPath();
  ctx.ellipse(-r * 0.36, -r * 0.42, r * 0.28, r * 0.18, -Math.PI / 4, 0, TAU);
  ctx.fill();
  ctx.restore();
}
