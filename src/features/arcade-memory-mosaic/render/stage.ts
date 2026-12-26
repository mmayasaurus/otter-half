// The table as a small engine: view, fingers, holds and motion. React owns the documents and hands boards in; the stage
// owns everything that changes sixty times a second. It draws only while something moves (spec 4.14).
import { haptics, semitones, sfx } from '@/core/fx';
import { clamp, createParticles, ease, lerp } from '@/core/gamekit';
import type { GameCanvasHandle, PointerGesture, Surface } from '@/core/gamekit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import type { Outgoing } from '../live';
import { borderPlaced, hiddenByEdges } from '../logic/board';
import type { Board, Group } from '../logic/board';
import { cellCentre, edgePieces, rimPath } from '../logic/cut';
import type { Cut } from '../logic/cut';
import { findSnap, planDrop } from '../logic/drop';
import type { DropPlan, SnapTarget } from '../logic/drop';
import { DRAG_EVERY_MS, KEEP_ALIVE_MS, NO_HOLD, expire, receive } from '../logic/holds';
import type { HoldState } from '../logic/holds';
import { cellBox, clampOffset } from '../logic/table';
import type { Table } from '../logic/table';
import { EDGE_BAND, ZOOM_STEP, clampView, edgePan, fitFrame, fitTable, panBy, toScreen, toTable, zoomAt } from '../logic/view';
import type { Size, View } from '../logic/view';
import type { LiveMsg, Offset, Seat } from '../types';
import { drawStage } from './draw';
import type { Sprites } from './sprites';

const LIFT = 48;
const LIFT_HIGH = 72;
/** Bigger groups than this (on screen) are not lifted. */
const LIFT_LIMIT = 160;
const LIFT_S = 0.09;
const DRAG_PX = 8;
const FAT_FINGER = 16;
const DOUBLE_TAP_MS = 320;
const GLIDE = 20;
const PIN_S = 2;
const RIM_FADE_S = 0.4;
const PENTATONIC = [0, 2, 4, 7, 9, 12];

export interface StageColors {
  bg: string; water: string; sand: string; tray: string; line: string; rope: string; ropeDark: string; glow: string; ink: string; surface: string;
  mine: string; theirs: string;
}

export interface StageEvents {
  send: (msg: Outgoing) => void;
  /** Write the plan's documents and hand the new board straight back with setBoard(). */
  onDrop: (plan: DropPlan) => void;
  onSelect: (selected: boolean) => void;
  /** Any finger on the table. */
  onTouch: () => void;
  onLocked: () => void;
  onYield: () => void;
  onPartnerJoin: () => void;
  onEdgesDone: () => void;
  onHalf: () => void;
  /** Where to pin the partner's avatar, in playfield pixels; null when they hold nothing. */
  onMarker: (at: { x: number; y: number } | null) => void;
  now: () => number;
}

interface Held {
  kind: 'drag' | 'tap';
  /** The piece that was touched. */
  piece: number;
  from: Offset;
  at: Offset;
  /** Finger, in playfield pixels. */
  fx: number;
  fy: number;
  /** Table point under the finger at pick-up, relative to the group's offset. */
  gx: number;
  gy: number;
  lift: number;
  age: number;
}
interface Hit { piece: number; locked: boolean }
interface Finger { x: number; y: number }
export interface Pulse { pieces: Set<number>; cx: number; cy: number; t: number }
export interface Shine { pieces: number[]; t: number; life: number; color: string }
interface Pin { pieces: number[]; ox: number; oy: number; until: number }
interface ViewMove { from: View; to: View; t: number; dur: number }

export class Stage {
  view: View = { s: 0.5, x: 0, y: 0 };
  size: Size = { w: 0, h: 0 };
  /** Device pixels per CSS pixel. */
  dpr = 1;
  sprites: Sprites | null = null;
  board: Board;
  /** Where each piece is drawn right now. */
  readonly ox: Float32Array;
  readonly oy: Float32Array;
  held: Held | null = null;
  target: SnapTarget | undefined;
  pulses: Pulse[] = [];
  shines: Shine[] = [];
  hidden: ReadonlySet<number> = new Set();
  time = 0;
  /** 0 = pieces, 1 = the uncut picture. */
  reveal = 0;
  /** Progress of the glow running round the frame; undefined when it is resting. */
  ring: number | undefined;
  wobble = 0;
  guide = 0;
  finished = false;
  finishLines = false;
  colors: StageColors;
  readonly particles = createParticles({ max: 160 });

