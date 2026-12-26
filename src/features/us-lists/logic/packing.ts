// Packing lists (spec 4.12): scaling countables by nights and picking "like last time". Pure.
import type { BatchOp } from '@/core/sdk';
import { COLL } from '../constants';
import type { TemplateDoc, TripTag } from '../types';
import { baseOf } from './amounts';
import type { ItemRow } from './itemState';
import { statedAmounts } from './itemState';

const clamp = (n: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, n));

/** Rescale a quantity from an earlier trip: proportional to nights, between 1 and 10. */
export function scaleFromTrip(q0: number, nights0: number, nights: number): number {
  return clamp(Math.round((q0 * nights) / Math.max(1, nights0)), 1, 10);
}

/** A fresh countable: one a night plus a spare (max 8), or one every other night plus a spare (max 5). */
export function scaleFresh(nights: number, rate: 1 | 0.5): number {
  return rate === 1 ? Math.min(nights + 1, 8) : Math.min(Math.ceil(nights / 2) + 1, 5);
}

/** Jaccard overlap of two tag sets (0 when either is empty). */
export function tagScore(a: readonly TripTag[], b: readonly TripTag[]): number {
  const A = new Set(a);
  const B = new Set(b);
  if (A.size === 0 || B.size === 0) return 0;
  let inter = 0;
  for (const t of A) if (B.has(t)) inter++;
  return inter / (A.size + B.size - inter);
}

/** "Like last time": the trip snapshot with the best tag overlap (must be > 0), newest on ties. */
export function bestTrip<T extends { id: string; data: TemplateDoc }>(templates: readonly T[], tags: readonly TripTag[]): T | null {
  let best: T | null = null;
  let bestScore = 0;
  for (const t of templates) {
    if (t.data.source !== 'trip' || t.data.deletedAt != null || !Array.isArray(t.data.items)) continue;
    const score = tagScore(t.data.tags ?? [], tags);
    if (score <= 0) continue;
    if (!best || score > bestScore || (score === bestScore && t.data.at > best.data.at)) {
      best = t;
      bestScore = score;
    }
  }
  return best;
}

/**
 * "Rescale countables?" after the nights changed: each perNight row reaches its new total through the
 * stepper delta. Nobody's own number is touched, so it works whichever of us typed it.
 */
export function planRescale(rows: readonly ItemRow[], oldNights: number, newNights: number): BatchOp[] {
  const ops: BatchOp[] = [];
  for (const r of rows) {
    if (!r.view.visible || r.data.perNight !== true || r.view.qty == null) continue;
    const target = scaleFromTrip(r.view.qty, oldNights, newNights);
    const stated = statedAmounts(r.data, r.view.adders)[0] ?? { qty: 1 };
    const adj = baseOf({ qty: target, unit: r.view.unit }) - baseOf(stated);
    ops.push({ op: 'merge', coll: COLL.items, id: r.id, patch: { adj: adj || null } });
  }
  return ops;
}

/** "🧳 4 nights · Beach, City" */
export function tripLine(nights: number, tags: readonly TripTag[], labels: Record<TripTag, string>): string {
  const n = `${nights} ${nights === 1 ? 'night' : 'nights'}`;
  return tags.length ? `${n} · ${tags.map((t) => labels[t]).join(', ')}` : n;
}
