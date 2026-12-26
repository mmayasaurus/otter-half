// Small still or moving pictures drawn with the same pieces as the well: how-to art and the lobby strip.

import { useLayoutEffect, useMemo, useRef } from 'react';
import { GameCanvas, useThemeColors, type Surface } from '@/core/gamekit';
import { useMembers } from '@/core/sdk';
import { drawArcadeOtter, drawWater, isCalmEffects, otterColors, otterFrame, type OtterColors, type PlankTone } from '@/kits/arcade-board-kit';
import type { HowToStep } from '@/kits/arcade-kit';
import { HOW_TO } from './content';
import { drawPlank } from './render/plank';
import { drawKind } from './render/side';
import { COLOR_NAMES, type Colors } from './render/well';

type Draw = (ctx: CanvasRenderingContext2D, w: number, h: number, c: Colors) => void;

/** A picture drawn once per size and theme. Decoration: the text beside it says the same. */
export function Sketch({ width, height, draw }: { width: number; height: number; draw: Draw }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const c = useThemeColors(COLOR_NAMES);
  useLayoutEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, width, height);
    draw(ctx, width, height, c);
  }, [width, height, draw, c]);
  return <canvas ref={ref} aria-hidden="true" className="rounded-control border-2 border-line bg-surface-2" style={{ width, height }} />;
}

const CELL = 14;
const plank = (ctx: CanvasRenderingContext2D, col: number, y: number, tone: PlankTone, alpha = 1): void =>
  drawPlank(ctx, col * CELL, y, CELL, tone, false, alpha);
const arrow = (ctx: CanvasRenderingContext2D, x0: number, y0: number, x1: number, y1: number, color: string): void => {
  const a = Math.atan2(y1 - y0, x1 - x0);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.5;
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x0, y0);
  ctx.lineTo(x1, y1);
  ctx.moveTo(x1 - 7 * Math.cos(a - 0.6), y1 - 7 * Math.sin(a - 0.6));
  ctx.lineTo(x1, y1);
  ctx.lineTo(x1 - 7 * Math.cos(a + 0.6), y1 - 7 * Math.sin(a + 0.6));
  ctx.stroke();
};
const floor = (ctx: CanvasRenderingContext2D, w: number, y: number, h: number): void => drawWater(ctx, { x: 0, y, w, h: h - y }, 900);

const ART: readonly Draw[] = [
  (ctx, w, h, c) => {
    for (let col = 0; col < 12; col++) if (col < 5 || col > 7) plank(ctx, col, h - 2 * CELL, col % 3 ? 'honey' : 'moss');
    drawKind(ctx, 'hook', 6.5 * CELL, 17, CELL * 0.9);
    arrow(ctx, 6.5 * CELL, 32, 6.5 * CELL, 41, c.accent);
    floor(ctx, w, h - CELL, h);
  },
  (ctx, w, h, c) => {
    for (let col = 2; col < 8; col++) plank(ctx, col, h - 3.4 * CELL, col % 2 ? 'drift' : 'russet');
    floor(ctx, w, h - 2.4 * CELL, h);
    arrow(ctx, 10 * CELL, h - 8, 10 * CELL, 12, c.accent);
  },
  (ctx, w, h, c) => {
    for (let col = 0; col < 9; col++) plank(ctx, col, 16, col === 4 ? 'pearl' : 'honey', 0.45 + 0.06 * col);
    floor(ctx, w, h - 1.4 * CELL, h);
    arrow(ctx, 10.5 * CELL, 12, 10.5 * CELL, h - 12, c.accent);
  },
  (ctx, w, h, c) => {
    ctx.strokeStyle = c.accent;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(6, 16);
    ctx.quadraticCurveTo(w / 2, 24, w - 6, 16);
    ctx.stroke();
    ctx.fillStyle = c.accent;
    for (const x of [7, w - 7]) {
      ctx.beginPath();
      ctx.arc(x, 16, 6, 0, Math.PI * 2);
      ctx.fill();
    }
    drawKind(ctx, 'cleat', w / 2, h - 27, CELL * 0.9);
    floor(ctx, w, h - CELL, h);
  },
  (ctx, w, h, c) => {
    ctx.setLineDash([4, 4]);
    ctx.strokeStyle = c['line-strong'];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(w / 2 - 34, 9, 68, h - 18, 10);
    ctx.stroke();
    ctx.setLineDash([]);
    drawKind(ctx, 'plank', w / 2, h / 2, CELL * 0.95);
    arrow(ctx, w / 2 - 74, h / 2, w / 2 - 44, h / 2, c.accent);
  },
];

export const HOW_TO_STEPS: HowToStep[] = HOW_TO.map((step, i) => ({ ...step, art: <Sketch width={168} height={64} draw={ART[i]} /> }));

/** The lobby strip: a tiny well, planks bobbing on the water, and both otters minding them. */
export function Hero() {
  const members = useMembers();
  const otters = useMemo<OtterColors[]>(() => members.map(otterColors), [members]);
  const c = useThemeColors(COLOR_NAMES);
  const render = (ctx: CanvasRenderingContext2D, s: Surface): void => {
    const t = isCalmEffects() ? 0 : performance.now();
    const { cssWidth: w, cssHeight: h } = s;
    const bob = (i: number): number => Math.sin(t / 700 + i * 1.7) * 2.5;
    const surface = h * 0.62;
    otters.forEach((colors, i) => {
      const x = otters.length > 1 ? (i ? w * 0.84 : w * 0.16) : w * 0.16;
      drawArcadeOtter(ctx, x, surface - 6 + bob(i), 58, 'float', colors, { flip: i === 1, frame: otterFrame(t) });
    });
    const cell = 15;
    const x0 = w / 2 - cell * 4;
    ctx.fillStyle = c['surface-2'];
    ctx.strokeStyle = c['line-strong'];
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(x0 - 4, 6, cell * 8 + 8, h, 8);
    ctx.fill();
    ctx.stroke();
    const y = surface + bob(3) * 0.6;
    drawKind(ctx, 'cleat', x0 + cell * 2.5, 22 + bob(5), cell * 0.9);
    ([['honey', 0], ['honey', 1], ['moss', 2], ['drift', 4], ['drift', 5], ['pearl', 6], ['russet', 7]] as const)
      .forEach(([tone, col]) => drawPlank(ctx, x0 + col * cell, y - cell, cell, tone, true));
    drawWater(ctx, { x: 0, y: surface, w, h: h - surface }, t, { alpha: 0.86 });
  };
  return (
    <div className="h-24 overflow-hidden rounded-card border-2 border-line bg-tone-soft">
      <GameCanvas fit="none" render={render} label="Two otters minding a small driftwood well" />
    </div>
  );
}
