// Board geometry (spec 4.1, 4.3): sizes, clamps, height, placement, the note's text fit. Units are board units:
// the board is always 1,000 wide, whatever the phone.
import { rng } from '@/core/gamekit';
import type { Item, ItemData, ItemKind, Pt } from './types';

export const BOARD_W = 1000;
export const EDGE = 80;
export const MIN_HEIGHT = 2400;
export const MAX_HEIGHT = 9000;
export const GROW_STEP = 500;
export const CLEARANCE = 150;
export const ITEM_CAP = 60;
export const GIFT_CAP = 65;
export const PHOTO_CAP = 20;
export const CROWDED_AT = 48;
export const NUDGE = 40;
export const TILTS = [0, 3, 6, -6, -3] as const;
export const GIFT_W = 460;

const SIZES: Record<ItemKind, { w: number; min: number; max: number; tilt: number }> = {
  note: { w: 340, min: 220, max: 640, tilt: 4 },
  doodle: { w: 400, min: 240, max: 800, tilt: 3 },
  photo: { w: 400, min: 240, max: 800, tilt: 5 },
  sticker: { w: 180, min: 110, max: 420, tilt: 10 },
};

const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export const defaultWidth = (kind: ItemKind): number => SIZES[kind].w;
export const clampWidth = (kind: ItemKind, w: number): number => clamp(w, SIZES[kind].min, SIZES[kind].max);

export function clampPos(p: Pt, height: number): Pt {
  return { x: clamp(p.x, EDGE, BOARD_W - EDGE), y: clamp(p.y, EDGE, height - EDGE) };
}

/** Photos never get taller than 4:5 or wider than 5:4 on the board. */
export const photoAspect = (pw: number, ph: number): number => clamp(pw > 0 && ph > 0 ? pw / ph : 1, 0.8, 1.25);

export type Sized = Pick<ItemData, 'w' | 'kind' | 'caption'> & { pw?: number; ph?: number };

export function itemHeight(item: Sized): number {
  const { w } = item;
  if (item.kind === 'doodle') return 1.25 * w + (item.caption ? 0.14 * w : 0);
  if (item.kind === 'photo') return 0.05 * w + (0.9 * w) / photoAspect(item.pw ?? 1, item.ph ?? 1) + 0.2 * w;
  return w;
}

export function boardHeight(items: readonly (Sized & Pick<ItemData, 'y'>)[]): number {
  let bottom = 0;
  for (const it of items) bottom = Math.max(bottom, it.y + itemHeight(it) / 2);
  return clamp(bottom + 600, MIN_HEIGHT, MAX_HEIGHT);
}

export function tiltFor(kind: ItemKind, id: string): number {
  const t = SIZES[kind].tilt;
  return rng(id).fork('tilt').int(-t, t);
}

export function nextTilt(rot: number): number {
  const i = TILTS.indexOf(rot as (typeof TILTS)[number]);
  if (i >= 0) return TILTS[(i + 1) % TILTS.length];
  return 0; // a tilt from creation: the first tap straightens it
}

/** Where a new pin aims for: the middle of what its owner is looking at. */
export function viewportTarget(scrollTop: number, viewportHeight: number, scale: number): Pt {
  return { x: BOARD_W / 2, y: (scrollTop + 0.4 * viewportHeight) / (scale || 1) };
}
/** The top band, where doodle notes land. */
export const giftTarget = (height: number): Pt => ({ x: BOARD_W / 2, y: 60 + height / 2 });

interface Box {
  w: number;
  h: number;
}
/** How much of either pin the other hides, 0 to 1 (tilt ignored). */
function covered(a: Pt, sa: Box, b: Pt, sb: Box): number {
  const x = Math.min(a.x + sa.w / 2, b.x + sb.w / 2) - Math.max(a.x - sa.w / 2, b.x - sb.w / 2);
  const y = Math.min(a.y + sa.h / 2, b.y + sb.h / 2) - Math.max(a.y - sa.h / 2, b.y - sb.h / 2);
  return x <= 0 || y <= 0 ? 0 : (x * y) / Math.min(sa.w * sa.h, sb.w * sb.h);
}

