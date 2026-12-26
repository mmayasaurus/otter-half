// Plank cells (driftwood tones, landing ghosts, wet wood) and sand cells (covered, open, marked). Every call is
// a cached-sprite blit. Pixel-ish measurements are fractions of the sprite edge S, chosen so that a 40 px cell
// at pixel ratio 2 gets exactly the sizes in the comments; one sprite can then serve every nearby cell size.

import {
  FLAG_STICK, GHOST_EDGES, PLANK_COLORS, PLANK_RIMS, SAND_COLORS, WET_TINT, lighten, mix, withAlpha, type BoardTheme, type PlankTone,
} from './palette';
import { boardTheme, getSprite, roundRectPath, spriteSizeFor, type Ctx2D } from './sprites';

type SpriteImage = ReturnType<typeof getSprite>;

/** One CSS pixel of a 40 px cell, as a fraction of the cell. */
const PX = 1 / 40;

function blit(ctx: CanvasRenderingContext2D, image: SpriteImage, x: number, y: number, size: number, alpha?: number): void {
  if (alpha === undefined || alpha >= 1) {
    ctx.drawImage(image, x, y, size, size);
    return;
  }
  if (!(alpha > 0)) return;
  const before = ctx.globalAlpha;
  ctx.globalAlpha = before * alpha;
  ctx.drawImage(image, x, y, size, size);
  ctx.globalAlpha = before;
}

/** Stroke a polyline given in fractions of S. */
function line(ctx: Ctx2D, S: number, points: ReadonlyArray<readonly [number, number]>): void {
  ctx.beginPath();
  points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px * S, py * S) : ctx.lineTo(px * S, py * S)));
  ctx.stroke();
}

function dot(ctx: Ctx2D, S: number, cx: number, cy: number, r: number): void {
  ctx.beginPath();
  ctx.arc(cx * S, cy * S, r * S, 0, Math.PI * 2);
  ctx.fill();
}

/** Light along the top and left inside edge, shade along the bottom and right (swap the two for a recess). */
function bevel(ctx: Ctx2D, S: number, inset: number, radius: number, width: number, topLeft: string, bottomRight: string): void {
  const a = inset + width / 2;
  const b = S - a;
  const r = Math.max(0, radius - width / 2);
  ctx.lineWidth = width;
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  ctx.strokeStyle = bottomRight;
  ctx.beginPath();
  ctx.moveTo(b, a + r);
  ctx.lineTo(b, b - r);
  ctx.arcTo(b, b, b - r, b, r);
  ctx.lineTo(a + r, b);
  ctx.stroke();
  ctx.strokeStyle = topLeft;
  ctx.beginPath();
  ctx.moveTo(a, b - r);
  ctx.lineTo(a, a + r);
  ctx.arcTo(a, a, a + r, a, r);
  ctx.lineTo(b - r, a);
  ctx.stroke();
}

// ---------- planks ----------

