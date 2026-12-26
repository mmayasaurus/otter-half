// Canvas Kit — the watcher's pen: it follows the ink that has arrived in the rhythm it was drawn with.
// Pure bookkeeping; LiveCanvas supplies the frames and paints through the port.
import { flattenStroke, pointCount, settledSamples, strokeDuration } from './geometry';
import type { Polyline } from './geometry';
import type { Stroke } from './types';

/** more than this waiting: play at double speed (ms) */
export const HURRY_MS = 120;
/** more than this waiting: jump to the newest point (ms) */
export const JUMP_MS = 400;

/** Next pen position (ms into the stroke): `newest` is the last point's time, `elapsed` real time since the last frame. */
export function advancePlayout(at: number, newest: number, elapsed: number): number {
  const waiting = newest - at;
  if (waiting <= 0 || waiting > JUMP_MS) return newest;
  return Math.min(newest, at + Math.max(0, elapsed) * (waiting > HURRY_MS ? 2 : 1));
}

/** The part of the watcher's state the playout needs. */
export interface InkPage {
  aspect: 1 | 0.8;
  strokes: readonly Stroke[];
  active: Stroke | null;
}

export interface PlayoutPort {
  /** add samples from..to-1 to the page for good */
  settle(stroke: Stroke, line: Polyline, from: number, to: number): void;
  /** show samples from..to-1 for now: that end still bends. An empty range clears it. */
  loose(stroke: Stroke, line: Polyline, from: number, to: number): void;
  pen(x: number, y: number): void;
  /** the stroke is complete and fully shown */
  lift(): void;
}

interface Playing {
  index: number;
  stroke: Stroke;
  line: Polyline;
  settled: number;
  done: boolean;
  at: number;
  newest: number;
  /** samples already on the page for good */
  drawn: number;
}

export class Playout {
  private now: Playing | null = null;
  constructor(private readonly port: PlayoutPort) {}

  /**
   * The finished strokes have just been painted. Puts the stroke in progress on top as far as it has arrived, its
   * bending end loose, so only what comes next is played.
   */
  shown(page: InkPage): void {
    const s = page.active;
    if (!s || s.pts.length < 3) {
      this.now = null;
      return;
    }
    const line = flattenStroke(s, page.aspect);
    const settled = settledSamples(s, page.aspect, line);
    const newest = strokeDuration(s);
    this.now = { index: page.strokes.length, stroke: s, line, settled, done: false, at: newest, newest, drawn: settled };
    this.port.settle(s, line, 0, settled);
    this.port.loose(s, line, settled, line.length / 3);
  }

  /** New points, or the end of a stroke, have arrived. */
  append(page: InkPage): void {
    const stroke = page.active ?? page.strokes[page.strokes.length - 1];
    const index = page.active ? page.strokes.length : page.strokes.length - 1;
    if (!stroke || pointCount(stroke) === 0) return;
    if (this.now && this.now.index !== index) {
      // The next stroke has begun: the one before it is finished at once.
      const before = page.strokes[this.now.index];
      if (before) this.feed(this.now, before, page.aspect, true);
      this.finish();
      this.now = null;
    }
    this.now ??= { index, stroke, line: [], settled: 0, done: false, at: 0, newest: 0, drawn: 0 };
    this.feed(this.now, stroke, page.aspect, page.active === null);
  }

  /** One frame later. True while there is ink left to play. */
  advance(elapsed: number): boolean {
    const p = this.now;
    if (!p) return false;
    p.at = advancePlayout(p.at, p.newest, elapsed);
    this.show(p);
    if (p.at < p.newest) return true;
    if (p.done) {
      this.port.lift();
      this.now = null;
    }
    return false;
  }

  /** Show everything that has arrived right now. */
  finish(): void {
    const p = this.now;
    if (!p) return;
    p.at = p.newest;
    this.advance(0);
  }

  private feed(p: Playing, stroke: Stroke, aspect: number, done: boolean): void {
    p.stroke = stroke;
    p.done = done;
    p.line = flattenStroke(stroke, aspect);
    p.newest = strokeDuration(stroke);
    p.settled = done ? p.line.length / 3 : settledSamples(stroke, aspect, p.line);
  }

  private show(p: Playing): void {
    const count = p.line.length / 3;
    let due = p.drawn;
    // At the end everything is due: sums of fractions must not hold back the last sample.
    if (p.at >= p.newest) due = count;
    else while (due < count && p.line[due * 3 + 2] <= p.at) due++;
    const solid = Math.min(due, p.settled);
    if (solid > p.drawn) {
      this.port.settle(p.stroke, p.line, p.drawn, solid);
      p.drawn = solid;
    }
    this.port.loose(p.stroke, p.line, p.drawn, Math.max(due, p.drawn));
    if (due > 0) this.port.pen(p.line[due * 3 - 3], p.line[due * 3 - 2]);
  }
}
