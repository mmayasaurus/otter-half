// The kit's own art, all drawn in code: special marks, Moonstone, anchor, barnacles, kelp, and the sand that
// half-buries a piece. Plain glass comes from the board kit's token sprites. Each piece is painted once per
// size into a small canvas and blitted after that. Art is authored in a 100 x 100 box, one box per cell.
import { drawToken, SEA_TOKENS } from '@/kits/arcade-board-kit';
import { barnacleOf, glassOf, isAnchor, isMoonstone, isTangled, specialCode, WAVE_H, WHIRL } from '../board';
import { SG_GLASS } from '../constants';

type Paint = (ctx: CanvasRenderingContext2D) => void;
const TAU = Math.PI * 2;

const cache = new Map<string, HTMLCanvasElement>();

/** Forget every sprite: call when the cell size or pixel ratio changes. */
export function clearSprites(): void {
  for (const canvas of cache.values()) canvas.width = canvas.height = 0; // hand the memory back at once (iOS)
  cache.clear();
}

function sprite(key: string, px: number, paint: Paint): HTMLCanvasElement | null {
  const id = `${key}|${px}`;
  const hit = cache.get(id);
  if (hit) return hit;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = px;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.scale(px / 100, px / 100);
  ctx.lineCap = ctx.lineJoin = 'round';
  paint(ctx);
  cache.set(id, canvas);
  return canvas;
}

// ---------- glass ----------

/** The piece fills this much of its cell; the rest shows the floor. */
const BOX = 4;
const SIDE = 92;

function glyph(ctx: CanvasRenderingContext2D, glass: number, diameter: number, outline: boolean): void {
  const token = SEA_TOKENS[SG_GLASS[glass]];
  const path = new Path2D(token.glyphPath);
  const k = diameter / 74;
  ctx.save();
  ctx.translate(50, 50);
  ctx.scale(k, k);
  ctx.translate(-50, -50);
  if (outline) {
    ctx.strokeStyle = token.ink === '#2B2118' ? 'rgba(255,248,236,0.9)' : 'rgba(20,12,6,0.85)';
    ctx.lineWidth = 12;
    ctx.stroke(path);
  }
  ctx.fillStyle = token.ink;
  ctx.fill(path);
  ctx.restore();
}

/** Two passes, dark under light (the other way round on pearl), so marks read on every glass and in greyscale. */
function chalk(ctx: CanvasRenderingContext2D, width: number, pale: boolean, draw: () => void): void {
  ctx.strokeStyle = pale ? 'rgba(255,255,255,0.9)' : 'rgba(24,14,8,0.55)';
  ctx.lineWidth = width + 4;
  draw();
  ctx.strokeStyle = pale ? '#2F5E8C' : '#FFFDF6';
  ctx.lineWidth = width;
  draw();
}

/** Ripples across the piece with an arrowhead at both ends. Drawn along x; the caller turns it for columns. */
function waveMark(ctx: CanvasRenderingContext2D, pale: boolean): void {
  const ripple = (y: number, x0: number, x1: number): void => {
    ctx.beginPath();
    ctx.moveTo(x0, y);
    const n = Math.max(1, Math.round((x1 - x0) / 14));
    const w = (x1 - x0) / n;
    for (let i = 0; i < n; i++) ctx.quadraticCurveTo(x0 + w * (i + 0.5), y + (i % 2 ? 6 : -6), x0 + w * (i + 1), y);
    ctx.stroke();
  };
  const head = (x: number, dir: number): void => {
    ctx.beginPath();
    ctx.moveTo(x - 8 * dir, 40);
    ctx.lineTo(x, 50);
    ctx.lineTo(x - 8 * dir, 60);
    ctx.stroke();
  };
  chalk(ctx, 5, pale, () => {
    ripple(24, 22, 78);
    ripple(76, 22, 78);
    head(16, -1);
    head(84, 1);
  });
}

function whirlMark(ctx: CanvasRenderingContext2D, pale: boolean): void {
  chalk(ctx, 5, pale, () => {
    for (const from of [0, Math.PI]) {
      ctx.beginPath();
      for (let k = 0; k <= 40; k++) {
        const a = from + (k / 40) * TAU * 0.95;
        const r = 24 + (k / 40) * 14;
        const x = 50 + Math.cos(a) * r;
        const y = 50 + Math.sin(a) * r;
        if (k) ctx.lineTo(x, y);
        else ctx.moveTo(x, y);
      }
      ctx.stroke();
    }
  });
}

