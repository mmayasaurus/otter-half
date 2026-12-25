// Painted extents, so a piece of decor can be drawn edge to edge in its own w : h cell box (ItemArt fit="cells").
import type { ArtLayer, DecorZone, PrimitiveId } from '../types';

type Box = readonly [x0: number, y0: number, x1: number, y1: number];

/** Extents of every shape in its own frame, without the outline. Order matches art/primitives.tsx. */
export const SHAPE_BOX: Readonly<Record<PrimitiveId, readonly Box[]>> = {
  plank: [[-30, -7, 30, 7], [-30, -9, 30, 9], [-9, -27, 9, 28], [-20, -25, 22, 31], [-30, -27, 30, 28]],
  rope: [[-30, -3, 30, 3], [-31, -14, 31, 8], [-24, -14, 24, 20], [-31, -14, 31, 14], [-30, -20, 30, 24], [-27, -27, 27, 27]],
  bulb: [[-17, -32, 17, 26], [-24, -30, 24, 27], [-30, -15, 30, 17], [-22, -22, 22, 22]],
  cushion: [[-29, -16, 29, 17], [-25, -22, 25, 22], [-30, -12, 30, 12], [-30, -19, 30, 19], [-28, -19, 28, 21]],
  rug: [[-30, -16, 30, 16], [-30, -16, 30, 16], [-29, -30, 29, 25], [-29, -29, 29, 29], [-31, -9, 31, 9]],
  shelf: [[-30, -8, 30, 12], [-28, -26, 28, 26], [-27, -19, 27, 19], [-26, -20, 26, 21], [-28, -28, 28, 28]],
  plant: [[-20, -31, 19, 31], [-21, -28, 21, 25], [-21, -26, 21, 26], [-28, -29, 28, 28], [-18, -27, 18, 28], [-29, -11, 29, 13]],
  shell: [[-33, -23, 33, 21], [-21, -29, 19, 29], [-27, -20, 27, 20], [-28, -19, 29, 19], [-23, -17, 24, 18], [-25, -21, 25, 20], [-25, -25, 25, 25]],
  stone: [[-26, -18, 26, 18], [-28, -10, 28, 10], [-26, -20, 25, 20], [-23, -19, 23, 21], [-26, -18, 26, 18], [-23, -25, 23, 27], [-26, -18, 26, 18]],
  glass: [[-24, -19, 24, 20], [-13, -30, 13, 29], [-22, -30, 22, 25], [-19, -19, 19, 19], [-20, -26, 20, 26]],
  feather: [[-12, -30, 11, 31], [-20, -26, 20, 29], [-12, -30, 11, 31], [-24, -28, 24, 28]],
  button: [[-21, -21, 21, 21], [-21, -21, 21, 21], [-27, -10, 27, 10], [-24, -16, 24, 17], [-21, -21, 21, 21], [-19, -27, 19, 23]],
};

export function layerBounds(layer: ArtLayer): Box {
  const [x0, y0, x1, y1] = SHAPE_BOX[layer.p][layer.v ?? 0] ?? [-30, -30, 30, 30];
  const s = layer.s ?? 1;
  const t = ((layer.r ?? 0) * Math.PI) / 180;
  const xs: number[] = [];
  const ys: number[] = [];
  for (const [cx, cy] of [[x0, y0], [x1, y0], [x0, y1], [x1, y1]] as const) {
    const fx = (layer.flip ? -cx : cx) * s;
    const fy = cy * s;
    xs.push(layer.x + fx * Math.cos(t) - fy * Math.sin(t));
    ys.push(layer.y + fx * Math.sin(t) + fy * Math.cos(t));
  }
  return [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)];
}

export function recipeBounds(layers: readonly ArtLayer[]): Box {
  const all = layers.map(layerBounds);
  return [
    Math.min(...all.map((b) => b[0])) - 1.5, Math.min(...all.map((b) => b[1])) - 1.5,
    Math.max(...all.map((b) => b[2])) + 1.5, Math.max(...all.map((b) => b[3])) + 1.5,
  ];
}

export interface ViewBox { x: number; y: number; w: number; h: number }

/**
 * The smallest view box of ratio cellsW : cellsH that holds the drawing, with the edge that touches the room
 * (bottom; top for things that hang; middle for walls and rugs) flush with the box.
 */
export function cellViewBox(layers: readonly ArtLayer[], cellsW: number, cellsH: number, zone: DecorZone): ViewBox {
  const [x0, y0, x1, y1] = recipeBounds(layers);
  const bw = x1 - x0;
  const bh = y1 - y0;
  const ratio = cellsW / cellsH;
  const w = Math.max(bw, bh * ratio);
  const h = w / ratio;
  const slack = h - bh;
  const y = zone === 'hang' ? y0 : zone === 'wall' || zone === 'rug' ? y0 - slack / 2 : y0 - slack;
  return { x: x0 - (w - bw) / 2, y, w, h };
}
