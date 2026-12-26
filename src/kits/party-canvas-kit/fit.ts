// Canvas Kit — making a drawing fit a size: the epsilon ladder, then dropping the shortest strokes.
import { FIT_LADDER, LIMITS, RULES } from './constants';
import { encodeDrawing } from './codec';
import { normalizeDrawing, simplify } from './drawing';
import { pointCount, strokeLength } from './geometry';
import type { Drawing, Stroke } from './types';

export interface FitResult {
  /** the encoded string, at most maxChars long */
  encoded: string;
  /** the drawing that was encoded */
  drawing: Drawing;
  /** 1.5 when nothing had to be thinned, otherwise the ladder step that was used */
  epsilon: number;
  /** strokes removed because even the coarsest step did not fit */
  dropped: number;
}

/**
 * Every stroke except the longest ink stroke, in the order they may go: shortest first, ink and eraser strokes in step
 * (when half of the ink is gone, half of the erasing is gone too). Dropping only ink would leave a page of eraser strokes
 * with nothing under them; dropping only eraser strokes would bring back what was wiped away.
 */
function dropOrder(d: Drawing): number[] {
  const byLength = (erase: boolean): number[] => d.strokes
    .map((s, index) => ({ index, erase: s.erase === true, length: strokeLength(s, d.aspect) }))
    .filter((e) => e.erase === erase)
    .sort((a, b) => a.length - b.length || a.index - b.index)
    .map((e) => e.index);
  const ink = byLength(false);
  const rubbed = byLength(true);
  const inStep = (list: number[]) => list.map((index, k) => ({ index, share: (k + 1) / list.length }));
  return [...inStep(ink).slice(0, -1), ...inStep(rubbed)]
    .sort((a, b) => a.share - b.share || a.index - b.index)
    .map((e) => e.index);
}

/** The stroke on `count` evenly spread points, both ends included. Its duration does not change. */
function thinTo(s: Stroke, count: number): Stroke {
  const last = pointCount(s) - 1;
  const pts: number[] = [];
  let from = 0;
  for (let k = 0; k < count; k++) {
    const i = Math.round((k * last) / (count - 1));
    let dt = 0;
    for (let m = from; m <= i; m++) dt += s.pts[m * 3 + 2];
    pts.push(s.pts[i * 3], s.pts[i * 3 + 1], dt);
    from = i + 1;
  }
  return { ...s, pts };
}

/**
 * Encode; while the result is too long, re-simplify the original with the next epsilon of the ladder; if it is
 * still too long at the last step, drop strokes (see `dropOrder`) until it fits. Dropping k strokes never encodes
 * longer than dropping k − 1, so the smallest k is found by bisection instead of one encode per stroke. The longest
 * ink stroke always stays, on fewer points if it must: a page with a drawing on it never comes out blank.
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

  const order = dropOrder(base);
  const without = (k: number): FitResult => {
    const gone = new Set(order.slice(0, k));
    // Normalising also drops eraser strokes left at the front once their ink is gone.
    const drawing = normalizeDrawing({ ...thinned, strokes: thinned.strokes.filter((_, i) => !gone.has(i)) });
    return { encoded: encodeDrawing(drawing, { timing }), drawing, epsilon, dropped: k };
  };
  let lo = 1;
  let hi = order.length;
  let best = without(hi);
  while (best.encoded.length <= maxChars && lo < hi) {
    const mid = (lo + hi) >> 1;
    const candidate = without(mid);
    if (candidate.encoded.length <= maxChars) {
      hi = mid;
      best = candidate;
    } else {
      lo = mid + 1;
    }
  }
  // One line is left and it is still too long.
  while (best.encoded.length > maxChars) {
    const { drawing } = best;
    const line = drawing.strokes[0];
    const count = Math.floor(pointCount(line) * 0.9);
    if (count < 2) break; // two points take a few characters: every size this kit accepts holds them
    const fewer = { ...drawing, strokes: [thinTo(line, count)] };
    best = { ...best, encoded: encodeDrawing(fewer, { timing }), drawing: fewer };
  }
  return best;
}

/** Encoded, timing stripped, simplified until it fits. Result length <= maxBytes (default 2048, minimum 256). */
export function previewOf(d: Drawing, maxBytes: number = LIMITS.PREVIEW_CHARS): string {
  if (!(maxBytes >= RULES.PREVIEW_MIN_CHARS)) {
    throw new RangeError(`previewOf needs at least ${RULES.PREVIEW_MIN_CHARS} bytes`);
  }
  return fit(d, Math.floor(maxBytes), false).encoded;
}