function paintMoonstone(ctx: CanvasRenderingContext2D): void {
  // A round cabochon, so it can never be taken for the square pearl glass.
  const body = ctx.createRadialGradient(38, 34, 4, 50, 50, 44);
  body.addColorStop(0, '#FFFFFF');
  body.addColorStop(0.4, '#DDE8FF');
  body.addColorStop(0.75, '#B7B4F0');
  body.addColorStop(1, '#6F6BC4');
  ctx.beginPath();
  ctx.arc(50, 50, 42, 0, TAU);
  ctx.fillStyle = body;
  ctx.fill();
  ctx.lineWidth = 4;
  ctx.strokeStyle = '#3E3A8C';
  ctx.stroke();
  ctx.beginPath(); // the crescent
  ctx.arc(50, 50, 25, 0.35 * Math.PI, 1.65 * Math.PI);
  ctx.bezierCurveTo(44, 36, 44, 64, 50 + 25 * Math.cos(0.35 * Math.PI), 50 + 25 * Math.sin(0.35 * Math.PI));
  ctx.closePath();
  ctx.fillStyle = '#3E3A8C';
  ctx.fill();
  ctx.fillStyle = '#FFFFFF';
  for (const [x, y, r] of [[70, 34, 7], [76, 60, 5]] as const) {
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const a = (i * Math.PI) / 4;
      const q = i % 2 ? r * 0.35 : r;
      ctx.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q);
    }
    ctx.closePath();
    ctx.fill();
  }
}

function paintAnchor(ctx: CanvasRenderingContext2D): void {
  const draw = (): void => {
    ctx.beginPath();
    ctx.moveTo(50, 28);
    ctx.lineTo(50, 82);
    ctx.moveTo(34, 41);
    ctx.lineTo(66, 41);
    ctx.moveTo(20, 60);
    ctx.quadraticCurveTo(25, 84, 50, 84);
    ctx.quadraticCurveTo(75, 84, 80, 60);
    ctx.moveTo(12, 68);
    ctx.lineTo(20, 57);
    ctx.lineTo(30, 66);
    ctx.moveTo(88, 68);
    ctx.lineTo(80, 57);
    ctx.lineTo(70, 66);
    ctx.stroke();
  };
  ctx.strokeStyle = 'rgba(255,250,240,0.92)';
  ctx.lineWidth = 17;
  draw();
  ctx.strokeStyle = '#2E3B45';
  ctx.lineWidth = 9.5;
  draw();
  ctx.strokeStyle = 'rgba(190,212,222,0.75)';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(48, 32);
  ctx.lineTo(48, 78);
  ctx.stroke();
  // The rope ring, with its twist.
  ctx.beginPath();
  ctx.arc(50, 18, 10, 0, TAU);
  ctx.strokeStyle = '#7A5424';
  ctx.lineWidth = 8;
  ctx.stroke();
  ctx.strokeStyle = '#E3BE7C';
  ctx.lineWidth = 4.5;
  ctx.setLineDash([5, 3.4]);
  ctx.stroke();
  ctx.setLineDash([]);
}

/** A cluster of cones: as many cones as hits left, on a rock that shows more cracks the fewer remain. */
function paintBarnacle(ctx: CanvasRenderingContext2D, hits: number): void {
  const rock = ctx.createLinearGradient(20, 10, 80, 95);
  rock.addColorStop(0, '#8C97A0');
  rock.addColorStop(1, '#525E69');
  ctx.beginPath();
  ctx.moveTo(8, 72);
  ctx.bezierCurveTo(2, 40, 14, 10, 40, 8);
  ctx.bezierCurveTo(72, 2, 98, 22, 95, 58);
  ctx.bezierCurveTo(96, 86, 78, 95, 50, 95);
  ctx.bezierCurveTo(24, 96, 12, 90, 8, 72);
  ctx.closePath();
  ctx.fillStyle = rock;
  ctx.fill();
  ctx.strokeStyle = '#333D46';
  ctx.lineWidth = 4;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(28,34,40,0.8)';
  ctx.lineWidth = 3;
  const cracks: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[14, 34], [26, 40], [24, 52], [35, 60]], [[88, 34], [76, 42], [79, 54], [68, 62], [72, 76]],
  ];
  for (const line of cracks.slice(0, 3 - hits)) {
    ctx.beginPath();
    line.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.stroke();
  }
  const cone = (x: number, y: number, r: number): void => {
    ctx.beginPath();
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU - 0.4;
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
    }
    ctx.closePath();
    ctx.fillStyle = '#F3E9D6';
    ctx.fill();
    ctx.strokeStyle = '#6D6152';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.lineWidth = 2;
    for (let i = 0; i < 7; i++) {
      const a = (i / 7) * TAU - 0.4;
      ctx.beginPath();
      ctx.moveTo(x + Math.cos(a) * r * 0.4, y + Math.sin(a) * r * 0.4);
      ctx.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r);
      ctx.stroke();
    }
    ctx.beginPath();
    ctx.arc(x, y, r * 0.38, 0, TAU);
    ctx.fillStyle = '#4A4038';
    ctx.fill();
  };
  if (hits >= 3) { cone(50, 32, 19); cone(30, 65, 19); cone(70, 65, 19); }
  else if (hits === 2) { cone(31, 50, 20); cone(69, 50, 20); }
  else cone(50, 51, 24);
}