  private holdState: HoldState = NO_HOLD;
  private pins: Pin[] = [];
  private known = new Set<string>();
  private edgesOnly = false;
  private comfort: ComfortLevel = 'rolling';
  private readOnly = false;
  private paused = false;
  private calm = false;
  private high = false;
  private canvas: GameCanvasHandle | null = null;
  private fitted: 'table' | 'frame' | null = 'table';
  private move: ViewMove | null = null;
  private fingers = new Map<number, Finger>();
  private press: { id: number; x: number; y: number; hit: Hit | null } | null = null;
  private mode: 'idle' | 'press' | 'pan' | 'pinch' | 'hold' = 'idle';
  private pinch: { a: number; b: number; d: number; cx: number; cy: number } | null = null;
  private lastTap = { t: -Infinity, x: 0, y: 0 };
  private lastSent = 0;
  private finishAt = 0;
  private still = 0;
  private edgesDone = false;
  private half = false;
  private rims = new Map<string, Path2D>();
  private scratch: CanvasRenderingContext2D | null = null;
  private dead = false;

  constructor(
    readonly cut: Cut, readonly table: Table, private readonly scatter: ArrayLike<number>, private readonly mySeat: Seat,
    board: Board, colors: StageColors, private readonly on: StageEvents,
  ) {
    this.board = board;
    this.colors = colors;
    this.ox = new Float32Array(cut.n);
    this.oy = new Float32Array(cut.n);
    this.remember(board);
    this.snapAll();
  }

  // ---------------------------------------------------------------- wiring

  attach(handle: GameCanvasHandle): void {
    this.dead = false;
    this.canvas = handle;
    this.resize(handle.surface);
    this.wake();
  }

  resize(surface: Surface): void {
    const before = this.size;
    const cx = this.view.x + before.w / this.view.s / 2;
    const cy = this.view.y + before.h / this.view.s / 2;
    this.size = { w: surface.cssWidth, h: surface.cssHeight };
    this.dpr = surface.dpr;
    this.move = null;
    if (this.finished) this.glide(fitFrame(this.size, this.table), 0.4);
    else if (this.fitted === 'frame') this.view = fitFrame(this.size, this.table);
    else if (this.fitted === 'table' || before.w === 0) this.view = fitTable(this.size, this.table);
    else this.view = clampView({ s: this.view.s, x: cx - this.size.w / this.view.s / 2, y: cy - this.size.h / this.view.s / 2 }, this.size, this.table);
    this.wake();
  }

  dispose(): void {
    this.dead = true;
    this.particles.clear();
    this.sprites = null;
    this.canvas = null;
  }

  /** Something changed: draw until it settles again. */
  wake(): void {
    this.still = 0;
    if (!this.dead) this.canvas?.loop.resume();
  }

  configure(next: Partial<{ comfort: ComfortLevel; readOnly: boolean; paused: boolean; calm: boolean; high: boolean; guide: number; colors: StageColors; edgesOnly: boolean }>): void {
    if (next.comfort) this.comfort = next.comfort;
    if (next.readOnly !== undefined) this.readOnly = next.readOnly;
    if (next.calm !== undefined) this.calm = next.calm;
    if (next.high !== undefined) this.high = next.high;
    if (next.guide !== undefined) this.guide = next.guide;
    if (next.colors) this.colors = next.colors;
    if (next.edgesOnly !== undefined) this.edgesOnly = next.edgesOnly;
    if (next.paused !== undefined) this.paused = next.paused;
    if (this.paused || this.readOnly) this.letGo(true);
    this.refilter();
    this.wake();
  }

  setSprites(sprites: Sprites | null): void {
    this.sprites = sprites;
    this.wake();
  }