/** The whole pin on the board, with a little wood around it. Only a finger hangs a pin over the edge. */
const MARGIN = 24;
function inside(p: Pt, { w, h }: Box, height: number): Pt {
  return {
    x: Math.round(clamp(p.x, w / 2 + MARGIN, Math.max(w / 2 + MARGIN, BOARD_W - w / 2 - MARGIN))),
    y: Math.round(clamp(p.y, h / 2 + MARGIN, Math.max(h / 2 + MARGIN, height - h / 2 - MARGIN))),
  };
}

/**
 * A free place near the target: same id and board → same place, on any phone. Of the candidates that keep their
 * distance, the one that hides least of what already hangs there; the first of them when none hides anything.
 */
export function findSpot(id: string, target: Pt, others: readonly (Pt | Item)[], height: number, size?: Box): Pt {
  const r = rng(id).fork('spot');
  const candidates: Pt[] = [{ x: target.x + r.int(-140, 140), y: target.y + r.int(-60, 60) }];
  const start = r.int(0, 359);
  for (const radius of size ? [190, 380, 570] : [190, 380]) {
    for (let i = 0; i < 6; i++) {
      const a = ((start + i * 60) * Math.PI) / 180;
      candidates.push({ x: target.x + radius * Math.cos(a), y: target.y + radius * Math.sin(a) });
    }
  }
  let clear: Pt | null = null;
  let hides = Infinity;
  let best: Pt | null = null;
  let bestGap = -1;
  for (const c of candidates) {
    const at = clampPos(size ? inside(c, size, height) : { x: Math.round(c.x), y: Math.round(c.y) }, height);
    let gap = Infinity;
    for (const o of others) gap = Math.min(gap, Math.hypot(o.x - at.x, o.y - at.y));
    if (gap >= CLEARANCE) {
      const hidden = size ? others.reduce((sum, o) => sum + ('kind' in o ? covered(at, size, o, { w: o.w, h: itemHeight(o) }) : 0), 0) : 0;
      if (hidden === 0) return at;
      if (hidden < hides) [clear, hides] = [at, hidden];
    }
    if (gap > bestGap) {
      best = at;
      bestGap = gap;
    }
  }
  return clear ?? best ?? clampPos(target, height);
}

export const isCrowdedSpot = (at: Pt, others: readonly Pt[]): boolean => others.some((o) => Math.hypot(o.x - at.x, o.y - at.y) < CLEARANCE);

// ── notes ────────────────────────────────────────────────────────────────────────────────────────────────
export const NOTE_MAX = 140;
export const NOTE_COUNTER_FROM = 120;
export const CAPTION_MAX = 60;
const NOTE_BREAKS = 6;

/** Font size as a fraction of the note's width, by the length of its trimmed text. */
export function noteFontSize(length: number): number {
  if (length <= 20) return 0.17;
  if (length <= 50) return 0.12;
  if (length <= 90) return 0.095;
  return 0.078;
}

/** What is stored: trimmed, at most 140 characters, at most six line breaks (the rest become spaces). */
export function cleanNote(text: string): string {
  let breaks = 0;
  return text
    .replace(/\r\n?/g, '\n')
    .trim()
    .replace(/[ \t]*\n[ \t]*/g, () => (++breaks <= NOTE_BREAKS ? '\n' : ' '))
    .slice(0, NOTE_MAX)
    .trim();
}
export const cleanCaption = (text: string): string => text.replace(/\s+/g, ' ').trim().slice(0, CAPTION_MAX).trim();

// ── who is on the board ──────────────────────────────────────────────────────────────────────────────────
export const isOnBoard = (item: Item): boolean => !item.deletedAt && !item.washId && !item.off;

/** Why a new pin is refused, or null. Doodle notes get five places more, so a present never bounces. */
export function pinRefusal(onBoard: readonly Item[], kind: ItemKind, gift = false): 'full' | 'photos' | null {
  if (onBoard.length >= (gift ? GIFT_CAP : ITEM_CAP)) return 'full';
  if (kind === 'photo' && onBoard.filter((i) => i.kind === 'photo').length >= PHOTO_CAP) return 'photos';
  return null;
}
