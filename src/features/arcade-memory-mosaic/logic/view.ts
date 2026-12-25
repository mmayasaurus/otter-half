// Zoom and pan (spec 4.5). A view is a scale (pixels per table unit) and the table point at the playfield's top-left.
import { clamp } from '@/core/gamekit';
import type { Table } from './table';

export interface View { s: number; x: number; y: number }
export interface Size { w: number; h: number }
type Bounds = Pick<Table, 'left' | 'top' | 'right' | 'bottom' | 'pw' | 'ph'>;

/** A 140 px cell. */
export const MAX_SCALE = 1.4;
export const ZOOM_STEP = 1.4;
export const EDGE_BAND = 36;
export const EDGE_SPEED = 480;
const FRAME_ROOM = 40;

export const toScreen = (v: View, x: number, y: number): { x: number; y: number } => ({ x: (x - v.x) * v.s, y: (y - v.y) * v.s });
export const toTable = (v: View, x: number, y: number): { x: number; y: number } => ({ x: x / v.s + v.x, y: y / v.s + v.y });

export function scaleLimits(size: Size, t: Bounds): { min: number; max: number } {
  const min = Math.min(size.w / (t.right - t.left), size.h / (t.bottom - t.top));
  return { min, max: Math.max(MAX_SCALE, min) };
}

/** On a long axis the table always covers the view; on a short one it is centred. */
function clampAxis(at: number, visible: number, lo: number, hi: number): number {
  const span = hi - lo;
  if (span <= visible) return lo - (visible - span) / 2;
  return clamp(at, lo, hi - visible);
}

export function clampView(v: View, size: Size, t: Bounds): View {
  const { min, max } = scaleLimits(size, t);
  const s = clamp(v.s, min, max);
  return { s, x: clampAxis(v.x, size.w / s, t.left, t.right), y: clampAxis(v.y, size.h / s, t.top, t.bottom) };
}

export function centredOn(s: number, cx: number, cy: number, size: Size, t: Bounds): View {
  const { min, max } = scaleLimits(size, t);
  const k = clamp(s, min, max);
  return clampView({ s: k, x: cx - size.w / k / 2, y: cy - size.h / k / 2 }, size, t);
}

export const fitTable = (size: Size, t: Bounds): View =>
  centredOn(0, (t.left + t.right) / 2, (t.top + t.bottom) / 2, size, t);

export const fitFrame = (size: Size, t: Bounds): View =>
  centredOn(Math.min(size.w / (t.pw + FRAME_ROOM), size.h / (t.ph + FRAME_ROOM)), t.pw / 2, t.ph / 2, size, t);

/** Zoom about a playfield point: the table point under it stays under it (unless the table's edge says otherwise). */
export function zoomAt(v: View, px: number, py: number, factor: number, size: Size, t: Bounds): View {
  const { min, max } = scaleLimits(size, t);
  const s = clamp(v.s * factor, min, max);
  const p = toTable(v, px, py);
  return clampView({ s, x: p.x - px / s, y: p.y - py / s }, size, t);
}

export const panBy = (v: View, dx: number, dy: number, size: Size, t: Bounds): View =>
  clampView({ s: v.s, x: v.x - dx / v.s, y: v.y - dy / v.s }, size, t);

/** Pixels per second the view should travel while a held piece rests near an edge; 0 in the middle. */
export function edgePan(pos: number, length: number): number {
  const band = Math.min(EDGE_BAND, length / 4);
  if (pos < band) return -EDGE_SPEED * clamp((band - pos) / band, 0, 1);
  if (pos > length - band) return EDGE_SPEED * clamp((pos - (length - band)) / band, 0, 1);
  return 0;
}
