// Which rows of a long list are worth drawing (spec 4.8).
export const OVERSCAN = 6;

/** Row tops, with the total height as one extra last entry. */
export function offsetsOf(count: number, heightOf: (index: number) => number): number[] {
  const out = [0];
  for (let i = 0; i < count; i++) out.push(out[i]! + heightOf(i));
  return out;
}

/** The last row whose top is at or above `y`. */
function rowAt(offsets: readonly number[], y: number): number {
  let lo = 0;
  let hi = offsets.length - 2;
  while (lo < hi) {
    const mid = (lo + hi + 1) >> 1;
    if (offsets[mid]! <= y) lo = mid;
    else hi = mid - 1;
  }
  return lo;
}

/** First and last row to render, both included; null when there is nothing to show. */
export function visibleRange(offsets: readonly number[], scrollTop: number, viewportHeight: number, overscan = OVERSCAN): readonly [number, number] | null {
  const count = offsets.length - 1;
  if (count <= 0) return null;
  const top = Math.max(0, scrollTop);
  const first = rowAt(offsets, top);
  const last = rowAt(offsets, Math.max(top, top + viewportHeight - 1));
  return [Math.max(0, first - overscan), Math.min(count - 1, last + overscan)];
}