  private remember(board: Board): void {
    for (const l of board.effective) this.known.add(l.id);
    this.edgesDone = borderPlaced(board, this.cut);
    this.half = board.joined * 2 >= this.cut.n;
  }

  private snapAll(): void {
    for (let p = 0; p < this.cut.n; p++) {
      this.ox[p] = this.board.of[p].ox;
      this.oy[p] = this.board.of[p].oy;
    }
  }

  /** `quiet`: the board as it was found, still arriving. Nothing in it is news. */
  setBoard(board: Board, quiet = false): void {
    if (board === this.board) return;
    this.board = board;
    this.rims.clear();
    if (quiet) {
      this.remember(board);
      this.snapAll();
      this.refilter();
      this.wake();
      return;
    }
    const fresh = board.effective.filter((l) => !this.known.has(l.id));
    for (const l of fresh) this.known.add(l.id);
    const theirs = fresh.filter((l) => l.by !== this.mySeat);
    if (theirs.length) this.partnerJoined(theirs.map((l) => ({ edge: l.e, piece: l.e === undefined ? l.h ?? 0 : edgePieces(this.cut, l.e)[0] })));
    this.pins = this.pins.filter((pin) => {
      const g = board.of[pin.pieces[0]];
      return Math.abs(g.ox - pin.ox) > 1 || Math.abs(g.oy - pin.oy) > 1;
    });
    // My group was joined into the frame by somebody else's drop: there is nothing left to hold.
    if (this.held && board.of[this.held.piece].placed) this.letGo(true);
    if (!this.edgesDone && borderPlaced(board, this.cut)) {
      this.edgesDone = true;
      if (!board.complete) {
        this.ring = 0;
        this.on.onEdgesDone();
      }
    }
    if (!this.half && board.joined * 2 >= this.cut.n) {
      this.half = true;
      this.on.onHalf();
    }
    this.refilter();
    this.wake();
  }

  private partnerJoined(joins: Array<{ edge?: number; piece: number }>): void {
    const groups = new Set<Group>();
    for (const { edge, piece } of joins) {
      const g = this.board.of[piece];
      groups.add(g);
      this.puff(edge === undefined ? [] : [edge], [piece], g, this.colors.theirs, 6);
    }
    for (const g of groups) this.pulse(g.placed ? joins.map((j) => j.piece) : g.pieces, g);
    sfx.play('place', { volume: 0.4 });
    this.on.onPartnerJoin();
  }

  // ---------------------------------------------------------------- what the screen may ask for

  get partnerGroup(): Group | null {
    const { hold } = this.holdState;
    return hold ? this.board.of[hold.g] ?? null : null;
  }

  get heldGroup(): Group | null {
    return this.held ? this.board.of[this.held.piece] : null;
  }

  get fingerDown(): boolean {
    return this.fingers.size > 0;
  }

  rim(pieces: readonly number[], key: string): Path2D {
    let path = this.rims.get(key);
    if (!path) {
      path = rimPath(this.cut, pieces);
      this.rims.set(key, path);
    }
    return path;
  }

  fit(which: 'table' | 'frame' = 'table'): void {
    this.fitted = which;
    this.glide(which === 'table' ? fitTable(this.size, this.table) : fitFrame(this.size, this.table));
  }

  zoom(direction: 1 | -1): void {
    this.fitted = null;
    const from = this.move?.to ?? this.view;
    this.glide(zoomAt(from, this.size.w / 2, this.size.h / 2, direction > 0 ? ZOOM_STEP : 1 / ZOOM_STEP, this.size, this.table), 0.18);
  }

  private glide(to: View, dur = 0.28): void {
    if (this.calm) this.view = to;
    else this.move = { from: this.view, to, t: 0, dur };
    this.wake();
  }

  /** Pieces tumble out of the middle of the frame to their places. */
  tumble(): void {
    if (this.calm) return;
    const cx = this.table.pw / 2;
    const cy = this.table.ph / 2;
    for (let p = 0; p < this.cut.n; p++) {
      const home = cellCentre(this.cut, p);
      if (this.board.of[p].placed) continue;
      this.ox[p] = cx - home.x;
      this.oy[p] = cy - home.y;
    }
    this.wake();
  }

