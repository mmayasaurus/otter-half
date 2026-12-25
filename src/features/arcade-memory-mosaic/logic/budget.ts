// How big the piece sprites may be (spec 4.14), so 96 pieces fit in a phone's canvas memory.
export const SPRITE_BUDGET = 6_000_000;
export const ATLAS_MAX = 2048;
/** Room around a cell for tabs, jitter and rim, in table units on each side. */
export const SPRITE_MARGIN = 36;
const MAX_Q = 4;

export interface SpritePlan {
  /** Pixels per table unit. */
  q: number;
  /** Sprite cell in pixels. */
  sw: number;
  sh: number;
  texW: number;
  texH: number;
}

export function spritePlan(
  g: { cols: number; rows: number; ch: number }, srcPxPerUnit: number, budget: number = SPRITE_BUDGET,
): SpritePlan {
  const n = g.cols * g.rows;
  const uw = 100 + 2 * SPRITE_MARGIN;
  const uh = g.ch + 2 * SPRITE_MARGIN;
  let q = Math.min(srcPxPerUnit, Math.sqrt(budget / (n * uw * uh)), MAX_Q);
  let sw = Math.ceil(uw * q);
  let sh = Math.ceil(uh * q);
  // Rounding cells up to whole pixels may tip the total just over the budget.
  while (n * sw * sh > budget) {
    q *= 0.995;
    sw = Math.ceil(uw * q);
    sh = Math.ceil(uh * q);
  }
  return { q, sw, sh, texW: Math.max(1, Math.round(g.cols * 100 * q)), texH: Math.max(1, Math.round(g.rows * g.ch * q)) };
}

export interface AtlasLayout {
  atlases: Array<{ w: number; h: number }>;
  cells: Array<{ atlas: number; x: number; y: number }>;
}

/** Row-major packing into canvases no larger than 2048 x 2048. */
export function atlasLayout(n: number, sw: number, sh: number): AtlasLayout {
  const perRow = Math.max(1, Math.floor(ATLAS_MAX / sw));
  const perCol = Math.max(1, Math.floor(ATLAS_MAX / sh));
  const per = perRow * perCol;
  const atlases: AtlasLayout['atlases'] = [];
  const cells: AtlasLayout['cells'] = [];
  for (let i = 0; i < n; i++) {
    const slot = i % per;
    cells.push({ atlas: Math.floor(i / per), x: (slot % perRow) * sw, y: Math.floor(slot / perRow) * sh });
  }
  for (let left = n; left > 0; left -= per) {
    const here = Math.min(left, per);
    atlases.push({ w: Math.min(here, perRow) * sw, h: Math.ceil(here / perRow) * sh });
  }
  return { atlases, cells };
}
