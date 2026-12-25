// The cut (spec 4.2): a jittered lattice, one tab per interior edge, every edge generated once.
// Two neighbours read the very same control points, one forwards and one backwards, so they interlock exactly.
import { rng } from '@/core/gamekit';
import { CW } from './grid';

export interface Cut {
  cols: number;
  rows: number;
  cw: number;
  ch: number;
  seed: number;
  /** Number of pieces. */
  n: number;
  /** Number of interior edges. */
  e: number;
  /** Vertex coordinates, row-major over (cols + 1) x (rows + 1). */
  vx: Float64Array;
  vy: Float64Array;
  /** Per interior edge: 13 absolute control points (26 numbers). */
  edges: Float64Array[];
}

/** One side of a piece, already in clockwise travel order. `curve` holds 1 + 3k points, `line` holds 2. */
export interface Side { kind: 'curve' | 'line'; pts: number[] }

export interface CutSpec { cols: number; rows: number; ch: number; seed: number }

export const edgeCount = (cols: number, rows: number): number => 2 * cols * rows - cols - rows;

/** Horizontal edge above piece (c, r), r in 1..rows-1. */
export const hEdge = (cut: Pick<Cut, 'cols'>, c: number, r: number): number => (r - 1) * cut.cols + c;
/** Vertical edge left of piece (c, r), c in 1..cols-1. */
export const vEdge = (cut: Pick<Cut, 'cols' | 'rows'>, c: number, r: number): number =>
  cut.cols * (cut.rows - 1) + r * (cut.cols - 1) + (c - 1);

export function makeCut({ cols, rows, ch, seed }: CutSpec): Cut {
  const r = rng(seed).fork('cut');
  const w = cols + 1;
  const vx = new Float64Array(w * (rows + 1));
  const vy = new Float64Array(w * (rows + 1));
  for (let j = 0; j <= rows; j++) {
    for (let i = 0; i <= cols; i++) {
      const a = r.int(-6, 6);
      const b = r.int(-6, 6);
      const jx = i === 0 || i === cols ? 0 : a;
      const jy = j === 0 || j === rows ? 0 : Math.round((b * ch) / 100);
      vx[j * w + i] = i * CW + jx;
      vy[j * w + i] = j * ch + jy;
    }
  }
  const e = edgeCount(cols, rows);
  const horizontal = cols * (rows - 1);
  const k = Math.min(CW, ch);
  const edges: Float64Array[] = [];
  for (let i = 0; i < e; i++) {
    const sign = r.chance(0.5) ? 1 : -1;
    const c = (50 + r.int(-6, 6)) / 100;
    const nw = (8 + r.int(0, 3)) / 100;
    const hw = (16 + r.int(0, 4)) / 100;
    const hh = (20 + r.int(0, 6)) / 100;
    const sk = r.int(-2, 2) / 100;
    const d = 0.5 * (0.45 * hh - 0.02);
    const uv = [
      0, 0,
      0.55 * (c - nw), 0,
      c - nw - 0.03, 0.02 - d,
      c - nw, 0.02,
      c - nw + 0.06, 0.45 * hh,
      c - hw - 0.1 + sk, hh,
      c + sk, hh,
      c + hw + 0.1 + sk, hh,
      c + nw - 0.06, 0.45 * hh,
      c + nw, 0.02,
      c + nw + 0.03, 0.02 - d,
      1 - 0.55 * (1 - c - nw), 0,
      1, 0,
    ];
    let from: number;
    let to: number;
    const isH = i < horizontal;
    if (isH) {
      const col = i % cols;
      const row = (i - col) / cols + 1;
      from = row * w + col;
      to = from + 1;
    } else {
      const rest = i - horizontal;
      const col = (rest % (cols - 1)) + 1;
      const row = Math.floor(rest / (cols - 1));
      from = row * w + col;
      to = from + w;
    }
    const ax = vx[from];
    const ay = vy[from];
    const bx = vx[to];
    const by = vy[to];
    const pts = new Float64Array(26);
    for (let p = 0; p < 13; p++) {
      const u = uv[p * 2];
      const bulge = sign * uv[p * 2 + 1] * k;
      pts[p * 2] = ax + u * (bx - ax) + (isH ? 0 : bulge);
      pts[p * 2 + 1] = ay + u * (by - ay) + (isH ? bulge : 0);
    }
    // The ends are the lattice vertices themselves, not a rounded copy of them.
    pts[0] = ax;
    pts[1] = ay;
    pts[24] = bx;
    pts[25] = by;
    edges.push(pts);
  }
  return { cols, rows, cw: CW, ch, seed, n: cols * rows, e, vx, vy, edges };
}

/** The two pieces an interior edge joins, up-or-left piece first. */
export function edgePieces(cut: Pick<Cut, 'cols' | 'rows'>, e: number): [number, number] {
  const horizontal = cut.cols * (cut.rows - 1);
  if (e < horizontal) return [e, e + cut.cols];
  const rest = e - horizontal;
  const c = (rest % (cut.cols - 1)) + 1;
  const r = Math.floor(rest / (cut.cols - 1));
  return [r * cut.cols + c - 1, r * cut.cols + c];
}

