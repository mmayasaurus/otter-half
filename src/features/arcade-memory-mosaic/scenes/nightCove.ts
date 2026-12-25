// Invented constellations over a dark cove, mirrored in the water, with a glowing wake curling through.
import { rng } from '@/core/gamekit';
import { bands, blob, glow, ripples, star } from './brush';
import type { Ctx } from './brush';

type Figure = { stars: ReadonlyArray<readonly [number, number]>; lines: ReadonlyArray<readonly [number, number]> };

/** An otter on its back, a scallop and an anchor. */
const FIGURES: readonly Figure[] = [
  {
    stars: [[96, 300], [70, 236], [118, 206], [166, 224], [178, 282], [250, 262], [330, 272], [396, 320], [470, 330], [402, 368], [300, 368], [196, 346]],
    lines: [[0, 1], [1, 2], [2, 3], [3, 4], [4, 0], [4, 5], [5, 6], [6, 7], [7, 8], [7, 9], [9, 10], [10, 11], [11, 0]],
  },
  {
    stars: [[640, 372], [540, 256], [580, 176], [650, 144], [722, 176], [762, 256], [614, 382], [668, 382]],
    lines: [[1, 2], [2, 3], [3, 4], [4, 5], [5, 7], [7, 6], [6, 1], [0, 2], [0, 3], [0, 4]],
  },
  {
    stars: [[360, 62], [360, 176], [302, 96], [418, 96], [280, 134], [440, 134]],
    lines: [[0, 1], [2, 3], [1, 4], [1, 5]],
  },
];