  shine(groups: readonly Group[]): void {
    for (const g of groups) this.shines.push({ pieces: g.pieces, t: 0, life: 1.5, color: this.colors.glow });
    this.wake();
  }

  finish(withLines: boolean): void {
    if (this.finished) return;
    this.letGo(true);
    this.finished = true;
    this.finishLines = withLines;
    this.finishAt = this.time;
    this.holdState = { ...this.holdState, hold: null };
    this.pins = [];
    this.on.onMarker(null);
    this.glide(fitFrame(this.size, this.table), 0.4);
  }

  /** Centre of a piece as drawn, in viewport pixels (dev and tests). */
  clientOf(p: number, home = false): { x: number; y: number } {
    const c = cellCentre(this.cut, p);
    const at = toScreen(this.view, c.x + (home ? 0 : this.ox[p]), c.y + (home ? 0 : this.oy[p]));
    return this.canvas?.surface.toClient(at.x, at.y) ?? at;
  }

  // ---------------------------------------------------------------- the partner's hand

  receive(msg: LiveMsg, puzzleId: string): void {
    if (this.finished) return;
    const mine = this.heldGroup;
    const { state, event } = receive(this.holdState, msg, {
      puzzleId, nowMs: performance.now(), mySeat: this.mySeat, iHold: (g) => !!mine && this.board.of[g] === mine,
    });
    const before = this.partnerGroup;
    this.holdState = state;
    if (!event) return;
    if (event.kind === 'keep') this.tell(true);
    if (event.kind === 'yield') {
      this.held = null;
      this.mode = this.mode === 'hold' ? 'idle' : this.mode;
      this.on.onSelect(false);
      this.on.onYield();
    }
    if (event.kind === 'held' || event.kind === 'yield') {
      const g = this.partnerGroup;
      if (g) this.pins = this.pins.filter((pin) => !g.pieces.includes(pin.pieces[0]));
    }
    if (event.kind === 'dropped' && before && !before.placed) {
      this.pins.push({ pieces: before.pieces, ox: event.at.ox, oy: event.at.oy, until: this.time + PIN_S });
      this.shines.push({ pieces: before.pieces, t: 0, life: RIM_FADE_S, color: this.colors.theirs });
    }
    this.refilter();
    this.wake();
  }

  /** A few times a second, drawing or not: hold expiry and my own keep-alive. */
  tick(): void {
    const now = performance.now();
    const next = expire(this.holdState, now);
    if (next !== this.holdState) {
      this.holdState = next;
      this.on.onMarker(null);
      this.refilter();
      this.wake();
    }
    if (this.held && now - this.lastSent >= KEEP_ALIVE_MS) this.tell(true);
  }

  private tell(always = false): void {
    const { held } = this;
    if (!held) return;
    const now = performance.now();
    if (!always && now - this.lastSent < DRAG_EVERY_MS) return;
    this.lastSent = now;
    this.on.send({ t: 'drag', g: this.board.of[held.piece].id, ox: Math.round(held.at.ox), oy: Math.round(held.at.oy) });
  }

  // ---------------------------------------------------------------- picking and dropping

  private refilter(): void {
    if (!this.edgesOnly) {
      if (this.hidden.size) this.hidden = new Set();
      return;
    }
    const held = new Set<number>();
    for (const g of [this.partnerGroup, this.heldGroup]) if (g) held.add(g.id);
    this.hidden = hiddenByEdges(this.board, held);
  }

  private hitAt(x: number, y: number): Hit | null {
    this.scratch ??= document.createElement('canvas').getContext('2d');
    const { sprites, scratch, cut } = this;
    if (!sprites || !scratch) return null;
    const at = toTable(this.view, x, y);
    const order = this.drawOrder();
    for (let i = order.length - 1; i >= 0; i--) {
      const g = order[i];
      if (g.placed || this.hidden.has(g.id)) continue;
      for (const p of g.pieces) {
        const lx = at.x - this.ox[p];
        const ly = at.y - this.oy[p];
        const c = cellCentre(cut, p);
        if (Math.abs(lx - c.x) > cut.cw * 0.86 || Math.abs(ly - c.y) > cut.ch * 0.92) continue;
        if (scratch.isPointInPath(sprites.paths[p], lx, ly)) return { piece: p, locked: g === this.partnerGroup };
      }
    }
    return null;
  }

