// The moving picture of a board, without React: a queue of timelines, one clock, the feedback that goes with
// them (sound, haptics, flecks, shake) and the drawing. It asks for an animation frame only while something
// moves; at rest it requests none.
import { isCalmEffects, playChainPop, shakeOffset, shakeSpec, boardTheme, fitBoard, cellAtPoint, type BoardLayout, type ShakeSize } from '@/kits/arcade-board-kit';
import { haptics, sfx } from '@/core/fx';
import { createParticles, type Particles, type Surface } from '@/core/gamekit';
import { type Bytes, colOf, hasTile, isFreeTile, rowOf } from '../board';
import { SG_SIZE } from '../constants';
import type { BoardBeat, CurrentSpec, Move, SgState, Step } from '../types';
import {
  fleckColors, type Floor, floorFor, paintCurrentTabs, paintDrift, paintFire, paintGlow, paintHits, paintLost, paintMounds,
  paintPieces, paintRing, paintWon,
} from './paint';
import { clearSprites } from './sprites';
import { buildTimeline, catchUpRate, type Cue, posesAt, restingPoses, type Segment, type Timeline } from './timeline';

export interface Look {
  current?: CurrentSpec;
  /** The current shifts on the next move. */
  due: boolean;
  status: SgState['status'];
  big: boolean;
  tintFor?: (glass: number) => 'mine' | 'theirs' | null;
  tint: { mine: string; theirs: string };
}

export interface ViewEvents {
  onBeat(beat: BoardBeat): void;
  onPop(x: number, y: number, points: number, chain: number): void;
  onCurrent(row: number, y: number): void;
  onReshuffle(): void;
  /** The queue has emptied and the board stands still. */
  onDone(): void;
}

interface Playing { timeline: Timeline; t: number; cue: number; rate: number; target: Bytes; quiet: boolean; }

const HINT_MS = 1200;
const PULSE_MS = 900;
const MAX_FRAME_MS = 64;

const sameBoard = (a: Bytes, b: Bytes): boolean => a.length === b.length && a.every((c, i) => c === b[i]);

export class BoardView {
  selected: number | null = null;
  cursor: number | null = null;
  layout: BoardLayout | null = null;
  private surface: Surface | null = null;
  private floor: Floor | null = null;
  private board: Bytes;
  private queue: Playing[] = [];
  private grab: { cell: number; dx: number; dy: number } | null = null;
  /** Where the finger let go of the piece, blended away during the swap that follows. */
  private carry: { cell: number; dx: number; dy: number } | null = null;
  private spring: { cell: number; dx: number; dy: number; t: number } | null = null;
  private hint: { move: Move; t: number } | null = null;
  /** The row is lit for a coming shift. Follows `look.due`, but only once the board has caught up with the rules. */
  private due = false;
  private pulse = PULSE_MS;
  private glow = { chain: 0, heat: 0 };
  private shake: { spec: { ms: number; px: number }; t: number } | null = null;
  private flecks: Particles = createParticles({ max: 150 });
  private raf = 0;
  private last = 0;

  constructor(board: Bytes, private look: Look, private events: ViewEvents) {
    this.board = board.slice();
    this.due = look.due;
  }

  // ---------- surface ----------

  attach(surface: Surface): void {
    const cell = this.layout?.cell;
    this.surface = surface;
    this.layout = fitBoard(SG_SIZE, { w: surface.cssWidth, h: surface.cssHeight }, { pad: 6, maxCell: 76 });
    if (cell !== this.layout.cell) clearSprites();
    this.redraw();
  }
  detach(): void {
    if (this.raf) cancelAnimationFrame(this.raf);
    this.raf = 0;
    this.surface = null;
    this.floor = null;
    this.flecks.clear();
  }
  get ready(): boolean { return this.surface !== null; }

  /** Viewport pixels to board pixels. */
  toBoard(clientX: number, clientY: number): { x: number; y: number } {
    return this.surface?.toLogical(clientX, clientY) ?? { x: clientX, y: clientY };
  }
  get playing(): boolean { return this.queue.length > 0; }

  /** Everything the painter reads from props. Redraws only when something changed. */
  setLook(look: Look): void {
    this.look = look;
    if (!this.playing) this.lightRow();
    this.redraw();
  }

  private lightRow(): void {
    if (this.look.due && !this.due && !isCalmEffects()) this.pulse = 0;
    this.due = this.look.due;
  }

