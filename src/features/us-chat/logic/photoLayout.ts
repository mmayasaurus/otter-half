// Photo grid geometry for 1 to 4 photos (spec 4.8). Pure, in CSS pixels.
export interface Cell { x: number; y: number; w: number; h: number }
export interface Layout { width: number; height: number; cells: Cell[] }

export const GRID_GAP = 2;
const MIN_RATIO = 3 / 4; // tallest allowed (w / h)
const MAX_RATIO = 16 / 9; // widest allowed

const r = (n: number): number => Math.round(n * 100) / 100;

export function photoLayout(n: number, dims: Array<{ w: number; h: number }>, width: number): Layout {
  const W = Math.max(0, width);
  const count = Math.min(4, Math.max(0, Math.floor(n)));
  if (count === 0) return { width: W, height: 0, cells: [] };
  if (count === 1) {
    const d = dims[0];
    const natural = d && d.w > 0 && d.h > 0 ? d.w / d.h : 1;
    const ratio = Math.min(MAX_RATIO, Math.max(MIN_RATIO, natural));
    return { width: W, height: r(W / ratio), cells: [{ x: 0, y: 0, w: W, h: r(W / ratio) }] };
  }
  const half = r((W - GRID_GAP) / 2);
  if (count === 2) {
    return {
      width: W, height: half,
      cells: [{ x: 0, y: 0, w: half, h: half }, { x: r(half + GRID_GAP), y: 0, w: half, h: half }],
    };
  }
  if (count === 3) {
    const s = r((W - GRID_GAP) / 3); // side of the two stacked squares on the right
    const left = r(W - GRID_GAP - s);
    const H = r(2 * s + GRID_GAP);
    return {
      width: W, height: H,
      cells: [
        { x: 0, y: 0, w: left, h: H },
        { x: r(left + GRID_GAP), y: 0, w: s, h: s },
        { x: r(left + GRID_GAP), y: r(s + GRID_GAP), w: s, h: s },
      ],
    };
  }
  const off = r(half + GRID_GAP);
  return {
    width: W, height: r(2 * half + GRID_GAP),
    cells: [
      { x: 0, y: 0, w: half, h: half }, { x: off, y: 0, w: half, h: half },
      { x: 0, y: off, w: half, h: half }, { x: off, y: off, w: half, h: half },
    ],
  };
}

/** Scale (w, h) so the long edge is at most `edge`; never upscales. */
export function fitWithin(w: number, h: number, edge: number): { w: number; h: number } {
  const long = Math.max(w, h);
  if (long <= edge || long === 0) return { w: Math.round(w), h: Math.round(h) };
  const k = edge / long;
  return { w: Math.max(1, Math.round(w * k)), h: Math.max(1, Math.round(h * k)) };
}