  private pick(x: number, y: number): Hit | null {
    const direct = this.hitAt(x, y);
    if (direct) return direct;
    let best: Hit | null = null;
    let far = Infinity;
    for (let i = 0; i < 8; i++) {
      const hit = this.hitAt(x + FAT_FINGER * Math.cos((i * Math.PI) / 4), y + FAT_FINGER * Math.sin((i * Math.PI) / 4));
      if (!hit) continue;
      const c = cellCentre(this.cut, hit.piece);
      const s = toScreen(this.view, c.x + this.ox[hit.piece], c.y + this.oy[hit.piece]);
      const d = (s.x - x) ** 2 + (s.y - y) ** 2;
      if (d < far) {
        far = d;
        best = hit;
      }
    }
    return best;
  }

  private grab(piece: number, kind: Held['kind'], x: number, y: number): void {
    const g = this.board.of[piece];
    const at = { ox: this.ox[piece], oy: this.oy[piece] };
    const point = toTable(this.view, x, y);
    const box = cellBox(this.cut, g.pieces);
    const w = (box.c1 - box.c0 + 1) * this.cut.cw * this.view.s;
    const h = (box.r1 - box.r0 + 1) * this.cut.ch * this.view.s;
    const lift = kind === 'drag' && w < LIFT_LIMIT && h < LIFT_LIMIT ? (this.high ? LIFT_HIGH : LIFT) : 0;
    this.held = { kind, piece, from: { ox: g.ox, oy: g.oy }, at, fx: x, fy: y, gx: point.x - at.ox, gy: point.y - at.oy, lift, age: 0 };
    this.pins = this.pins.filter((pin) => !g.pieces.includes(pin.pieces[0]));
    this.lastSent = performance.now();
    this.on.send({ t: 'grab', g: g.id, ox: Math.round(at.ox), oy: Math.round(at.oy) });
    this.on.onSelect(kind === 'tap');
    sfx.play('tap');
    haptics.tap();
    this.refilter();
    this.wake();
  }

  /** Back to where it was, nothing written. */
  letGo(tell: boolean): void {
    const { held } = this;
    if (!held) return;
    this.held = null;
    this.target = undefined;
    if (this.mode === 'hold') this.mode = 'idle';
    if (tell) this.on.send({ t: 'cancel', g: this.board.of[held.piece].id });
    this.on.onSelect(false);
    this.refilter();
    this.wake();
  }

  private follow(): void {
    const { held } = this;
    if (!held || held.kind !== 'drag') return;
    const point = toTable(this.view, held.fx, held.fy);
    const up = held.lift * (this.calm ? 1 : ease.outCubic(clamp(held.age / LIFT_S, 0, 1)));
    held.at = clampOffset(this.cut, this.table, this.board.of[held.piece].pieces, {
      ox: point.x - held.gx, oy: point.y - held.gy - up / this.view.s,
    });
  }

  private drop(at: Offset): void {
    const { held } = this;
    const group = this.heldGroup;
    if (!held || !group) return;
    const plan = planDrop(this.board, this.cut, this.table, {
      group, at, from: held.from, seat: this.mySeat, comfort: this.comfort, hidden: this.hidden,
      partnerHolds: this.holdState.hold?.g, t: this.on.now(),
    });
    this.held = null;
    this.target = undefined;
    this.on.onSelect(false);
    this.on.send({ t: 'drop', g: group.id, ox: plan.ox, oy: plan.oy, snapped: plan.snapped });
    if (plan.writes.length) this.on.onDrop(plan);
    if (plan.snapped) {
      const now = this.board.of[group.pieces[0]];
      this.pulse(plan.placed ? group.pieces : now.pieces, { ox: plan.ox, oy: plan.oy });
      this.puff(plan.edges, group.pieces, { ox: plan.ox, oy: plan.oy }, this.colors.mine, 10);
      const step = Math.min(PENTATONIC.length - 1, Math.floor(plan.pieces.length / 4));
      sfx.play('place', { pitch: semitones(PENTATONIC[step]) });
      if (plan.toFrame) {
        sfx.play('pop', { volume: 0.6 });
        this.ring ??= 0;
      }
      haptics.light();
    }
    this.refilter();
    this.wake();
  }

