// Canvas Kit — the pad's brain: clock, stroke in progress, limits, undo and clear. No React, no canvas, no timers:
// DrawPad feeds it pointer samples and paints what it reports; the unit tests drive it directly.
import { LIMITS, RULES } from './constants';
import { admit, allowance, canStartStroke, isAccidentalTouch, undoAllowed } from './constraints';
import { normalizeDrawing } from './drawing';
import { pointCount, simplifyStroke, strokeDuration, strokeLength } from './geometry';
import type { DrawerCore } from './liveCore';
import type { DrawConstraints, Drawing, DrawTool, PadLimit, Stroke } from './types';

/** What the pad paints and tells the outside world. */
export interface PadPort {
  /** point `i` of the stroke in progress was added */
  point(stroke: Stroke, i: number): void;
  /** the stroke is committed and part of `drawing` */
  settled(stroke: Stroke): void;
  /** the picture changed in a way that needs a full repaint */
  repaint(): void;
  /** the page was cleared */
  wiped(): void;
  /** the caller's onChange */
  emit(d: Drawing): void;
  limit(limit: PadLimit): void;
  /** `state()` has a new value */
  update(): void;
}

export interface PadState {
  aspect: 1 | 0.8;
  /** committed strokes on the page */
  strokes: number;
  /** a finger is down */
  drawing: boolean;
  canUndo: boolean;
  canClear: boolean;
  /** the drawing clock is running */
  running: boolean;
  /** the time limit has been reached: the pad is locked */
  timeUp: boolean;
}

/** A drawing from outside, made canonical; undefined when it is not a drawing at all. */
export function readValue(d: Drawing): Drawing | undefined {
  try {
    return normalizeDrawing(d);
  } catch {
    return undefined;
  }
}

export class PadEngine {
  drawing: Drawing;
  active: Stroke | null = null;
  constraints: DrawConstraints | undefined;
  ink: DrawerCore | null = null;
  /** clock value when it last stood still */
  private base: number;
  private startedAt: number | null = null;
  private lastSample: { x: number; y: number; clock: number } | null = null;
  private clearedPage: Stroke[] | null = null;
  private timeSaid = false;
  private cached: PadState | null = null;

  constructor(value: Drawing, constraints: DrawConstraints | undefined, private readonly now: () => number) {
    this.drawing = value;
    this.base = value.ms;
    this.constraints = constraints;
  }

  /** Set by the component before any input arrives. */
  port: PadPort | null = null;

  /** The drawing clock: starts at the first pointer-down and never pauses. */
  clock(at: number = this.now()): number {
    return this.startedAt === null ? this.base : Math.max(this.base, Math.round(this.base + at - this.startedAt));
  }

  state = (): PadState => {
    if (!this.cached) {
      const max = this.constraints?.maxMs;
      const timeUp = max !== undefined && this.clock() >= max;
      const free = undoAllowed(this.constraints) && !timeUp && !this.active;
      this.cached = {
        aspect: this.drawing.aspect,
        strokes: this.drawing.strokes.length,
        drawing: this.active !== null,
        canUndo: free && (this.drawing.strokes.length > 0 || this.clearedPage !== null),
        canClear: free && this.drawing.strokes.length > 0,
        running: this.startedAt !== null,
        timeUp,
      };
    }
    return this.cached;
  };
  private touch(): void {
    this.cached = null;
    this.port?.update();
  }

  setConstraints(c: DrawConstraints | undefined): void {
    this.constraints = c;
    this.touch();
  }

  /** Share of the ink budget that is left, the stroke in progress included; 1 when there is no budget. */
  inkLeft(): number {
    const budget = this.constraints?.inkBudget;
    if (budget === undefined) return 1;
    if (!(budget > 0)) return 0;
    const left = allowance(this.drawing, this.constraints, 0).ink ?? 0;
    const using = this.active && !this.active.erase ? Math.max(RULES.DOT_INK, strokeLength(this.active, this.drawing.aspect)) : 0;
    // Less than a dot's worth cannot be used any more: that is an empty bottle.
    return left - using < RULES.DOT_INK ? 0 : (left - using) / budget;
  }

  /** A value from outside replaces the page. A stroke in progress is dropped with the page it was on. */
  adopt(d: Drawing): void {
    this.active = null;
    this.lastSample = null;
    this.clearedPage = null;
    this.timeSaid = false;
    this.drawing = d;
    this.base = d.ms;
    this.startedAt = null;
    this.ink?.adopt(d);
    this.port?.repaint();
    this.touch();
  }