/** Each tone's own mark, so tones differ by pattern as well as by colour. */
function paintGrain(ctx: Ctx2D, S: number, tone: PlankTone, base: string, dark: string, alpha: number): void {
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = S * 0.05;
  ctx.strokeStyle = withAlpha(dark, alpha);
  ctx.fillStyle = withAlpha(dark, alpha);
  switch (tone) {
    case 'pale':
      line(ctx, S, [[0.16, 0.35], [0.84, 0.35]]);
      line(ctx, S, [[0.16, 0.65], [0.84, 0.65]]);
      break;
    case 'honey':
      ctx.beginPath();
      ctx.moveTo(S * 0.14, S * 0.52);
      ctx.bezierCurveTo(S * 0.3, S * 0.36, S * 0.42, S * 0.7, S * 0.55, S * 0.56);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(S * 0.7, S * 0.48, S * 0.12, S * 0.09, -0.2, 0, Math.PI * 2);
      ctx.stroke();
      break;
    case 'russet':
      line(ctx, S, [[0.16, 0.56], [0.5, 0.18]]);
      line(ctx, S, [[0.24, 0.78], [0.78, 0.22]]);
      line(ctx, S, [[0.5, 0.82], [0.84, 0.46]]);
      break;
    case 'drift':
      line(ctx, S, [[0.18, 0.3], [0.44, 0.3]]);
      line(ctx, S, [[0.48, 0.52], [0.8, 0.52]]);
      line(ctx, S, [[0.24, 0.74], [0.52, 0.74]]);
      ctx.fillStyle = withAlpha(lighten(base, 0.6), 0.8);
      dot(ctx, S, 0.7, 0.29, 0.05);
      break;
    case 'moss':
      line(ctx, S, [[0.16, 0.28], [0.84, 0.28]]);
      line(ctx, S, [[0.42, 0.56], [0.84, 0.56]]);
      ctx.fillStyle = withAlpha(dark, Math.min(1, alpha * 1.7));
      dot(ctx, S, 0.21, 0.62, 0.055);
      dot(ctx, S, 0.35, 0.74, 0.055);
      dot(ctx, S, 0.21, 0.81, 0.055);
      break;
    case 'tar': {
      ctx.strokeStyle = withAlpha(lighten(base, 0.45), alpha * 0.72);
      ctx.lineWidth = S * 0.035;
      line(ctx, S, [[0.18, 0.62], [0.62, 0.18]]);
      line(ctx, S, [[0.38, 0.82], [0.82, 0.38]]);
      line(ctx, S, [[0.38, 0.18], [0.82, 0.62]]);
      line(ctx, S, [[0.18, 0.38], [0.62, 0.82]]);
      ctx.fillStyle = lighten(base, 0.4);
      dot(ctx, S, 0.23, 0.23, 0.06);
      dot(ctx, S, 0.77, 0.77, 0.06);
      break;
    }
    case 'pearl':
      break; // nacre: painted by paintPlank
  }
}

