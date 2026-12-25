// Canvas Kit — making a drawing fit a size: the epsilon ladder, then dropping the shortest strokes.
import { FIT_LADDER, LIMITS, RULES } from './constants';
import { encodeDrawing } from './codec';
import { normalizeDrawing, simplify } from './drawing';
import { strokeLength } from './geometry';
import type { Drawing } from './types';

export interface FitResult {
  /** the encoded string, at most maxChars long */
  encoded: string;
  /** the drawing that was encoded */
  drawing: Drawing;
  /** 1.5 when nothing had to be thinned, otherwise the ladder step that was used */
  epsilon: number;
  /** ink strokes removed because even the coarsest step did not fit */
  dropped: number;
}

/**
 * Encode; while the result is too long, re-simplify the original with the next epsilon of the ladder; if it is
 * still too long at the last step, remove the shortest remaining ink strokes (by path length, earliest first on
 * ties) until it fits. Dropping k strokes never encodes longer than dropping k − 1, so the smallest k is found by
 * bisection instead of one encode per stroke.
 */
export function fit(d: Drawing, maxChars: number, timing: boolean): FitResult {
  const base = normalizeDrawing(d);
  let encoded = encodeDrawing(base, { timing });
  if (encoded.length <= maxChars) return { encoded, drawing: base, epsilon: LIMITS.COMMIT_EPSILON, dropped: 0 };

  let thinned = base;
  let epsilon: number = LIMITS.COMMIT_EPSILON;
  for (const step of FIT_LADDER) {
    epsilon = step;
    thinned = simplify(base, step);
    encoded = encodeDrawing(thinned, { timing });
    if (encoded.length <= maxChars) return { encoded, drawing: thinned, epsilon, dropped: 0 };
  }

  // Ink strokes of the original, shortest first.
  const order = base.strokes
    .map((s, index) => ({ index, erase: s.erase === true, length: strokeLength(s, base.aspect) }))
    .filter((e) => !e.erase)
    .sort((a, b) => a.length - b.length || a.index - b.index)
    .map((e) => e.index);
  const without = (k: number): Drawing => {
    const gone = new Set(order.slice(0, k));
    return { ...thinned, strokes: thinned.strokes.filter((_, i) => !gone.has(i)) };
  };
  let lo = 1;
  let hi = order.length;
  let best = without(hi);
  let bestEncoded = encodeDrawing(best, { timing });
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    const candidate = without(mid);
    const text = encodeDrawing(candidate, { timing });
    if (text.length <= maxChars) {
      hi = mid;
      best = candidate;
      bestEncoded = text;
    } else {
      lo = mid + 1;
    }
  }
  // encodeDrawing normalises, which also drops eraser strokes left at the front once their ink is gone.
  return { encoded: bestEncoded, drawing: normalizeDrawing(best), epsilon, dropped: hi };
}

/** Encoded, timing stripped, simplified until it fits. Result length <= maxBytes (default 2048, minimum 256). */
export function previewOf(d: Drawing, maxBytes: number = LIMITS.PREVIEW_CHARS): string {
  if (!(maxBytes >= RULES.PREVIEW_MIN_CHARS)) {
    throw new RangeError(`previewOf needs at least ${RULES.PREVIEW_MIN_CHARS} bytes`);
  }
  return fit(d, Math.floor(maxBytes), false).encoded;
}