  /** The caller's shape for a page nothing has been drawn on. */
  setAspect(aspect: 1 | 0.8): void {
    if (this.drawing.strokes.length > 0 || this.active || this.drawing.aspect === aspect) return;
    this.drawing = { ...this.drawing, aspect };
    this.clearedPage = null;
    this.ink?.adopt(this.drawing);
    this.touch();
  }

  /** Finger down at a quantised point. False when no stroke starts. */
  down(x: number, y: number, at: number, tool: DrawTool): boolean {
    if (this.active) return false;
    if (tool.erase && this.drawing.strokes.length === 0) return false; // nothing to erase
    const clock = this.clock(at);
    const refused = canStartStroke(this.drawing, this.constraints, clock);
    if (refused) {
      this.say(refused);
      return false;
    }
    if (this.startedAt === null) this.startedAt = at;
    const stroke: Stroke = { color: tool.color, width: tool.width, t: clock, pts: [] };
    if (tool.erase) stroke.erase = true;
    admit(this.drawing, stroke, x, y, clock, this.constraints);
    this.active = stroke;
    this.lastSample = null;
    this.port?.point(stroke, 0);
    this.ink?.strokeStart(stroke);
    this.touch();
    return true;
  }

  move(x: number, y: number, at: number): void {
    const s = this.active;
    if (!s) return;
    const clock = this.clock(at);
    const { accepted, ended } = admit(this.drawing, s, x, y, clock, this.constraints);
    this.lastSample = accepted || ended === 'time' ? null : { x, y, clock };
    if (accepted) this.port?.point(s, pointCount(s) - 1);
    if (ended) this.finish(ended);
  }

  /** Finger up, touch cancelled, page hidden, pad made read-only: the stroke is committed as it stands. */
  up(): void {
    const s = this.active;
    if (!s) return;
    let ended: PadLimit | null = null;
    const last = this.lastSample;
    if (last) {
      const step = admit(this.drawing, s, last.x, last.y, last.clock, this.constraints, true);
      if (step.accepted) this.port?.point(s, pointCount(s) - 1);
      ended = step.ended;
    }
    this.finish(ended);
  }

  /** The time limit's timer. Safe to call early or twice. */
  expire(): void {
    const max = this.constraints?.maxMs;
    if (max === undefined || this.clock() < max) return;
    if (this.active) this.finish('time');
    else this.say('time');
    this.touch();
  }

  undo(): void {
    if (!this.state().canUndo) return;
    if (this.clearedPage) {
      this.drawing = this.page(this.clearedPage);
      this.clearedPage = null;
      this.ink?.adopt(this.drawing);
    } else {
      this.drawing = this.page(this.drawing.strokes.slice(0, -1));
      this.ink?.undo(this.drawing.strokes, this.drawing.ms);
    }
    this.port?.repaint();
    this.port?.emit(this.drawing);
    this.touch();
  }

  /** `force` is the caller's own clear (LiveInk.clear): it works whatever the rules say, and mid-stroke. */
  clear(force = false): void {
    if (!force && !this.state().canClear) return;
    this.active = null;
    this.lastSample = null;
    this.clearedPage = this.drawing.strokes.length > 0 ? this.drawing.strokes : this.clearedPage;
    this.drawing = this.page([]);
    this.ink?.wiped(this.drawing.ms);
    this.port?.wiped();
    this.port?.emit(this.drawing);
    this.touch();
  }

  private page(strokes: Stroke[]): Drawing {
    const last = strokes[strokes.length - 1];
    const end = last ? last.t + strokeDuration(last) : 0;
    const max = this.constraints?.maxMs ?? Infinity;
    return { v: 1, aspect: this.drawing.aspect, strokes, ms: Math.max(end, Math.min(this.clock(), max)) };
  }

  private finish(limit: PadLimit | null): void {
    const s = this.active;
    if (!s) return;
    this.active = null;
    this.lastSample = null;
    if (limit === null && isAccidentalTouch(s, this.drawing.aspect, this.constraints)) {
      this.ink?.strokeCancel();
      this.port?.repaint();
      this.touch();
      return;
    }
    this.clearedPage = null;
    // Smoothing shortens a line a little. Under an ink budget that would hand ink back, so the raw points stay.
    const epsilon = this.constraints?.inkBudget === undefined ? LIMITS.COMMIT_EPSILON : 0;
    this.drawing = this.page([...this.drawing.strokes, simplifyStroke(s, this.drawing.aspect, epsilon)]);
    this.port?.settled(s);
    this.ink?.strokeEnd(this.drawing.strokes, this.drawing.ms);
    this.port?.emit(this.drawing);
    this.touch();
    if (limit) this.say(limit);
  }

  private say(limit: PadLimit): void {
    if (limit === 'time') {
      if (this.timeSaid) return;
      this.timeSaid = true;
    }
    this.port?.limit(limit);
  }
}