function paintPlank(ctx: Ctx2D, S: number, tone: PlankTone, ghost: boolean, wet: boolean, theme: BoardTheme): void {
  const raw = PLANK_COLORS[tone];
  const base = wet ? mix(raw.base, WET_TINT, 0.28) : raw.base;
  const dark = wet ? mix(raw.dark, WET_TINT, 0.28) : raw.dark;
  const inset = S * PX;
  const side = S - inset * 2;
  const radius = S * 0.16;

  if (ghost) {
    roundRectPath(ctx, inset, inset, side, side, radius);
    ctx.fillStyle = withAlpha(base, 0.22);
    ctx.fill();
    // The outline carries the preview: wood tones sit too close to the sand and deck wells for the fill to do it.
    const width = S * PX * 2;
    roundRectPath(ctx, inset + width / 2, inset + width / 2, side - width, side - width, radius - width / 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = GHOST_EDGES[theme][tone];
    ctx.stroke();
    return;
  }

  roundRectPath(ctx, inset, inset, side, side, radius);
  ctx.fillStyle = base;
  ctx.fill();

  if (tone === 'pearl') {
    // Not wood: a nacre disc on a cream tile, cream -> lilac -> cream, with a thin ring and a glint.
    const c = S / 2;
    const r = S * 0.34;
    const nacre = ctx.createRadialGradient(c - S * 0.08, c - S * 0.1, S * 0.03, c, c, r);
    nacre.addColorStop(0, lighten(base, 0.6));
    nacre.addColorStop(0.55, dark);
    nacre.addColorStop(1, base);
    ctx.beginPath();
    ctx.arc(c, c, r, 0, Math.PI * 2);
    ctx.fillStyle = nacre;
    ctx.fill();
    ctx.lineWidth = S * 0.035;
    ctx.strokeStyle = mix(dark, '#5A4A78', 0.35);
    ctx.stroke();
    ctx.fillStyle = 'rgba(255, 255, 255, 0.85)';
    dot(ctx, S, 0.41, 0.38, 0.05);
    roundRectPath(ctx, inset + S * 0.0125, inset + S * 0.0125, side - S * 0.025, side - S * 0.025, radius);
    ctx.lineWidth = S * 0.025;
    ctx.strokeStyle = withAlpha(dark, 0.9);
    ctx.stroke();
  } else {
    paintGrain(ctx, S, tone, base, dark, wet ? 0.5 : 0.35);
    bevel(ctx, S, inset, radius, S * PX * 1.5, 'rgba(255, 255, 255, 0.28)', 'rgba(0, 0, 0, 0.22)');
  }

  if (wet) {
    ctx.strokeStyle = 'rgba(224, 246, 248, 0.6)';
    ctx.lineWidth = Math.max(1, S * PX);
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(S * 0.14, S * 0.2);
    ctx.quadraticCurveTo(S * 0.32, S * 0.15, S * 0.5, S * 0.2);
    ctx.quadraticCurveTo(S * 0.68, S * 0.25, S * 0.86, S * 0.2);
    ctx.stroke();
  }

  const rim = PLANK_RIMS[theme][tone];
  if (rim) {
    const width = Math.max(1.5, S * 0.045);
    roundRectPath(ctx, inset + width / 2, inset + width / 2, side - width, side - width, radius - width / 2);
    ctx.lineWidth = width;
    ctx.strokeStyle = rim;
    ctx.stroke();
  }
}

/** Tones that look different by day and by night; the others share one sprite. */
const rimmed = (tone: PlankTone): boolean => !!(PLANK_RIMS.day[tone] ?? PLANK_RIMS.night[tone]);

/**
 * Draw one plank cell into the `size x size` box whose top-left corner is (x, y). `ghost` is the landing
 * preview look, `wet` the look below a water line; they combine. The faces are the same in both
 * themes; a tone that would sink into the board gets a thin rim.
 */
export function drawPlankCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  tone: PlankTone,
  opts?: { ghost?: boolean; wet?: boolean; alpha?: number },
): void {
  if (!(size > 0) || !PLANK_COLORS[tone]) return;
  const ghost = opts?.ghost === true;
  const wet = opts?.wet === true;
  const theme: BoardTheme = ghost || rimmed(tone) ? boardTheme() : 'day'; // outlines depend on it, faces do not
  const d = spriteSizeFor(ctx, size);
  const image = getSprite(`plank|${tone}|${ghost ? 'g' : '-'}${wet ? 'w' : '-'}|${d}|${theme}`, d, d, (c, S) =>
    paintPlank(c, S, tone, ghost, wet, theme),
  );
  blit(ctx, image, x, y, size, opts?.alpha);
}

// ---------- sand ----------

export type SandState = 'covered' | 'open' | 'marked';
type SandMark = 'flag' | 'cross' | 'dot';

/** Four fixed speckle arrangements: [x, y, radius] as fractions of the cell. */
const SPECKLES: ReadonlyArray<ReadonlyArray<readonly [number, number, number]>> = [
  [[0.28, 0.32, 0.035], [0.68, 0.44, 0.028], [0.42, 0.74, 0.032]],
  [[0.62, 0.26, 0.034], [0.3, 0.56, 0.03], [0.72, 0.72, 0.028]],
  [[0.36, 0.24, 0.028], [0.74, 0.58, 0.036], [0.26, 0.72, 0.03]],
  [[0.52, 0.36, 0.03], [0.24, 0.46, 0.028], [0.6, 0.78, 0.036]],
];