/** Interior edges of a piece: top, right, bottom, left (those that exist). */
export function pieceEdges(cut: Pick<Cut, 'cols' | 'rows'>, p: number): Array<{ e: number; other: number }> {
  const { cols, rows } = cut;
  const c = p % cols;
  const r = (p - c) / cols;
  const out: Array<{ e: number; other: number }> = [];
  if (r > 0) out.push({ e: hEdge(cut, c, r), other: p - cols });
  if (c < cols - 1) out.push({ e: vEdge(cut, c + 1, r), other: p + 1 });
  if (r < rows - 1) out.push({ e: hEdge(cut, c, r + 1), other: p + cols });
  if (c > 0) out.push({ e: vEdge(cut, c, r), other: p - 1 });
  return out;
}

export function isBorder(cut: Pick<Cut, 'cols' | 'rows'>, p: number): boolean {
  const c = p % cut.cols;
  const r = (p - c) / cut.cols;
  return c === 0 || c === cut.cols - 1 || r === 0 || r === cut.rows - 1;
}

function forward(pts: Float64Array): number[] {
  return Array.from(pts);
}

function reversed(pts: Float64Array): number[] {
  const out: number[] = [];
  for (let i = pts.length - 2; i >= 0; i -= 2) out.push(pts[i], pts[i + 1]);
  return out;
}

/** Four sides, clockwise from the top-left corner: top, right, bottom (reversed), left (reversed). */
export function pieceOutline(cut: Cut, p: number): Side[] {
  const { cols, rows, vx, vy, edges } = cut;
  const w = cols + 1;
  const c = p % cols;
  const r = (p - c) / cols;
  const tl = r * w + c;
  const line = (a: number, b: number): Side => ({ kind: 'line', pts: [vx[a], vy[a], vx[b], vy[b]] });
  const curve = (pts: number[]): Side => ({ kind: 'curve', pts });
  return [
    r === 0 ? line(tl, tl + 1) : curve(forward(edges[hEdge(cut, c, r)])),
    c === cols - 1 ? line(tl + 1, tl + 1 + w) : curve(forward(edges[vEdge(cut, c + 1, r)])),
    r === rows - 1 ? line(tl + 1 + w, tl + w) : curve(reversed(edges[hEdge(cut, c, r + 1)])),
    c === 0 ? line(tl + w, tl) : curve(reversed(edges[vEdge(cut, c, r)])),
  ];
}

interface PathSink {
  moveTo(x: number, y: number): void;
  lineTo(x: number, y: number): void;
  bezierCurveTo(ax: number, ay: number, bx: number, by: number, x: number, y: number): void;
}

/** Adds one side to a path; the pen must already be at the side's first point. */
export function traceSide(sink: PathSink, side: Side): void {
  const { pts } = side;
  if (side.kind === 'line') {
    sink.lineTo(pts[2], pts[3]);
    return;
  }
  for (let i = 2; i < pts.length; i += 6) {
    sink.bezierCurveTo(pts[i], pts[i + 1], pts[i + 2], pts[i + 3], pts[i + 4], pts[i + 5]);
  }
}

/** The closed outline of a piece in table units, at its home position. */
export function piecePath(cut: Cut, p: number): Path2D {
  const path = new Path2D();
  const sides = pieceOutline(cut, p);
  path.moveTo(sides[0].pts[0], sides[0].pts[1]);
  for (const side of sides) traceSide(path, side);
  path.closePath();
  return path;
}

/** Only the outer rim of a set of pieces (no seams between them), as separate strokes. */
export function rimPath(cut: Cut, pieces: readonly number[]): Path2D {
  const inside = new Set(pieces);
  const path = new Path2D();
  for (const p of pieces) {
    const c = p % cut.cols;
    const r = (p - c) / cut.cols;
    const others = [r > 0 ? p - cut.cols : -1, c < cut.cols - 1 ? p + 1 : -1, r < cut.rows - 1 ? p + cut.cols : -1, c > 0 ? p - 1 : -1];
    pieceOutline(cut, p).forEach((side, i) => {
      if (inside.has(others[i])) return;
      path.moveTo(side.pts[0], side.pts[1]);
      traceSide(path, side);
    });
  }
  return path;
}

/** Every interior cut line once: the preview of how a picture will be cut. */
export function cutLines(cut: Cut): Path2D {
  const path = new Path2D();
  for (const pts of cut.edges) {
    path.moveTo(pts[0], pts[1]);
    traceSide(path, { kind: 'curve', pts: forward(pts) });
  }
  return path;
}

/** Centre of a piece's cell at home. */
export function cellCentre(cut: Pick<Cut, 'cols' | 'cw' | 'ch'>, p: number): { x: number; y: number } {
  const c = p % cut.cols;
  const r = (p - c) / cut.cols;
  return { x: (c + 0.5) * cut.cw, y: (r + 0.5) * cut.ch };
}