  cellAt(x: number, y: number): number | null {
    if (!this.layout) return null;
    // A finger on the frame still means the cell beside it.
    const { x: ox, y: oy, w, h } = this.layout;
    const px = Math.min(ox + w - 0.5, Math.max(ox, x));
    const py = Math.min(oy + h - 0.5, Math.max(oy, y));
    if (Math.abs(px - x) > 8 || Math.abs(py - y) > 8) return null;
    const at = cellAtPoint(this.layout, px, py);
    return at ? at.row * SG_SIZE.cols + at.col : null;
  }

  // ---------- content ----------

  /** Put a board on screen at once and forget anything still playing. */
  show(board: Bytes): void {
    const was = this.playing;
    this.queue = [];
    this.board = board.slice();
    this.grab = this.carry = this.spring = this.hint = null;
    this.flecks.clear();
    this.shake = null;
    this.glow.heat = 0;
    this.lightRow();
    this.redraw();
    if (was) this.events.onDone();
  }

  /** Animate the steps that lead to `target`. Steps that start from some other board are not acted out: `target` is shown. */
  play(steps: readonly Step[], target: Bytes): void {
    const from = this.queue.length ? this.queue[this.queue.length - 1].timeline.final : this.board;
    const timeline = buildTimeline(from, steps, { calm: isCalmEffects() });
    this.hint = null;
    if (!this.carry) this.grab = null; // the board is moving under a finger that has not committed yet
    this.queue.push({ timeline, t: 0, cue: 0, rate: 1, target: target.slice(), quiet: false });
    if (!this.ready || !sameBoard(timeline.final, target)) return this.show(target);
    this.wake();
  }

  /** A touch during a cascade: finish what is playing within 150 ms, without the per-step sounds. */
  fastForward(): void {
    const left = this.queue.reduce((sum, p) => sum + p.timeline.total - p.t, 0);
    if (left <= 0) return;
    const rate = catchUpRate(left);
    for (const p of this.queue) { p.rate = Math.max(p.rate, rate); p.quiet = true; }
  }

  // ---------- hands ----------

  press(cell: number, dx: number, dy: number): void {
    this.hint = this.spring = null;
    this.grab = { cell, dx, dy };
    this.redraw();
  }
  /** `committed` keeps the offset so the swap starts from where the finger left the piece. */
  release(committed: boolean): void {
    if (committed) this.carry = this.grab;
    else if (this.grab && (this.grab.dx || this.grab.dy)) { this.spring = { ...this.grab, t: 0 }; this.wake(); }
    this.grab = null;
    this.redraw();
  }
  /** After a commit: if the parent answered without steps, let the piece spring back. */
  settleCarry(): void {
    if (this.carry && !this.playing) { this.spring = { ...this.carry, t: 0 }; this.carry = null; this.wake(); }
  }
  lean(move: Move): void { this.hint = { move, t: 0 }; this.wake(); }
  stopLean(): void { if (this.hint) { this.hint = null; this.redraw(); } }

  // ---------- clock ----------

  redraw(): void { this.wake(); }

  private wake(): void {
    if (this.raf || !this.surface) return;
    this.last = 0;
    this.raf = requestAnimationFrame(this.frame);
  }

  private frame = (now: number): void => {
    this.raf = 0;
    const dt = this.last ? Math.min(MAX_FRAME_MS, now - this.last) : 0;
    const moving = this.advance(dt);
    this.last = now;
    this.draw();
    if (moving && this.surface && !this.raf) this.raf = requestAnimationFrame(this.frame);
  };

  /** Moves every clock on. True while another frame is needed. */
  private advance(dt: number): boolean {
    let left = dt;
    let finished = false;
    while (this.queue.length > 0) {
      const p = this.queue[0];
      p.t += left * p.rate;
      while (p.cue < p.timeline.cues.length && p.timeline.cues[p.cue].at <= p.t) this.cue(p.timeline.cues[p.cue++], p);
      if (this.carry && p.t >= (p.timeline.segments[0]?.end ?? 0)) this.carry = null;
      if (p.t < p.timeline.total) break;
      left = (p.t - p.timeline.total) / p.rate;
      this.board = p.target; // any drift between the drawing and the rules ends here
      this.queue.shift();
      finished = this.queue.length === 0;
    }
    const s = dt / 1000;
    if (this.spring && (this.spring.t += dt) >= 140) this.spring = null;
    if (this.hint && (this.hint.t += dt) >= HINT_MS) this.hint = null;
    if (finished) this.lightRow();
    if (this.pulse < PULSE_MS) this.pulse += dt;
    if (this.glow.heat > 0) this.glow.heat = Math.max(0, this.glow.heat - s * 1.4);
    if (this.shake && (this.shake.t += dt) >= this.shake.spec.ms) this.shake = null;
    if (this.flecks.count > 0) this.flecks.update(s);
    if (finished) this.events.onDone();
    return this.queue.length > 0 || this.spring !== null || this.hint !== null || this.pulse < PULSE_MS
      || this.glow.heat > 0 || this.shake !== null || this.flecks.count > 0;
  }