  private pulse(list: readonly number[], at: Offset): void {
    if (this.calm) return;
    const box = cellBox(this.cut, list);
    this.pulses.push({
      pieces: new Set(list), t: 0,
      cx: ((box.c0 + box.c1 + 1) / 2) * this.cut.cw + at.ox, cy: ((box.r0 + box.r1 + 1) / 2) * this.cut.ch + at.oy,
    });
  }

  private puff(edges: readonly number[], fallback: readonly number[], at: Offset, color: string, count: number): void {
    if (this.calm) return;
    const s = this.view.s || 1;
    const spots = edges.length
      ? edges.map((e) => ({ x: this.cut.edges[e][12], y: this.cut.edges[e][13] }))
      : fallback.slice(0, 4).map((p) => cellCentre(this.cut, p));
    for (const spot of spots) {
      this.particles.emit({
        x: spot.x + at.ox, y: spot.y + at.oy, count: Math.max(4, Math.round(count / spots.length)), radius: 26, color,
        speed: [30 / s, 90 / s], size: [3 / s, 7 / s], life: [0.35, 0.65], drag: 2.5,
      });
    }
  }

  // ---------------------------------------------------------------- fingers

  down(e: PointerGesture): void {
    this.on.onTouch();
    if (!this.sprites || this.paused || this.finished) return;
    this.fingers.set(e.id, { x: e.x, y: e.y });
    this.wake();
    if (this.mode === 'hold' || this.mode === 'pinch') return;
    if (this.mode === 'idle') {
      this.press = { id: e.id, x: e.x, y: e.y, hit: this.readOnly ? null : this.pick(e.x, e.y) };
      this.mode = 'press';
      this.move = null;
      return;
    }
    // A second finger before anything was lifted: this was a pinch all along.
    const other = [...this.fingers.keys()].find((id) => id !== e.id);
    if (other === undefined) return;
    this.press = null;
    this.mode = 'pinch';
    this.fitted = null;
    this.pinch = { a: other, b: e.id, ...this.spread(other, e.id) };
  }

  private spread(a: number, b: number): { d: number; cx: number; cy: number } {
    const p = this.fingers.get(a) ?? { x: 0, y: 0 };
    const q = this.fingers.get(b) ?? p;
    return { d: Math.max(1, Math.hypot(p.x - q.x, p.y - q.y)), cx: (p.x + q.x) / 2, cy: (p.y + q.y) / 2 };
  }

  moveTo(e: PointerGesture): void {
    const finger = this.fingers.get(e.id);
    if (!finger) return;
    const dx = e.x - finger.x;
    const dy = e.y - finger.y;
    finger.x = e.x;
    finger.y = e.y;
    this.wake();
    if (this.mode === 'press' && this.press?.id === e.id) {
      if (Math.hypot(e.x - this.press.x, e.y - this.press.y) <= DRAG_PX) return;
      const { hit, x, y } = this.press;
      if (hit?.locked) this.refuse();
      if (hit && !hit.locked) {
        if (this.held && this.board.of[this.held.piece] !== this.board.of[hit.piece]) this.letGo(true);
        this.mode = 'hold';
        this.grab(hit.piece, 'drag', x, y);
        if (this.held) Object.assign(this.held, { fx: e.x, fy: e.y });
      } else {
        this.mode = 'pan';
        this.fitted = null;
        this.view = panBy(this.view, e.x - x, e.y - y, this.size, this.table);
      }
    } else if (this.mode === 'hold' && this.press?.id === e.id && this.held) {
      this.held.fx = e.x;
      this.held.fy = e.y;
    } else if (this.mode === 'pan') this.view = panBy(this.view, dx, dy, this.size, this.table);
    else if (this.mode === 'pinch' && this.pinch) {
      const { a, b, d, cx, cy } = this.pinch;
      const now = this.spread(a, b);
      this.view = zoomAt(this.view, cx, cy, now.d / d, this.size, this.table);
      this.view = panBy(this.view, now.cx - cx, now.cy - cy, this.size, this.table);
      this.pinch = { a, b, ...now };
    }
  }