function paintKelp(ctx: CanvasRenderingContext2D): void {
  // Tied like a parcel, off centre, so the glyph underneath stays readable.
  const ribbon = (width: number, color: string): void => {
    ctx.strokeStyle = color;
    ctx.lineWidth = width;
    ctx.beginPath();
    ctx.moveTo(28, 1);
    ctx.bezierCurveTo(12, 24, 32, 46, 18, 68);
    ctx.bezierCurveTo(12, 78, 22, 90, 16, 99);
    ctx.moveTo(1, 84);
    ctx.bezierCurveTo(26, 68, 44, 92, 66, 80);
    ctx.bezierCurveTo(80, 72, 88, 78, 99, 68);
    ctx.stroke();
  };
  ribbon(17, '#12351F');
  ribbon(11, '#3F8F4C');
  ribbon(2.5, '#A9DB8E');
  for (const [x, y, a] of [[33, 24, -0.6], [62, 90, 0.5], [88, 62, -1]] as const) { // little blades
    ctx.beginPath();
    ctx.ellipse(x, y, 10, 4.5, a, 0, TAU);
    ctx.fillStyle = '#3F8F4C';
    ctx.fill();
    ctx.strokeStyle = '#12351F';
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  ctx.beginPath(); // the knot
  ctx.ellipse(19, 78, 14, 12, 0.4, 0, TAU);
  ctx.fillStyle = '#2C6B3A';
  ctx.fill();
  ctx.lineWidth = 3.5;
  ctx.stroke();
  ctx.beginPath();
  ctx.ellipse(16, 75, 5, 3.5, 0.4, 0, TAU);
  ctx.fillStyle = '#A9DB8E';
  ctx.fill();
}

/** The sprite for a piece's tile bits. `big` is the "Bigger glyphs" preference. */
export function pieceSprite(bits: number, px: number, big: boolean): HTMLCanvasElement | null {
  return sprite(`p${bits}${big ? 'b' : ''}`, px, (ctx) => {
    if (isAnchor(bits)) return paintAnchor(ctx);
    if (isMoonstone(bits)) return paintMoonstone(ctx);
    const glass = glassOf(bits);
    const special = specialCode(bits);
    const plain = special === 0 && !big;
    const pale = SG_GLASS[glass] === 'pearl';
    drawToken(ctx, SG_GLASS[glass], BOX, BOX, SIDE, { glyph: plain });
    if (!plain) glyph(ctx, glass, special ? (big ? 42 : 34) : 64, big);
    if (special === WHIRL) whirlMark(ctx, pale);
    else if (special) {
      ctx.save();
      if (special !== WAVE_H) { ctx.translate(100, 0); ctx.rotate(Math.PI / 2); }
      waveMark(ctx, pale);
      ctx.restore();
    }
    if (isTangled(bits)) paintKelp(ctx);
  });
}

export function barnacleSprite(cellByte: number, px: number): HTMLCanvasElement | null {
  const hits = barnacleOf(cellByte);
  return sprite(`b${hits}`, px, (ctx) => paintBarnacle(ctx, hits));
}

// ---------- floor ----------

/** The sand heaped against the foot of a piece: low for one layer, high with a tiny shell for two. */
export function moundSprite(layers: number, night: boolean, px: number): HTMLCanvasElement | null {
  return sprite(`m${layers}${night ? 'n' : 'd'}`, px, (ctx) => {
    const top = layers > 1 ? 70 : 82;
    const [light, body, edge] = night ? ['#C9AE78', '#A48A58', '#5E4C2A'] : ['#FFF0C9', '#EBD196', '#A98847'];
    const fill = ctx.createLinearGradient(0, top - 6, 0, 100);
    fill.addColorStop(0, light);
    fill.addColorStop(1, body);
    const hill = (y: number): void => {
      ctx.beginPath();
      ctx.moveTo(2, 98);
      ctx.lineTo(2, y + 6);
      ctx.bezierCurveTo(20, y - 7, 34, y + 6, 50, y);
      ctx.bezierCurveTo(66, y - 7, 82, y + 7, 98, y + 3);
      ctx.lineTo(98, 98);
      ctx.closePath();
    };
    hill(top);
    ctx.fillStyle = fill;
    ctx.fill();
    ctx.strokeStyle = edge;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = edge;
    for (const [x, y] of [[16, 93], [38, 90], [70, 93]] as const) { ctx.beginPath(); ctx.arc(x, y, 1.8, 0, TAU); ctx.fill(); }
    if (layers < 2) return;
    ctx.lineWidth = 2.5; // ripple lines
    ctx.beginPath();
    ctx.moveTo(8, 86);
    ctx.quadraticCurveTo(24, 79, 40, 85);
    ctx.quadraticCurveTo(50, 89, 58, 85);
    ctx.stroke();
    ctx.beginPath(); // a tiny scallop
    ctx.moveTo(77, 95);
    ctx.bezierCurveTo(60, 88, 64, 74, 77, 74);
    ctx.bezierCurveTo(90, 74, 94, 88, 77, 95);
    ctx.closePath();
    ctx.fillStyle = '#F7B7A3';
    ctx.fill();
    ctx.strokeStyle = '#8C4A3C';
    ctx.stroke();
    ctx.lineWidth = 1.6;
    for (const x of [70, 77, 84]) { ctx.beginPath(); ctx.moveTo(77, 93); ctx.lineTo(x, 78); ctx.stroke(); }
  });
}
