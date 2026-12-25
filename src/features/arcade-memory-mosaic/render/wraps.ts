// Three wrap papers, drawn in code. Pictures, not UI: their colours are the same in both themes.
import type { WrapId } from '../types';

type Paper = (ctx: CanvasRenderingContext2D, w: number, h: number) => void;

const kelpStripe: Paper = (ctx, w, h) => {
  ctx.fillStyle = '#f5ead0';
  ctx.fillRect(0, 0, w, h);
  const step = Math.max(10, w / 7);
  ctx.lineCap = 'butt';
  for (let x = -h; x < w + h; x += step) {
    ctx.strokeStyle = '#3f7f5c';
    ctx.lineWidth = step * 0.42;
    ctx.beginPath();
    ctx.moveTo(x, h);
    ctx.lineTo(x + h, 0);
    ctx.stroke();
    ctx.strokeStyle = '#8fb98a';
    ctx.lineWidth = step * 0.08;
    ctx.beginPath();
    ctx.moveTo(x + step * 0.42, h);
    ctx.lineTo(x + step * 0.42 + h, 0);
    ctx.stroke();
  }
};

const shellDot: Paper = (ctx, w, h) => {
  ctx.fillStyle = '#e88469';
  ctx.fillRect(0, 0, w, h);
  const step = Math.max(12, w / 5);
  for (let row = 0, y = step * 0.5; y < h + step; y += step * 0.8, row++) {
    for (let x = row % 2 ? step : step * 0.5; x < w + step; x += step) {
      const r = step * 0.24;
      ctx.fillStyle = '#fbe6cf';
      ctx.beginPath();
      ctx.arc(x, y, r, Math.PI, 0);
      ctx.lineTo(x + r * 0.3, y + r * 0.75);
      ctx.lineTo(x - r * 0.3, y + r * 0.75);
      ctx.closePath();
      ctx.fill();
      ctx.strokeStyle = '#d86d55';
      ctx.lineWidth = Math.max(0.75, r * 0.12);
      ctx.beginPath();
      for (const k of [-0.55, 0, 0.55]) {
        ctx.moveTo(x, y + r * 0.6);
        ctx.lineTo(x + r * k, y - r * 0.72);
      }
      ctx.stroke();
    }
  }
};

const waveLine: Paper = (ctx, w, h) => {
  ctx.fillStyle = '#17606b';
  ctx.fillRect(0, 0, w, h);
  const step = Math.max(8, h / 9);
  const len = step * 1.8;
  let row = 0;
  for (let y = step * 0.5; y < h + step; y += step, row++) {
    ctx.strokeStyle = row % 3 === 1 ? '#f0c987' : '#9fd6cf';
    ctx.lineWidth = Math.max(1, step * 0.14);
    ctx.beginPath();
    ctx.moveTo(-len, y);
    for (let x = -len; x < w + len; x += len) {
      ctx.quadraticCurveTo(x + len / 4, y - step * 0.38, x + len / 2, y);
      ctx.quadraticCurveTo(x + (len * 3) / 4, y + step * 0.38, x + len, y);
    }
    ctx.stroke();
  }
};

export const WRAP_PAPER: Readonly<Record<WrapId, Paper>> = {
  'kelp-stripe': kelpStripe, 'shell-dot': shellDot, 'wave-line': waveLine,
};

/** Paper with a ribbon and a bow. */
export function drawParcel(ctx: CanvasRenderingContext2D, wrap: WrapId, w: number, h: number): void {
  (WRAP_PAPER[wrap] ?? kelpStripe)(ctx, w, h);
  const band = Math.min(w, h) * 0.13;
  ctx.fillStyle = '#fffaf0';
  ctx.fillRect(w / 2 - band / 2, 0, band, h);
  ctx.fillRect(0, h * 0.42 - band / 2, w, band);
  ctx.save();
  ctx.translate(w / 2, h * 0.42);
  const s = Math.min(w, h) * 0.25;
  ctx.fillStyle = '#fffaf0';
  ctx.strokeStyle = 'rgba(70, 48, 24, 0.55)';
  ctx.lineWidth = Math.max(1, s * 0.07);
  ctx.lineJoin = 'round';
  for (const k of [-1, 1]) {
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.bezierCurveTo(k * s * 0.5, -s * 1.1, k * s * 1.5, -s * 0.7, k * s * 1.1, 0);
    ctx.bezierCurveTo(k * s * 0.9, s * 0.35, k * s * 0.4, s * 0.25, 0, 0);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.arc(0, 0, s * 0.24, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.restore();
}