function paintSand(ctx: Ctx2D, S: number, state: SandState, mark: SandMark, variant: number, theme: BoardTheme): void {
  const colors = SAND_COLORS[theme];
  const inset = S * PX * 0.5;
  const side = S - inset * 2;
  const radius = S * 0.1;

  roundRectPath(ctx, inset, inset, side, side, radius);
  if (state === 'open') {
    ctx.fillStyle = colors.open;
    ctx.fill();
    bevel(ctx, S, inset, radius, S * 0.06, colors.openShadow, withAlpha(lighten(colors.open, 0.5), theme === 'day' ? 0.8 : 0.22));
    return;
  }

  ctx.fillStyle = colors.covered;
  ctx.fill();
  if (state === 'covered' || mark !== 'cross') {
    ctx.fillStyle = colors.speckle;
    for (const [sx, sy, r] of SPECKLES[variant]!) dot(ctx, S, sx, sy, r);
  }
  bevel(ctx, S, inset, radius, S * 0.07, withAlpha(lighten(colors.covered, 0.65), theme === 'day' ? 0.9 : 0.55), colors.coveredShadow);
  if (state !== 'marked') return;

  if (mark === 'flag') {
    // A driftwood stick with a kelp pennant, planted in a little mound.
    ctx.fillStyle = withAlpha(colors.coveredShadow, 0.9);
    ctx.beginPath();
    ctx.ellipse(S * 0.4, S * 0.79, S * 0.2, S * 0.065, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = theme === 'day' ? FLAG_STICK : mix(FLAG_STICK, '#000000', 0.25);
    roundRectPath(ctx, S * 0.34, S * 0.19, S * 0.1, S * 0.6, S * 0.045);
    ctx.fill();
    ctx.fillStyle = colors.mark;
    ctx.strokeStyle = mix(colors.mark, '#000000', 0.3);
    ctx.lineWidth = S * 0.025;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(S * 0.44, S * 0.2);
    ctx.quadraticCurveTo(S * 0.62, S * 0.24, S * 0.82, S * 0.36);
    ctx.quadraticCurveTo(S * 0.62, S * 0.45, S * 0.44, S * 0.53);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (mark === 'cross') {
    // Two grooves drawn with a finger: a dark stroke with a lit lower lip.
    ctx.lineCap = 'round';
    ctx.lineWidth = S * 0.12;
    const groove = (d: number, color: string) => {
      ctx.strokeStyle = color;
      line(ctx, S, [[0.3 + d, 0.3 + d], [0.7 + d, 0.7 + d]]);
      line(ctx, S, [[0.7 + d, 0.3 + d], [0.3 + d, 0.7 + d]]);
    };
    groove(0.025, withAlpha(lighten(colors.covered, 0.65), theme === 'day' ? 0.9 : 0.4));
    groove(0, mix(colors.coveredShadow, '#000000', theme === 'day' ? 0.12 : 0.25));
  } else {
    // A pressed dimple.
    const c = S / 2;
    const r = S * 0.15;
    const dimple = ctx.createLinearGradient(c - r, c - r, c + r, c + r);
    dimple.addColorStop(0, mix(colors.coveredShadow, '#000000', 0.35));
    dimple.addColorStop(1, colors.coveredShadow);
    ctx.fillStyle = dimple;
    dot(ctx, S, 0.5, 0.5, 0.15);
    ctx.lineWidth = S * 0.03;
    ctx.lineCap = 'round';
    ctx.strokeStyle = withAlpha(lighten(colors.covered, 0.65), theme === 'day' ? 0.95 : 0.5);
    ctx.beginPath();
    ctx.arc(c, c, r + S * 0.015, 0, Math.PI / 2);
    ctx.stroke();
  }
}

/**
 * Draw one sand cell into the `size x size` box whose top-left corner is (x, y). `mark` (default 'flag') only
 * applies to the 'marked' state; `variant` picks one of four speckle arrangements.
 */
export function drawSandCell(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  size: number,
  state: SandState,
  opts?: { mark?: SandMark; variant?: 0 | 1 | 2 | 3; alpha?: number },
): void {
  if (!(size > 0)) return;
  const theme = boardTheme();
  const mark: SandMark = opts?.mark ?? 'flag';
  // Look-alikes share one sprite: an open cell has neither mark nor speckles.
  const variant = state === 'open' ? 0 : (opts?.variant ?? 0) & 3;
  const d = spriteSizeFor(ctx, size);
  const image = getSprite(`sand|${state}|${state === 'marked' ? mark : '-'}|${variant}|${d}|${theme}`, d, d, (c, S) =>
    paintSand(c, S, state, mark, variant, theme),
  );
  blit(ctx, image, x, y, size, opts?.alpha);
}