  private centre(cell: number): { x: number; y: number } {
    const l = this.layout;
    return l ? { x: l.x + (colOf(cell) + 0.5) * l.cell, y: l.y + (rowOf(cell) + 0.5) * l.cell } : { x: 0, y: 0 };
  }
  private rattle(size: ShakeSize): void {
    const spec = shakeSpec(size);
    if (spec) this.shake = { spec, t: 0 };
  }

  private cue(cue: Cue, p: Playing): void {
    const loud = !p.quiet;
    const calm = p.timeline.calm;
    switch (cue.k) {
      case 'invalid': if (loud) sfx.play('error', { volume: 0.35 }); break;
      case 'pop': {
        // When hurrying, only the last pop of the cascade is heard.
        const lastPop = !p.timeline.cues.slice(p.cue).some((c) => c.k === 'pop');
        if (loud || lastPop) playChainPop(cue.chain - 1);
        if (cue.chain > 1) this.glow = { chain: cue.chain, heat: 1 };
        if (cue.chain === 3) this.events.onBeat('chain3');
        if (cue.chain === 5) { this.events.onBeat('chain5'); this.rattle('medium'); }
        const touched = cue.cells.length ? cue.cells : cue.hits;
        if ((loud || lastPop) && cue.points > 0 && touched.length) {
          let x = 0;
          let y = 0;
          for (const c of touched) { const at = this.centre(c); x += at.x; y += at.y; }
          this.events.onPop(x / touched.length, y / touched.length, cue.points, cue.chain);
        }
        if (calm || !loud) break;
        const each = Math.max(6, Math.min(10, Math.floor(60 / Math.max(1, cue.cells.length))));
        cue.cells.forEach((c, k) => {
          const at = this.centre(c);
          this.flecks.emit({ ...at, count: each, color: fleckColors(cue.bits[k]), shape: 'square', speed: [40, 150], life: [0.25, 0.55], size: [2.5, 5], gravity: 260, spin: [-8, 8] });
        });
        for (const c of cue.sand) this.flecks.emit({ ...this.centre(c), count: 5, color: ['#EBD196', '#C9A45C'], speed: [20, 70], life: [0.25, 0.5], size: [3, 6], radius: 8, drag: 3 });
        break;
      }
      case 'fire':
        this.events.onBeat(cue.combo ? 'combo' : 'special');
        if (cue.combo) this.rattle('medium');
        else if (cue.special === 'whirlpool') this.rattle('small');
        if (loud) {
          sfx.play(cue.special === 'moonstone' ? 'combo' : cue.special === 'whirlpool' ? 'splash' : 'whoosh', { volume: 0.8 });
          haptics.medium();
        }
        break;
      case 'made': if (loud) sfx.play('success', { volume: 0.35 }); break;
      case 'sink': {
        const at = this.centre(cue.cells[0]);
        if (loud) sfx.play('splash');
        this.events.onPop(at.x, at.y, cue.points, 1);
        if (!calm) for (const c of cue.cells) this.flecks.emit({ ...this.centre(c), count: 12, color: ['#CDEBE6', '#FFFFFF'], speed: [60, 150], angle: -Math.PI / 2, spread: 2.2, gravity: 420, size: [3, 6] });
        break;
      }
      case 'current':
        if (loud) sfx.play('slide');
        this.events.onBeat('current');
        this.events.onCurrent(cue.row, this.centre(cue.row * SG_SIZE.cols).y);
        break;
      case 'reshuffle':
        if (loud) sfx.play('flip');
        this.events.onBeat('reshuffle');
        this.events.onReshuffle();
        break;
      case 'finale': { const at = this.centre(cue.cell); this.events.onPop(at.x, at.y, cue.points, 1); break; }
      case 'end':
        this.events.onBeat(cue.status);
        if (cue.status === 'won') { sfx.play('win'); haptics.success(); }
        break;
    }
  }

  // ---------- drawing ----------

  private segment(p: Playing): Segment | null {
    const list = p.timeline.segments;
    return list.find((seg) => p.t < seg.end) ?? list[list.length - 1] ?? null;
  }