export function draw(ctx: Ctx): void {
  const r = rng('night-cove');
  const horizon = 590;
  bands(ctx, r, 0, horizon, ['#10132f', '#171c44', '#1f2a5c', '#294077', '#35598c', '#4a7a9d', '#6fa0a8'], 26);
  // A slanted river of dust
  ctx.save();
  ctx.translate(450, 280);
  ctx.rotate(-0.55);
  for (let i = 0; i < 130; i++) blob(ctx, (r.next() - 0.5) * 1200, (r.next() - 0.5) * 170 * (0.4 + r.next()), 14 + r.next() * 40, 7 + r.next() * 16, r.pick(['rgba(172, 150, 226, 0.09)', 'rgba(226, 160, 200, 0.08)', 'rgba(150, 214, 226, 0.09)']));
  ctx.restore();
  const field: Array<[number, number, number, string]> = [];
  for (let i = 0; i < 170; i++) field.push([r.next() * 900, r.next() * (horizon - 60), 2 + r.next() * 6, r.pick(['#ffffff', '#ffe8b8', '#c6dcff', '#ffcfe0'])]);
  for (const [x, y, s, c] of field) star(ctx, x, y, s, c);
  // Moon
  glow(ctx, 806, 88, 190, '#fff1c4', 0.7);
  blob(ctx, 806, 88, 46, 46, '#fff4d2');
  blob(ctx, 826, 76, 40, 40, '#1c2550');
  const figures = (mirror: boolean): void => {
    const my = (y: number): number => (mirror ? horizon + (horizon - y) * 0.9 : y);
    for (const { stars, lines } of FIGURES) {
      ctx.strokeStyle = mirror ? 'rgba(190, 226, 255, 0.3)' : 'rgba(255, 232, 178, 0.62)';
      ctx.lineWidth = mirror ? 6 : 4;
      ctx.beginPath();
      for (const [a, b] of lines) {
        ctx.moveTo(stars[a][0], my(stars[a][1]));
        ctx.lineTo(stars[b][0], my(stars[b][1]));
      }
      ctx.stroke();
      for (const [x, y] of stars) {
        if (mirror) blob(ctx, x, my(y), 15, 5, 'rgba(226, 240, 255, 0.55)');
        else {
          glow(ctx, x, y, 34, '#ffe0a0', 0.8);
          star(ctx, x, y, 15, '#fff6da');
        }
      }
    }
  };
  figures(false);
  // Water with the sky in it
  bands(ctx, r, horizon, 1200, ['#5c93a3', '#3f7291', '#2f5880', '#24426e', '#1b315a', '#142547', '#0f1a36'], 9);
  figures(true);
  for (const [x, y, s] of field) if (y > 120) blob(ctx, x, horizon + (horizon - y) * 0.95, s * 1.8, s * 0.6, 'rgba(210, 232, 255, 0.4)');
  ripples(ctx, r, horizon + 14, 1190, 70, ['rgba(190, 224, 240, 0.35)', 'rgba(10, 18, 48, 0.4)', 'rgba(130, 180, 214, 0.3)']);
  // Headlands
  ctx.fillStyle = '#151c36';
  ctx.beginPath();
  ctx.moveTo(0, horizon + 16);
  ctx.lineTo(0, 438);
  ctx.quadraticCurveTo(60, 418, 108, 470);
  ctx.quadraticCurveTo(170, 500, 214, 556);
  ctx.quadraticCurveTo(260, 580, 300, horizon + 8);
  ctx.fill();
  ctx.beginPath();
  ctx.moveTo(900, horizon + 16);
  ctx.lineTo(900, 454);
  ctx.quadraticCurveTo(836, 470, 800, 530);
  ctx.quadraticCurveTo(740, 552, 700, horizon + 8);
  ctx.fill();
  for (let i = 0; i < 17; i++) {
    const left = i < 9;
    const x = left ? 12 + i * 25 : 716 + (i - 9) * 25;
    const y = left ? 446 + Math.max(0, i - 2) * 19 : 566 - (i - 9) * 14;
    const h = 44 + r.next() * 32;
    ctx.fillStyle = '#1d2946';
    ctx.beginPath();
    ctx.moveTo(x, y - h);
    ctx.lineTo(x + 18, y + 18);
    ctx.lineTo(x - 18, y + 18);
    ctx.fill();
  }
  for (const [x, y] of [[62, 508], [98, 530], [842, 542]] as const) {
    glow(ctx, x, y, 50, '#ffb55a', 0.8);
    ctx.fillStyle = '#ffd98a';
    ctx.fillRect(x - 8, y - 9, 16, 18);
  }
  // Glowing wake: three curls of light and the two who made it
  ctx.lineCap = 'round';
  for (const [w, c] of [[60, 'rgba(60, 226, 214, 0.16)'], [34, 'rgba(90, 240, 220, 0.3)'], [15, 'rgba(160, 255, 232, 0.65)'], [5, '#ecfff6']] as const) {
    ctx.strokeStyle = c;
    ctx.lineWidth = w;
    ctx.beginPath();
    ctx.moveTo(-20, 1130);
    ctx.bezierCurveTo(240, 1230, 480, 1130, 420, 1010);
    ctx.bezierCurveTo(370, 912, 214, 960, 262, 1046);
    ctx.bezierCurveTo(320, 1140, 640, 1090, 690, 930);
    ctx.bezierCurveTo(716, 844, 640, 800, 606, 846);
    ctx.stroke();
  }
  for (let i = 0; i < 90; i++) {
    const t = r.next();
    blob(ctx, 60 + t * 680 + (r.next() - 0.5) * 90, 1130 - t * 210 + Math.sin(t * 8) * 60 + (r.next() - 0.5) * 60, 2 + r.next() * 5, 2 + r.next() * 5, r.pick(['#b6fff0', '#6ff0dc', '#ffffff']));
  }
  for (const [x, y, fur, belly] of [[590, 822, '#7a4f38', '#e9cfa8'], [650, 790, '#9d7b5c', '#f6e6c9']] as const) {
    blob(ctx, x, y + 26, 54, 11, 'rgba(130, 250, 230, 0.7)');
    for (const k of [-1, 1]) blob(ctx, x + k * 20, y - 22, 8, 8, fur, 0, 3);
    blob(ctx, x, y, 32, 28, fur, 0, 4);
    blob(ctx, x, y + 9, 20, 14, belly);
    blob(ctx, x, y + 3, 6, 4, '#241a1c');
    for (const k of [-1, 1]) blob(ctx, x + k * 13, y - 6, 3.6, 4.6, '#241a1c');
  }
}
