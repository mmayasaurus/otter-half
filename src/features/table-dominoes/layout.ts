// Where every tile of the chain lies (spec 3.4). Pure. Units: u is half a tile's length and exactly its width.
//
// The opening tile sits in the middle and never moves in the grid. The right arm runs right, then turns down and runs
// back; the left arm is laid by the same function in a frame turned by 180 degrees. So the arms cannot meet, and a new
// tile never moves another one.
import type { LineTile } from './rules';

export interface Placed {
  /** −1 is the empty place for the next tile. */
  id: number;
  /** Centre, in units. */
  x: number;
  y: number;
  /** The way the arm is travelling. */
  dir: 0 | 90 | 180 | 270;
  /** Drawn across the line of travel. */
  cross: boolean;
  /** The half nearer the opening tile, and the outer one. */
  a: number;
  b: number;
}
export interface Laid {
  tiles: Placed[];
  slots: { L: Placed; R: Placed };
  /** These bound every tile and both slots. */
  top: number;
  bottom: number;
}
interface Item { id: number; a: number; b: number }

export const SLOT = -1;
/** Sizes of u in px, biggest first. */
export const UNITS = [26, 24, 22, 20, 18, 16, 14, 12] as const;
export const MIN_UNIT = 12;
const PAD = 8;

function arm(items: readonly Item[], x0: number, crossFirst: boolean, C: number): Placed[] {
  let x = x0;
  let y = 0;
  let dx = 1;
  let bottom = crossFirst ? 1 : 0.5;
  let fresh = false;
  const out: Placed[] = [];
  for (const it of items) {
    const double = it.id >= 0 && it.a === it.b;
    const len = double && !fresh ? 1 : 2; // a crosswise double takes one unit of the row
    const room = dx > 0 ? C - x : x;
    if (fresh || room >= len) {
      const cross = double && !fresh; // the first tile after a corner always lies along the row
      out.push({ id: it.id, x: x + (dx * len) / 2, y, dir: dx > 0 ? 0 : 180, cross, a: it.a, b: it.b });
      x += dx * len;
      bottom = y + (cross ? 1 : 0.5);
      fresh = false;
    } else { // the corner: this tile stands in the column
      out.push({ id: it.id, x: x - dx * 0.5, y: bottom + 1, dir: 90, cross: false, a: it.a, b: it.b });
      y = bottom + 2.5;
      bottom = y + 0.5;
      dx = -dx;
      fresh = true;
    }
  }
  return out;
}

/** Half extents of a placed tile. */
export const halfSize = (p: Pick<Placed, 'cross' | 'dir'>): { w: number; h: number } =>
  (p.cross || p.dir === 90 || p.dir === 270 ? { w: 0.5, h: 1 } : { w: 1, h: 0.5 });

const TURNED = { 0: 180, 90: 270, 180: 0, 270: 90 } as const;

/** The chain on a table C units wide. The line must not be empty. */
export function layout(line: readonly LineTile[], start: number, C: number): Laid {
  const s = line[start]!;
  const cross = s.l === s.r;
  const len = cross ? 1 : 2;
  const left = Math.floor((C - len) / 2);
  const opening: Placed = { id: s.id, x: left + len / 2, y: 0, dir: 0, cross, a: s.l, b: s.r };
  const l = line[0]!.l;
  const r = line[line.length - 1]!.r;
  const right = arm([...line.slice(start + 1).map((t) => ({ id: t.id, a: t.l, b: t.r })), { id: SLOT, a: r, b: r }], left + len, cross, C);
  const other = arm([...line.slice(0, start).reverse().map((t) => ({ id: t.id, a: t.r, b: t.l })), { id: SLOT, a: l, b: l }], C - left, cross, C)
    .map((p): Placed => ({ ...p, x: C - p.x, y: 0 - p.y, dir: TURNED[p.dir] }));
  const slotR = right.pop()!;
  const slotL = other.pop()!;
  const tiles = [...other.reverse(), opening, ...right];
  let top = 0;
  let bottom = 0;
  for (const p of [...tiles, slotL, slotR]) {
    const { h } = halfSize(p);
    top = Math.min(top, p.y - h);
    bottom = Math.max(bottom, p.y + h);
  }
  return { tiles, slots: { L: slotL, R: slotR }, top, bottom };
}

export interface Fitted extends Laid { u: number; C: number; height: number; scrolls: boolean }

/** The biggest size, not above `cap`, at which the chain fits into the area. At the smallest size it may be too tall: `scrolls`. */
export function fit(line: readonly LineTile[], start: number, W: number, H: number, cap: number = UNITS[0]): Fitted {
  let last: Fitted | null = null;
  for (const u of UNITS) {
    if (u > cap) continue;
    const C = Math.max(4, Math.floor(W / u));
    const laid = layout(line, start, C);
    const height = (laid.bottom - laid.top) * u + PAD;
    last = { ...laid, u, C, height, scrolls: height > H };
    if (!last.scrolls) break;
  }
  return last!;
}

/** Grid to px, with the chain centred in the area. */
export function toPx(f: Fitted, W: number, H: number): (p: { x: number; y: number }) => { x: number; y: number } {
  const ox = (W - f.C * f.u) / 2;
  const oy = (Math.max(H, f.height) - (f.bottom - f.top) * f.u) / 2 - f.top * f.u;
  return (p) => ({ x: ox + p.x * f.u, y: oy + p.y * f.u });
}

export const MARKER = 48;
/** Centre of an end marker (or of its chip, which is smaller): on its slot, but wholly inside the area. */
export function markerAt(p: { x: number; y: number }, W: number, H: number, size: number = MARKER): { x: number; y: number } {
  const clamp = (v: number, max: number): number => Math.min(Math.max(v, size / 2), Math.max(size / 2, max - size / 2));
  return { x: clamp(p.x, W), y: clamp(p.y, H) };
}

/** Degrees that turn a tile lying a-left, b-right into its place. */
export const turnOf = (p: Pick<Placed, 'cross' | 'dir'>): number => p.dir + (p.cross ? 90 : 0);

// ---- the rest of the screen (3.1, 3.3) -----------------------------------------------------------------------------

export const STRIP = 44;
export const ACTION = 48;
export const GAP = 6;
export const CARD_HEIGHT = 216;
export interface RackShape { rows: number; cols: number; tile: { w: number; h: number }; box: { w: number; h: number }; height: number; lift: number }

/** Tile and tap sizes for a hand of n on a rack W px wide. */
export function rackShape(n: number, W: number): RackShape {
  const rows = n <= 6 ? 1 : n <= 12 ? 2 : 3;
  const cols = Math.max(1, Math.ceil(n / rows));
  const w = Math.min(64, W / cols);
  if (rows === 1) return { rows, cols, tile: { w: 44, h: 88 }, box: { w, h: 96 }, height: 96, lift: 8 };
  if (rows === 2) return { rows, cols, tile: { w: 38, h: 76 }, box: { w, h: 80 }, height: 168, lift: 8 };
  return { rows, cols, tile: { w: 31, h: 62 }, box: { w, h: 66 }, height: 208, lift: 6 };
}

/** Height left for the chain. */
export const chainHeight = (H: number, rack: number, card: boolean): number =>
  Math.max(48, card ? H - STRIP - CARD_HEIGHT - 2 * GAP : H - STRIP - ACTION - 3 * GAP - rack);
