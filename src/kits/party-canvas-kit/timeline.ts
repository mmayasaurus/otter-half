// Canvas Kit — replay timing: the timeline of a drawing and the flattened, timed strokes a replay draws.
import { LIMITS, RULES } from './constants';
import { flattenStroke, pointCount, strokeDuration } from './geometry';
import type { Polyline } from './geometry';
import type { Drawing, Stroke, Timeline } from './types';

function cappedDuration(stroke: Stroke, holdCap: number): number {
  const p = stroke.pts;
  let ms = 0;
  for (let i = 5; i < p.length; i += 3) ms += Math.min(p[i], holdCap);
  return ms;
}

/**
 * Strokes in order. dur_k is the sum of the stroke's dt, each capped at holdCap. start_0 = 0 and
 * start_k = start_(k-1) + dur_(k-1) + min(max(0, gap_k), gapCap), where gap_k = t_k − (t_(k-1) + raw duration of
 * stroke k-1). total = start_last + dur_last. With both caps at Infinity the timeline is the recording, shifted
 * to start at 0.
 */
export function buildTimeline(d: Drawing, gapCap: number = LIMITS.GAP_CAP, holdCap: number = LIMITS.HOLD_CAP): Timeline {
  const strokes: { start: number; dur: number }[] = [];
  let start = 0;
  for (let k = 0; k < d.strokes.length; k++) {
    const s = d.strokes[k];
    if (k > 0) {
      const prev = d.strokes[k - 1];
      const gap = s.t - (prev.t + strokeDuration(prev));
      start = strokes[k - 1].start + strokes[k - 1].dur + Math.min(Math.max(0, gap), gapCap);
    }
    strokes.push({ start, dur: cappedDuration(s, holdCap) });
  }
  const last = strokes[strokes.length - 1];
  return { total: last ? last.start + last.dur : 0, strokes };
}

/** True when the drawing carries no timing at all (a decoded preview): nothing to play back. */
export function isUntimed(d: Drawing): boolean {
  for (const s of d.strokes) {
    if (s.t !== 0) return false;
    for (let i = 5; i < s.pts.length; i += 3) if (s.pts[i] !== 0) return false;
  }
  return true;
}

export interface ReplayStroke {
  stroke: Stroke;
  /** timeline time of the first sample */
  start: number;
  /** timeline time of the last sample */
  end: number;
  /** x, y, time triples; time is on the timeline (ms), non-decreasing */
  line: Polyline;
}
export interface ReplayPlan {
  total: number;
  strokes: ReplayStroke[];
}

/** Everything a replay needs: each stroke flattened, with sample times placed on the capped timeline. */
export function planReplay(d: Drawing, gapCap: number = LIMITS.GAP_CAP, holdCap: number = LIMITS.HOLD_CAP): ReplayPlan {
  const timeline = buildTimeline(d, gapCap, holdCap);
  const strokes = d.strokes.map((stroke, k) => {
    const { start, dur } = timeline.strokes[k];
    const n = pointCount(stroke);
    const times = new Array<number>(n);
    let acc = start;
    for (let i = 0; i < n; i++) {
      acc += i === 0 ? 0 : Math.min(stroke.pts[i * 3 + 2], holdCap);
      times[i] = acc;
    }
    return { stroke, start, end: start + dur, line: flattenStroke(stroke, d.aspect, RULES.FLATTEN_STEP, times) };
  });
  return { total: timeline.total, strokes };
}

export interface ReplayCursor {
  /** strokes 0..done-1 are complete at this time */
  done: number;
  /** index of the stroke being drawn, or -1 between strokes */
  drawing: number;
  /** samples of the stroke being drawn that are due (count of triples) */
  samples: number;
  /** pen position inside the segment after the last due sample (quantised coordinates), when mid-stroke */
  pen: { x: number; y: number } | null;
}

/** Where a replay stands at timeline time T: which strokes are whole, and how much of the current one is due. */
export function cursorAt(plan: ReplayPlan, T: number): ReplayCursor {
  let done = 0;
  while (done < plan.strokes.length && plan.strokes[done].end <= T) done++;
  if (done >= plan.strokes.length || plan.strokes[done].start > T) {
    return { done, drawing: -1, samples: 0, pen: null };
  }
  const line = plan.strokes[done].line;
  const count = line.length / 3;
  // binary search: number of samples with time <= T
  let lo = 0;
  let hi = count;
  while (lo < hi) {
    const mid = (lo + hi) >> 1;
    if (line[mid * 3 + 2] <= T) lo = mid + 1;
    else hi = mid;
  }
  const samples = lo;
  if (samples === 0) return { done, drawing: done, samples: 0, pen: null };
  if (samples >= count) return { done, drawing: done, samples: count, pen: { x: line[count * 3 - 3], y: line[count * 3 - 2] } };
  const a = (samples - 1) * 3;
  const b = samples * 3;
  const span = line[b + 2] - line[a + 2];
  const f = span > 0 ? (T - line[a + 2]) / span : 0;
  return {
    done,
    drawing: done,
    samples,
    pen: { x: line[a] + (line[b] - line[a]) * f, y: line[a + 1] + (line[b + 1] - line[a + 1]) * f },
  };
}
