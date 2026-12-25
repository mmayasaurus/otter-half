// The solo browse (spec 3.4): one seeded order per member, a place in it, and only cards that may be shown. Pure.
import { rng } from '@/core/gamekit';

export interface PonderPlace {
  shuffleN: number;
  /** position in the whole order, whatever the depth chips say */
  index: number;
  depths: number[];
}

export const PONDER_START: PonderPlace = { shuffleN: 0, index: 0, depths: [1, 2, 3] };

export function ponderOrder(ids: readonly string[], meId: string, shuffleN: number): string[] {
  return rng(`${meId}:${shuffleN}`).shuffle([...ids].sort());
}

/** The first showable card at or after `from` (or at or before it, going back). -1 = none that way. */
export function findFrom(order: readonly string[], ok: ReadonlySet<string>, from: number, dir: 1 | -1): number {
  for (let i = Math.max(0, Math.min(from, order.length - 1)); i >= 0 && i < order.length; i += dir) if (ok.has(order[i]!)) return i;
  return -1;
}

/** Where "Next" leads. Past the end the pile is shuffled again. */
export function nextPlace(order: readonly string[], ok: ReadonlySet<string>, p: PonderPlace): PonderPlace {
  const at = p.index + 1 < order.length ? findFrom(order, ok, p.index + 1, 1) : -1;
  return at >= 0 ? { ...p, index: at } : { ...p, shuffleN: p.shuffleN + 1, index: 0 };
}

/** Where "Back" leads; null at the start. */
export function prevPlace(order: readonly string[], ok: ReadonlySet<string>, p: PonderPlace): PonderPlace | null {
  const at = p.index > 0 ? findFrom(order, ok, p.index - 1, -1) : -1;
  return at >= 0 ? { ...p, index: at } : null;
}