  up(e: PointerGesture, cancelled = false): void {
    if (!this.fingers.delete(e.id)) return;
    this.on.onTouch();
    this.wake();
    if (this.mode === 'pinch' && this.pinch && (e.id === this.pinch.a || e.id === this.pinch.b)) {
      this.pinch = null;
      this.mode = this.fingers.size ? 'pan' : 'idle';
    } else if (this.mode === 'hold' && this.press?.id === e.id) {
      this.mode = 'idle';
      if (cancelled) this.letGo(true);
      else if (this.held) {
        // Exactly where it is drawn, even when it is let go before the lift has finished.
        this.follow();
        this.drop(this.held.at);
      }
    } else if (this.mode === 'press' && this.press?.id === e.id) {
      const { hit, x, y } = this.press;
      this.mode = 'idle';
      if (!cancelled) this.tap(x, y, hit);
    } else if (this.mode === 'pan' && !this.fingers.size) this.mode = 'idle';
    if (!this.fingers.size && this.mode !== 'idle') this.mode = 'idle';
  }

  private tap(x: number, y: number, hit: Hit | null): void {
    const group = this.heldGroup;
    if (this.held && group) {
      if (hit && this.board.of[hit.piece] === group) this.letGo(true);
      else {
        const point = toTable(this.view, x, y);
        const c = cellCentre(this.cut, this.held.piece);
        this.drop({ ox: point.x - c.x, oy: point.y - c.y });
      }
      return;
    }
    if (hit?.locked) this.refuse();
    else if (hit) this.grab(hit.piece, 'tap', x, y);
    else {
      const now = performance.now();
      const again = now - this.lastTap.t < DOUBLE_TAP_MS && Math.hypot(x - this.lastTap.x, y - this.lastTap.y) < 32;
      this.lastTap = { t: again ? -Infinity : now, x, y };
      if (!again) return;
      const table = fitTable(this.size, this.table);
      const frame = fitFrame(this.size, this.table);
      this.fit(Math.abs(this.view.s - table.s) < Math.abs(this.view.s - frame.s) ? 'frame' : 'table');
    }
  }

  private refuse(): void {
    this.wobble = 0.3;
    haptics.light();
    this.on.onLocked();
  }

  // ---------------------------------------------------------------- frames

  drawOrder(): Group[] {
    const theirs = this.partnerGroup;
    const mine = this.heldGroup;
    const rest = this.board.groups.filter((g) => g !== theirs && g !== mine);
    if (theirs) rest.push(theirs);
    if (mine) rest.push(mine);
    return rest;
  }

