// The table, the frame and the scatter (spec 4.3). World origin = the frame's top-left corner.
import { rng } from '@/core/gamekit';
import type { Offset } from '../types';
import type { Cut } from './cut';

export const SLOT_W = 130;
const LIP = 20;
const JITTER = 12;

export interface Table {
  /** Picture size. */
  pw: number;
  ph: number;
  slotW: number;
  slotH: number;
  /** Slots in the whole table. */
  tc: number;
  tr: number;
  /** Slots covered by the frame block. */
  fc: number;
  fr: number;
  frameX: number;
  frameY: number;
  left: number;
  top: number;
  right: number;
  bottom: number;
  /** World position of each free slot's top-left corner, row-major. */
  free: Array<{ x: number; y: number }>;
}

export function makeTable(cut: Pick<Cut, 'cols' | 'rows' | 'cw' | 'ch' | 'n'>): Table {
  const pw = cut.cols * cut.cw;
  const ph = cut.rows * cut.ch;
  const slotW = SLOT_W;
  const slotH = Math.round(1.3 * cut.ch);
  const fc = Math.ceil((pw + 30) / slotW);
  const fr = Math.ceil((ph + 30) / slotH);
  const tc = fc + 2;
  const tr = fr + Math.max(1, Math.ceil((cut.n - 2 * fr) / tc));
  const frameX = slotW + Math.floor((fc * slotW - pw) / 2);
  const frameY = Math.floor((fr * slotH - ph) / 2);
  const free: Table['free'] = [];
  for (let r = 0; r < tr; r++) {
    for (let c = 0; c < tc; c++) {
      if (r < fr && c >= 1 && c <= fc) continue;
      free.push({ x: c * slotW - frameX, y: r * slotH - frameY });
    }
  }
  return {
    pw, ph, slotW, slotH, tc, tr, fc, fr, frameX, frameY, free,
    left: -frameX - LIP,
    top: -frameY - LIP,
    right: tc * slotW - frameX + LIP,
    bottom: tr * slotH - frameY + LIP,
  };
}

/** [ox, oy] per piece: where a fresh puzzle's pieces lie, relative to their homes. */
export function scatterOffsets(cut: Pick<Cut, 'cols' | 'cw' | 'ch' | 'n'>, table: Table, seed: number): Int16Array {
  const s = rng(seed).fork('scatter');
  const order = s.shuffle(table.free);
  const out = new Int16Array(cut.n * 2);
  for (let p = 0; p < cut.n; p++) {
    const jx = s.int(-JITTER, JITTER);
    const jy = s.int(-JITTER, JITTER);
    const slot = order[p];
    const c = p % cut.cols;
    const r = (p - c) / cut.cols;
    out[p * 2] = slot.x + (table.slotW - cut.cw) / 2 + jx - c * cut.cw;
    out[p * 2 + 1] = slot.y + Math.floor((table.slotH - cut.ch) / 2) + jy - r * cut.ch;
  }
  return out;
}

export interface CellBox { c0: number; r0: number; c1: number; r1: number }

/** Cell bounding box of a set of pieces, ends included. */
export function cellBox(cut: Pick<Cut, 'cols'>, pieces: readonly number[]): CellBox {
  const box: CellBox = { c0: Infinity, r0: Infinity, c1: -Infinity, r1: -Infinity };
  for (const p of pieces) {
    const c = p % cut.cols;
    const r = (p - c) / cut.cols;
    box.c0 = Math.min(box.c0, c);
    box.r0 = Math.min(box.r0, r);
    box.c1 = Math.max(box.c1, c);
    box.r1 = Math.max(box.r1, r);
  }
  return box;
}

/** Keeps a group's cells (tabs aside) on the table. */
export function clampOffset(cut: Pick<Cut, 'cols' | 'cw' | 'ch'>, table: Table, pieces: readonly number[], at: Offset): Offset {
  const box = cellBox(cut, pieces);
  const fit = (v: number, lo: number, hi: number): number => Math.max(lo, Math.min(hi, v));
  return {
    ox: fit(at.ox, table.left - box.c0 * cut.cw, table.right - (box.c1 + 1) * cut.cw),
    oy: fit(at.oy, table.top - box.r0 * cut.ch, table.bottom - (box.r1 + 1) * cut.ch),
  };
}