  private draw(): void {
    const { surface, layout, look } = this;
    if (!surface || !layout) return;
    const { ctx, dpr } = surface;
    const night = boardTheme() === 'night';
    const calm = isCalmEffects();
    const p = this.queue[0];
    const seg = p ? this.segment(p) : null;
    const t = p && seg ? Math.min(p.t, seg.end) - seg.start : 0;
    const tiles = seg ? (t >= seg.floorAt ? seg.after : seg.before) : this.board;
    const poses = seg && p ? posesAt(seg, t, p.timeline.calm) : restingPoses(this.board);
    this.floor = floorFor(this.floor, tiles, layout, dpr, surface.cssWidth, surface.cssHeight, look.current, this.due);

    surface.begin();
    ctx.save();
    if (this.shake) { const o = shakeOffset(this.shake.spec, this.shake.t); ctx.translate(o.dx, o.dy); }
    ctx.drawImage(this.floor.canvas, 0, 0, surface.cssWidth, surface.cssHeight);

    ctx.save();
    ctx.beginPath();
    ctx.rect(layout.x - 1, layout.y - 1, layout.w + 2, layout.h + 2);
    ctx.clip();
    const px = Math.round(layout.cell * dpr);
    const first = seg !== null && p?.timeline.segments[0] === seg;
    const settle = seg && first ? 1 - Math.min(1, t / Math.max(1, seg.end - seg.start)) : 0;
    const lift = this.spring ? 1 - this.spring.t / 140 : 0;
    const sway = this.hint ? Math.sin((this.hint.t / HINT_MS) * Math.PI * 2) ** 2 * 6 : 0;
    paintPieces(ctx, layout, tiles, poses, {
      px, night, big: look.big, tintFor: look.tintFor, tint: look.tint,
      nudge: (cell) => {
        if (seg) {
          const c = this.carry;
          // The swapped piece ends up on the other cell, so its offset is measured from where it started.
          if (!c || !first) return null;
          const m = seg.motions.find((q) => q.row0 * 7 + q.col0 === c.cell);
          const mine = m && (m.kind === 'refuse' ? c.cell : m.row1 * 7 + m.col1) === cell;
          return mine ? { dx: c.dx * settle, dy: c.dy * settle } : null;
        }
        if (this.grab?.cell === cell) return this.grab;
        if (this.spring?.cell === cell) return { dx: this.spring.dx * lift, dy: this.spring.dy * lift };
        if (this.hint && !calm && (cell === this.hint.move.a || cell === this.hint.move.b)) {
          const other = cell === this.hint.move.a ? this.hint.move.b : this.hint.move.a;
          return { dx: (colOf(other) - colOf(cell)) * sway, dy: (rowOf(other) - rowOf(cell)) * sway };
        }
        if (look.current && this.due && !calm && rowOf(cell) === look.current.row && isFreeTile(this.board[cell])) {
          return { dx: 2 * look.current.dir, dy: 0 };
        }
        return null;
      },
    });
    paintMounds(ctx, layout, tiles, px, night);
    if (seg) {
      if (seg.hits.length) paintHits(ctx, layout, seg.before, seg.hits, Math.min(1, t / 160));
      if (seg.current && !p?.timeline.calm) paintDrift(ctx, layout, seg.current.row, seg.current.dir, Math.min(1, t / 320));
      for (const fire of seg.fires) {
        if (t >= fire.start && t < fire.end) paintFire(ctx, layout, fire, (t - fire.start) / (fire.end - fire.start), p?.timeline.calm ?? calm);
      }
      if (seg.status === 'won') paintWon(ctx, layout, t / 400);
      if (seg.status === 'lost') paintLost(ctx, layout, t / 400, night);
    } else if (look.status === 'lost') paintLost(ctx, layout, 1, night);
    ctx.restore();

    if (this.hint && calm) {
      // No movement under calm effects: the pair is ringed instead.
      paintRing(ctx, layout, this.hint.move.a, 'selected');
      paintRing(ctx, layout, this.hint.move.b, 'selected');
    }
    if (look.current) paintCurrentTabs(ctx, layout, look.current, this.due, this.pulse < PULSE_MS ? Math.sin((this.pulse / PULSE_MS) * Math.PI * 4) ** 2 : 0);
    paintGlow(ctx, layout, this.glow.chain, this.glow.heat);
    if (this.selected !== null) paintRing(ctx, layout, this.selected, 'selected');
    if (this.cursor !== null) paintRing(ctx, layout, this.cursor, 'cursor');
    if (this.flecks.count > 0) this.flecks.draw(ctx);
    ctx.restore();
    surface.end();
  }

  /** Is there a piece here a finger could pick up? */
  canPick(b: Bytes, cell: number): boolean { return hasTile(b[cell]); }
}
