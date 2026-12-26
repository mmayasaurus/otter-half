// Still pictures made with the same brushes as the game: the lobby strip, the shore, and one sketch per how-to step.
import { useEffect, useRef } from 'react';
import type { Member } from '@/core/sdk';
import { onThemeChange, rng, themeColors } from '@/core/gamekit';
import { BOT_OTTER_COLORS, drawArcadeOtter, drawWater, otterColors, type OtterColors } from '@/kits/arcade-board-kit';
import type { HowToStep } from '@/kits/arcade-kit';
import { HOW_TO } from '../content';
import { tracePreview } from '../logic/aim';
import { CELL, CELLS, COLS, KIND } from '../logic/constants';
import { fullHits, isOldClam, startWall } from '../logic/rows';
import { wallOf } from '../logic/run';
import type { CoreState } from '../logic/types';
import { drawBubble, drawClam, drawCup, drawCurrent, drawFlag, drawPearl, drawPip, drawPreview, drawRope, drawSand, STRIP_Y, type Ctx } from './draw';

/** A canvas drawn once, and again when its size or the theme changes. `version` names what else the picture shows. */
function Still({ w, h, version, paint, className, label }: { w: number; h: number; version: string; paint: (ctx: Ctx) => void; className?: string; label?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const latest = useRef(paint);
  latest.current = paint;
  useEffect(() => {
    const el = ref.current;
    const ctx = el?.getContext('2d');
    if (!el || !ctx) return undefined;
    const draw = (): void => {
      const wide = el.clientWidth;
      if (wide === 0) return;
      const k = (wide / w) * Math.min(2, window.devicePixelRatio || 1);
      el.width = Math.round(w * k);
      el.height = Math.round(h * k);
      ctx.setTransform(k, 0, 0, k, 0, 0);
      latest.current(ctx);
    };
    draw();
    const observer = new ResizeObserver(draw);
    observer.observe(el);
    const off = onThemeChange(draw);
    return () => {
      observer.disconnect();
      off();
    };
  }, [w, h, version]);
  return <canvas ref={ref} className={className} style={{ width: '100%', aspectRatio: `${w} / ${h}` }} {...(label ? { role: 'img', 'aria-label': label } : { 'aria-hidden': true })} />;
}

/** Sand from the strip painter, moved so that its foam starts at `y`. */
function sandAt(ctx: Ctx, y: number): void {
  ctx.save();
  ctx.translate(0, y - STRIP_Y + 8);
  drawSand(ctx, 2);
  ctx.restore();
}

const lookOf = (member: Member | null | undefined): OtterColors => (member ? otterColors(member) : BOT_OTTER_COLORS);

/** The lowest two occupied rows of a wall, top row first. */
function lowestRows(core: CoreState): Array<{ kind: number; hits: number; full: number; old: boolean }> {
  const wall = wallOf(core);
  const full = fullHits(core.seed, core.rowNo, core.ramp);
  let bottom = 1;
  for (let i = 0; i < CELLS; i++) if (wall.kinds[i] === KIND.clam) bottom = Math.max(bottom, Math.floor(i / COLS));
  return Array.from({ length: COLS * 2 }, (_, k) => {
    const i = (bottom - 1) * COLS + k;
    return { kind: wall.kinds[i]!, hits: wall.hits[i]!, full: full[i]!, old: isOldClam(full[i]!, core.rowNo - Math.floor(i / COLS), core.ramp) };
  });
}

/** 120 units tall: two rows of dozing clams, and both otters on the sand below. */
export function HeroStrip({ core, me, partner }: { core?: CoreState; me: Member | null; partner: Member | null }) {
  const k = 0.68;
  return (
    <Still
      w={360} h={120} className="block rounded-card" version={`${core?.kinds}${core?.hits}|${me?.id}|${partner?.id}|${me?.color}|${partner?.color}`}
      paint={(ctx) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 360, 120);
        ctx.clip();
        drawWater(ctx, { x: 0, y: -8, w: 360, h: 100 }, 0);
        const doze = rng('clam-hero');
        const cells = core
          ? lowestRows(core)
          : Array.from({ length: COLS * 2 }, () => ({ kind: doze.chance(0.72) ? KIND.clam : doze.chance(0.4) ? KIND.bubble : KIND.empty, hits: doze.int(1, 34), full: 40, old: false }));
        ctx.save();
        ctx.translate(180 - (COLS * CELL * k) / 2, 2);
        ctx.scale(k, k);
        cells.forEach((cell, i) => {
          const x = (i % COLS) * CELL;
          const y = Math.floor(i / COLS) * CELL;
          if (cell.kind === KIND.clam) drawClam(ctx, { x, y, hits: cell.hits, full: Math.max(cell.hits, cell.full), old: cell.old });
          else if (cell.kind === KIND.bubble) drawBubble(ctx, x + 24, y + 24);
          else if (cell.kind !== KIND.empty) drawCurrent(ctx, x + 24, y + 24, cell.kind === KIND.right ? 1 : -1, 0.4);
        });
        ctx.restore();
        sandAt(ctx, 80);
        drawArcadeOtter(ctx, 126, 91, 60, 'aim', lookOf(me));
        drawArcadeOtter(ctx, 234, 91, 60, 'aim', lookOf(partner), { flip: true, alpha: partner ? 1 : 0.55 });
        drawCup(ctx, 180, 104, 5);
        ctx.restore();
      }}
    />
  );
}

