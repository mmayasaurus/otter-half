// The render window: only rows [start, end) of the merged list are mounted (spec 4.1).
import { WINDOW_INITIAL, WINDOW_MAX, WINDOW_STEP } from '../model';

export interface Win { start: number; end: number }

const clampWin = (w: Win, total: number): Win => {
  const end = Math.min(Math.max(0, w.end), total);
  const start = Math.min(Math.max(0, w.start), end);
  return { start, end };
};

/** The last WINDOW_INITIAL rows. */
export function tail(total: number): Win {
  return { start: Math.max(0, total - WINDOW_INITIAL), end: total };
}

export function atTail(w: Win, total: number): boolean {
  return w.end >= total;
}

/** Beyond WINDOW_MAX rows the far end is trimmed: keep 'top' drops rows from the bottom, and vice versa. */
export function trim(w: Win, keep: 'top' | 'bottom'): Win {
  if (w.end - w.start <= WINDOW_MAX) return w;
  return keep === 'top' ? { start: w.start, end: w.start + WINDOW_MAX } : { start: w.end - WINDOW_MAX, end: w.end };
}

/** A sentinel was reached: grow by WINDOW_STEP that way and trim the other end. */
export function grow(w: Win, total: number, dir: 'up' | 'down'): Win {
  const next = dir === 'up' ? { start: w.start - WINDOW_STEP, end: w.end } : { start: w.start, end: w.end + WINDOW_STEP };
  return trim(clampWin(next, total), dir === 'up' ? 'top' : 'bottom');
}

/** Jumping to row i mounts [i − 40, i + 120). */
export function around(i: number, total: number): Win {
  return clampWin({ start: i - 40, end: i + 120 }, total);
}

/**
 * The list changed (rows appended, an older month prepended, a late message inserted): keep the same rows
 * mounted. A window that was at the tail follows the tail.
 */
export function reanchor(w: Win, prevKeys: readonly string[], nextKeys: readonly string[]): Win {
  const total = nextKeys.length;
  if (prevKeys.length === 0) return tail(total);
  const index = new Map<string, number>();
  nextKeys.forEach((k, i) => index.set(k, i));
  const wasTail = atTail(w, prevKeys.length);

  let start = -1;
  for (let i = w.start; i < w.end && i < prevKeys.length; i++) {
    const at = index.get(prevKeys[i]!);
    if (at !== undefined) {
      start = at;
      break;
    }
  }
  if (start < 0) return tail(total);
  if (wasTail) return trim({ start, end: total }, 'bottom');

  let end = -1;
  for (let i = Math.min(w.end, prevKeys.length) - 1; i >= w.start; i--) {
    const at = index.get(prevKeys[i]!);
    if (at !== undefined) {
      end = at + 1;
      break;
    }
  }
  return trim(clampWin({ start, end: Math.max(end, start) }, total), 'top');
}