  update(dt: number): void {
    this.time += dt;
    let busy = this.fingers.size > 0 || !!this.holdState.hold;
    if (this.move) {
      const m = this.move;
      m.t += dt;
      const k = ease.inOutQuad(clamp(m.t / m.dur, 0, 1));
      // The scale moves in ratio, so zooming in and out feels the same speed.
      const s = m.from.s * (m.to.s / m.from.s) ** k;
      const mid = (v: View, axis: 'x' | 'y', len: number): number => v[axis] + len / v.s / 2;
      const cx = lerp(mid(m.from, 'x', this.size.w), mid(m.to, 'x', this.size.w), k);
      const cy = lerp(mid(m.from, 'y', this.size.h), mid(m.to, 'y', this.size.h), k);
      this.view = k >= 1 ? m.to : clampView({ s, x: cx - this.size.w / s / 2, y: cy - this.size.h / s / 2 }, this.size, this.table);
      if (k >= 1) this.move = null;
      busy = true;
    }
    const { held } = this;
    const mine = this.heldGroup;
    if (held && mine) {
      held.age += dt;
      if (held.kind === 'drag') {
        const vx = held.fx < EDGE_BAND || held.fx > this.size.w - EDGE_BAND ? edgePan(held.fx, this.size.w) : 0;
        const vy = held.fy < EDGE_BAND || held.fy > this.size.h - EDGE_BAND ? edgePan(held.fy, this.size.h) : 0;
        if (vx || vy) {
          this.fitted = null;
          this.view = panBy(this.view, -vx * dt, -vy * dt, this.size, this.table);
        }
        this.follow();
        this.target = this.comfort === 'choppy' ? undefined : findSnap(this.board, this.cut, {
          group: mine, at: { ox: Math.round(held.at.ox), oy: Math.round(held.at.oy) }, comfort: this.comfort,
          hidden: this.hidden, partnerHolds: this.holdState.hold?.g,
        });
        this.tell();
        busy = true;
      } else busy ||= held.age < 0.3;
    }
    busy = this.settle(dt, mine) || busy;
    this.pins = this.pins.filter((p) => p.until > this.time);
    for (const p of this.pulses) p.t += dt;
    this.pulses = this.pulses.filter((p) => p.t < 0.16);
    for (const s of this.shines) s.t += dt;
    this.shines = this.shines.filter((s) => s.t < s.life);
    this.wobble = Math.max(0, this.wobble - dt);
    if (this.ring !== undefined) {
      this.ring += dt / 1.1;
      if (this.ring >= 1) this.ring = undefined;
    }
    this.particles.update(dt);
    if (this.finished) {
      const [wait, length] = this.calm ? [0, 0.2] : [0.4, 0.9];
      this.reveal = clamp((this.time - this.finishAt - wait) / length, 0, 1);
      busy ||= this.reveal < 1;
    }
    busy ||= this.pulses.length + this.shines.length + this.pins.length > 0 || this.wobble > 0 || this.ring !== undefined || this.particles.count > 0;
    this.still = busy ? 0 : this.still + 1;
    if (this.still > 3) this.canvas?.loop.pause();
  }

  /** Every piece glides towards where it belongs. True while something still moves. */
  private settle(dt: number, mine: Group | null): boolean {
    const k = this.calm ? 1 : 1 - Math.exp(-GLIDE * dt);
    const { hold } = this.holdState;
    const theirs = this.partnerGroup;
    let moving = false;
    for (const g of this.board.groups) {
      const pin = this.pins.length ? this.pins.find((x) => g.pieces.includes(x.pieces[0])) : undefined;
      let tx = g.ox;
      let ty = g.oy;
      let snap = false;
      if (g === mine && this.held) {
        if (this.held.kind === 'drag') {
          ({ ox: tx, oy: ty } = this.held.at);
          snap = true;
        }
      } else if (g === theirs && hold && !g.placed) {
        tx = hold.ox;
        ty = hold.oy;
      } else if (pin && !g.placed) {
        tx = pin.ox;
        ty = pin.oy;
      }
      for (const p of g.pieces) {
        const dx = tx - this.ox[p];
        const dy = ty - this.oy[p];
        if (snap || (Math.abs(dx) < 0.4 && Math.abs(dy) < 0.4)) {
          this.ox[p] = tx;
          this.oy[p] = ty;
        } else {
          this.ox[p] += dx * k;
          this.oy[p] += dy * k;
          moving = true;
        }
      }
    }
    return moving;
  }

  render(ctx: CanvasRenderingContext2D): void {
    if (this.dead) return;
    drawStage(ctx, this);
    const g = this.partnerGroup;
    if (g && !this.finished) {
      const box = cellBox(this.cut, g.pieces);
      const at = toScreen(this.view, (box.c1 + 1) * this.cut.cw + this.ox[g.pieces[0]], box.r0 * this.cut.ch + this.oy[g.pieces[0]]);
      this.on.onMarker({ x: clamp(at.x, 14, this.size.w - 14), y: clamp(at.y, 14, this.size.h - 14) });
    } else this.on.onMarker(null);
  }
}