/** Everybody on the beach: open clams looking round, otters waving. */
export function ShorePicture({ me, partner }: { me: Member | null; partner: Member | null }) {
  return (
    <Still
      w={320} h={130} className="block rounded-card" version={`${me?.id}|${partner?.id}`}
      paint={(ctx) => {
        ctx.save();
        ctx.beginPath();
        ctx.rect(0, 0, 320, 130);
        ctx.clip();
        drawWater(ctx, { x: 0, y: -8, w: 320, h: 80 }, 0);
        drawRope(ctx, null, 0);
        sandAt(ctx, 56);
        ([[4, 22, 3, -0.1], [52, 6, 18, 0.06], [218, 8, 30, -0.08], [268, 24, 9, 0.12]] as const).forEach(([x, y, hits, tilt]) => drawClam(ctx, { x, y, hits, full: hits, old: false, wide: true, tilt }));
        if (partner) {
          drawArcadeOtter(ctx, 122, 80, 84, 'cheer', lookOf(me));
          drawArcadeOtter(ctx, 200, 80, 84, 'cheer', lookOf(partner), { flip: true, frame: 1 });
        } else drawArcadeOtter(ctx, 160, 80, 84, 'cheer', lookOf(me));
        ctx.restore();
      }}
    />
  );
}

// ---------------------------------------------------------------- how to play

const SKETCH_W = 240;
const SKETCH_H = 96;
const LINE = { color: '#FFFDF6', edge: 'rgba(14, 40, 48, 0.72)' };

const SKETCHES: Record<(typeof HOW_TO)[number]['id'], (ctx: Ctx) => void> = {
  aim: (ctx) => {
    const wall = startWall(1, 'standard');
    ctx.save();
    ctx.translate(-48, -350);
    drawPreview(ctx, tracePreview({ kinds: wall.kinds.fill(0), hits: wall.hits }, 168, 300, 'choppy'), LINE, [168, 425]);
    ctx.restore();
    sandAt(ctx, 72);
    drawArcadeOtter(ctx, 120, 72, 46, 'aim', BOT_OTTER_COLORS);
  },
  knock: (ctx) => {
    [9, 3, 1].forEach((hits, i) => drawClam(ctx, { x: 12 + i * 56, y: 24, hits, full: 9, old: false }));
    drawClam(ctx, { x: 184, y: 14, hits: 1, full: 1, old: false, wide: true, tilt: 0.16 });
  },
  pickups: (ctx) => {
    drawBubble(ctx, 44, 48, 16);
    drawCurrent(ctx, 120, 48, -1, 0.4);
    drawCurrent(ctx, 196, 48, 1, 0.4);
  },
  step: (ctx) => {
    ctx.save();
    ctx.translate(-48, -324);
    [[1, 14], [2, 9], [4, 11]].forEach(([c, hits]) => drawClam(ctx, { x: c! * CELL, y: 7 * CELL, hits: hits!, full: hits!, old: false }));
    const { warn, ink } = { warn: '#FFC24B', ink: '#2B1712' };
    drawRope(ctx, warn, 0);
    drawPip(ctx, 4 * CELL + 40, 7 * CELL + 7, warn, ink);
    ctx.restore();
    sandAt(ctx, 82);
  },
  next: (ctx) => {
    sandAt(ctx, 48);
    drawPearl(ctx, 150, 40, 7);
    drawFlag(ctx, 160, 74, themeColors(['accent']).accent, 1);
    drawArcadeOtter(ctx, 70, 60, 58, 'aim', BOT_OTTER_COLORS);
  },
};

export const HOW_TO_STEPS: HowToStep[] = HOW_TO.map((step) => ({
  title: step.title,
  body: step.body,
  art: (
    <Still
      w={SKETCH_W} h={SKETCH_H} version={step.id} className="block max-w-60 rounded-control"
      paint={(ctx) => {
        drawWater(ctx, { x: 0, y: -8, w: SKETCH_W, h: SKETCH_H + 8 }, 0);
        SKETCHES[step.id](ctx);
      }}
    />
  ),
}));
