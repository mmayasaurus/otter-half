// The playfield as a small machine: idle, winding up, flying, stepping, handing over, coming ashore. It plays launches
// that have already been decided and written down, and never decides anything itself.
import { clamp01, createParticles, ease, lerp } from '@/core/gamekit';
import {
  boardTheme, drawArcadeOtter, drawBoardFrame, drawWater, isCalmEffects, otterFrame, particleBudget, shakeOffset, shakeSpec, type OtterColors,
} from '@/kits/arcade-board-kit';
import type { ComfortLevel } from '@/kits/arcade-kit';
import { tracePreview, type Preview } from '../logic/aim';
import { CELL, CELLS, COLS, FIELD_H, FIELD_W, KIND, LAUNCH_Y, PEARLS_MAX, PEARL_R } from '../logic/constants';
import { fullHits, isOldClam } from '../logic/rows';
import { openPoints, wallOf } from '../logic/run';
import { createLaunch, type LaunchSim, type SimEvent, type WallCells } from '../logic/sim';
import type { CoreState } from '../logic/types';
import {
  FIELD_X, FIELD_Y, LAYOUT, STRIP_Y, VIEW_W, drawBubble, drawClam, drawCount, drawCup, drawCurrent, drawFlag, drawInitial, drawPearl, drawPip,
  drawPreview, drawRope, drawSand, type Ctx,
} from './draw';
import { createSounds } from './effects';

export type Phase = 'idle' | 'windup' | 'flying' | 'advance' | 'handover' | 'shore';

/** A launch that has been written down and may now be shown. */
export interface LaunchPlan {
  aim: number;
  next: CoreState;
  /** Score pops show points (Fifteen Launches) instead of the count. */
  points: boolean;
  /** Colour of the flag where the first pearl lands. */
  flag: string;
  /** Whose otter stands there next, when it is somebody else's. */
  handTo?: OtterColors;
  /** Something washed up (an emoji). */
  find?: string;
  /** Extra pearls or a cheer do not matter to a replay; the speed button does. */
  replay?: boolean;
}

export interface Chalk { aim: number; color: string; initial: string }
export interface StageColors { ink: string; surface: string; warn: string; warnInk: string; accent: string }

export interface StageHooks {
  onPhase: (phase: Phase) => void;
  /** Canvas units. */
  onPop: (x: number, y: number, value: number | string, chain?: number) => void;
  /** The speed button may be offered. */
  onSlow: () => void;
  /** All pearls are home (or a replay was skipped). */
  onLanded: (plan: LaunchPlan) => void;
  onSettled: (plan: LaunchPlan) => void;
  onClatter: () => void;
}

const ADVANCE_S = 0.32;
const HANDOVER_S = 0.4;
const SHORE_S = 1.8;
const SLOW_STEPS = 180;
const AUTO_STEPS = 60;
const FAST = 3;
const OPEN_S = 0.5;
const BUBBLE_S = 0.35;
const FIND_S = 1.1;
const FIND_STAY_S = 3.2;
const OTTER = 78;
const OTTER_Y = 488;

interface Opening { cell: number; hits: number; old: boolean; at: number }
interface Flight { x: number; y: number; at: number; full: boolean }

export class Stage {
  phase: Phase = 'idle';
  core: CoreState;
  aim: number | null = null;
  colors: StageColors = { ink: '#1c3432', surface: '#fffaf0', warn: '#8a4b00', warnInk: '#ffffff', accent: '#b6372a' };
  comfort: ComfortLevel = 'rolling';
  chalk: Chalk | null = null;
  launcher: OtterColors;
  guest: OtterColors | null = null;
  fast = false;
  autoFast = false;
  /** Toes in the water show only while the wall is in play. */
  live = true;

  private wall: WallCells;
  private full: Uint8Array = new Uint8Array(CELLS);
  private old: Uint8Array = new Uint8Array(CELLS);
  private time = 0;
  private phaseAt = 0;
  private plan: LaunchPlan | null = null;
  private sim: LaunchSim | null = null;
  private fromX: number;
  private inCup = 0;
  private prev = new Float32Array(PEARLS_MAX * 2);
  private hitAt = new Float32Array(CELLS).fill(-9);
  private wakeAt = new Float32Array(PEARLS_MAX).fill(-9);
  private openings: Opening[] = [];
  private flights: Flight[] = [];
  private flag: { x: number; at: number; color: string } | null = null;
  private find: { emoji: string; at: number } | null = null;
  private bumpAt = -9;
  private cheerAt = -9;
  private slowTold = false;
  private preview: { key: string; line: Preview } | null = null;
  private idea: { key: string; line: Preview } | null = null;
  private stamp = 0;
  private particles = createParticles({ max: 120 });
  private sounds = createSounds();
  private hooks: StageHooks;

  constructor(core: CoreState, launcher: OtterColors, hooks: StageHooks) {
    this.core = core;
    this.wall = wallOf(core);
    this.fromX = core.launchX;
    this.launcher = launcher;
    this.hooks = hooks;
    this.adopt(core);
  }

  setHooks(hooks: StageHooks): void {
    this.hooks = hooks;
  }

  /** Show this wall now, without any ceremony. */
  show(core: CoreState): void {
    this.plan = null;
    this.sim = null;
    this.adopt(core);
    this.enter('idle');
  }

  private adopt(core: CoreState): void {
    this.core = core;
    this.wall = wallOf(core);
    this.full = fullHits(core.seed, core.rowNo, core.ramp);
    this.old = Uint8Array.from(this.full, (h, i) => (isOldClam(h, core.rowNo - Math.floor(i / COLS), core.ramp) ? 1 : 0));
    this.inCup = core.pearls;
    this.fromX = core.launchX;
    this.stamp++;
  }

  private enter(phase: Phase): void {
    this.phaseAt = this.time;
    if (this.phase === phase) return;
    this.phase = phase;
    this.hooks.onPhase(phase);
  }

  private get since(): number {
    return this.time - this.phaseAt;
  }

  // ---------------------------------------------------------------- launching

  windup(aim: number): void {
    this.aim = aim;
    this.sounds.windup();
    this.enter('windup');
  }

  /** The launch was refused: same line, nothing spent. */
  relax(): void {
    if (this.phase === 'windup') this.enter('idle');
  }

  fly(plan: LaunchPlan): void {
    this.plan = plan;
    this.aim = null;
    this.fast = false;
    this.slowTold = false;
    this.flag = null;
    this.find = null;
    this.sim = createLaunch(this.wall, this.core.launchX, plan.aim, this.core.pearls);
    this.inCup = this.core.pearls;
    this.hitAt.fill(-9);
    this.wakeAt.fill(-9);
    this.enter('flying');
  }

  /** Straight to the end of whatever is being shown. */
  skip(): void {
    const { plan } = this;
    if (!plan) return;
    if (this.phase === 'flying' || this.phase === 'advance') {
      const landed = this.phase === 'advance';
      this.sim = null;
      this.openings = [];
      this.flights = [];
      this.adopt(plan.next);
      if (!landed) this.hooks.onLanded(plan);
    }
    this.settle();
  }

  private settle(): void {
    const { plan } = this;
    if (!plan) return;
    if (plan.handTo) {
      const mine = this.launcher;
      this.launcher = plan.handTo;
      this.guest = mine;
    }
    this.plan = null;
    this.enter('idle');
    this.hooks.onSettled(plan);
  }

  // ---------------------------------------------------------------- time

  update(dt: number): void {
    this.time += dt;
    this.particles.update(dt);
    this.openings = this.openings.filter((o) => this.time - o.at < OPEN_S);
    const home = this.flights.filter((f) => this.time - f.at >= BUBBLE_S);
    if (home.length > 0) {
      this.flights = this.flights.filter((f) => this.time - f.at < BUBBLE_S);
      this.bumpAt = this.time;
    }
    if (this.phase === 'flying') this.fly1();
    else if (this.phase === 'advance' && this.since >= ADVANCE_S) this.afterAdvance();
    else if (this.phase === 'handover' && this.since >= HANDOVER_S) this.settle();
    else if (this.phase === 'shore' && this.since >= SHORE_S) this.settle();
  }

  private fly1(): void {
    const sim = this.sim;
    if (!sim) return;
    const steps = this.fast || (this.autoFast && sim.steps >= AUTO_STEPS) ? FAST : 1;
    for (let i = 0; i < sim.pearls.length; i++) {
      this.prev[i * 2] = sim.pearls[i]!.x;
      this.prev[i * 2 + 1] = sim.pearls[i]!.y;
    }
    for (let k = 0; k < steps && !sim.done(); k++) {
      const before = sim.pearls.length;
      sim.step(this.react);
      if (sim.pearls.length > before) {
        this.prev[before * 2] = this.core.launchX;
        this.prev[before * 2 + 1] = LAUNCH_Y;
        this.inCup--;
      }
    }
    if (!this.slowTold && (sim.steps >= SLOW_STEPS || this.plan?.replay)) {
      this.slowTold = true;
      this.hooks.onSlow();
    }
    if (sim.done()) this.landed(sim);
  }

  private react = (e: SimEvent): void => {
    const sim = this.sim!;
    const calm = isCalmEffects();
    switch (e.t) {
      case 'hit': {
        this.sounds.hit(sim.hitCount);
        if (this.old[e.cell] && e.left === this.full[e.cell]! - 1) this.sounds.grumble();
        this.hitAt[e.cell] = this.time;
        if (!calm && sim.hitCount % 2 === 0) this.particles.emit({ x: e.x, y: e.y, count: 2, speed: [30, 80], life: [0.15, 0.3], size: [2, 4], color: '#FFF6E2' });
        break;
      }
      case 'open': {
        const x = (e.cell % COLS) * CELL + 24;
        const y = Math.floor(e.cell / COLS) * CELL + 24;
        this.sounds.open(e.nth);
        this.openings.push({ cell: e.cell, hits: 1, old: this.old[e.cell] === 1, at: this.time });
        this.particles.emit({ x, y, count: particleBudget(8), speed: [40, 130], life: [0.3, 0.6], size: [3, 6], gravity: 120, color: ['#FFF6E2', '#F2A9A4', '#CDEFF5'] });
        const [px, py] = [x + FIELD_X, y + FIELD_Y];
        if (this.plan?.points) this.hooks.onPop(px, py, openPoints(e.cell, e.nth));
        else if (e.nth >= 1) this.hooks.onPop(px, py, `×${e.nth + 1}`);
        if (e.nth === 4) {
          this.sounds.clatter();
          this.cheerAt = this.time;
          this.hooks.onClatter();
        }
        break;
      }
      case 'bubble': {
        const x = (e.cell % COLS) * CELL + 24;
        const y = Math.floor(e.cell / COLS) * CELL + 24;
        const full = this.core.pearls + sim.bubbles > PEARLS_MAX;
        this.sounds.bubble();
        this.flights.push({ x: x + FIELD_X, y: y + FIELD_Y, at: this.time, full });
        this.hooks.onPop(x + FIELD_X, y + FIELD_Y, full ? "Cup's full" : '+1');
        break;
      }
      case 'turn':
        this.sounds.turn();
        this.wakeAt[e.pearl] = this.time;
        break;
      case 'land':
        this.inCup++;
        if (e.first) {
          this.flag = { x: sim.nextX!, at: this.time, color: this.plan!.flag };
          this.sounds.home();
        }
        break;
      case 'edge':
        break;
    }
  };

  private landed(sim: LaunchSim): void {
    const plan = this.plan!;
    if (import.meta.env.DEV && (sim.nextX ?? this.core.launchX) !== plan.next.launchX) {
      console.warn('[clam-clatter] a replay ended somewhere else than the stored launch');
    }
    const fromX = this.core.launchX;
    if (plan.next.status !== 'complete') {
      this.sounds.advance();
      if (!isCalmEffects()) this.particles.emit({ x: FIELD_W / 2, y: 8 * CELL + 6, radius: FIELD_W / 2, count: 12, speed: [10, 50], life: [0.3, 0.6], size: [3, 7], color: '#E9D8AE' });
    }
    this.sim = null;
    this.adopt(plan.next);
    this.fromX = fromX;
    this.hooks.onLanded(plan);
    this.enter('advance');
  }

  private afterAdvance(): void {
    const plan = this.plan!;
    this.fromX = this.core.launchX;
    if (plan.find) {
      this.find = { emoji: plan.find, at: this.time };
      this.sounds.find();
    }
    if (plan.next.status === 'ashore') {
      this.sounds.shore();
      this.enter('shore');
    } else if (plan.handTo && !isCalmEffects()) this.enter('handover');
    else this.settle();
  }

  // ---------------------------------------------------------------- what a screen reader hears

  facts(): { clams: number; edge: number } {
    let clams = 0;
    let edge = 0;
    this.wall.kinds.forEach((k, i) => {
      if (k !== KIND.clam) return;
      clams++;
      if (i >= 7 * COLS) edge++;
    });
    return { clams, edge };
  }

  // ---------------------------------------------------------------- drawing

  private lineFor(aim: number, level: ComfortLevel, slot: 'preview' | 'idea'): Preview {
    const key = `${this.stamp}.${aim}.${level}`;
    const known = this[slot];
    if (known?.key === key) return known.line;
    const line = tracePreview(this.wall, this.core.launchX, aim, level);
    this[slot] = { key, line };
    return line;
  }

  draw(ctx: Ctx, scale: number, alpha: number): void {
    const calm = isCalmEffects();
    const night = boardTheme() === 'night';
    const t = this.time;
    const advancing = this.phase === 'advance' && this.core.status !== 'complete';
    const slide = advancing && !calm ? ease.outCubic(clamp01(this.since / ADVANCE_S)) : 1;

    ctx.save();
    const shake = advancing ? shakeSpec('small') : null;
    if (shake) {
      const { dx, dy } = shakeOffset(shake, this.since * 1000);
      ctx.translate(dx, dy);
    }
    drawBoardFrame(ctx, LAYOUT, { well: 'water' });
    ctx.save();
    ctx.beginPath();
    ctx.rect(FIELD_X, FIELD_Y, FIELD_W, FIELD_H);
    ctx.clip();
    ctx.translate(FIELD_X, FIELD_Y);
    // the shallows
    drawWater(ctx, { x: 0, y: 8 * CELL - 5, w: FIELD_W, h: CELL + 5 }, t * 1000, { alpha: 0.45 });
    ctx.fillStyle = night ? 'rgba(191, 224, 228, 0.10)' : 'rgba(255, 255, 255, 0.28)';
    ctx.fillRect(0, 8 * CELL, FIELD_W, CELL);
    const wall = this.sim ?? this.wall;
    if (this.phase === 'shore') this.drawShore(ctx, wall, calm);
    else this.drawCells(ctx, wall, -(1 - slide) * CELL, calm);
    const toes = this.phase === 'idle' && this.live && this.facts().edge > 0;
    drawRope(ctx, toes ? this.colors.warn : null, calm ? 0 : t * 1.4);
    this.drawLines(ctx, night);
    if (this.sim) this.drawPearls(ctx, this.sim, alpha);
    this.drawOpenings(ctx, calm);
    this.particles.draw(ctx);
    ctx.restore();
    ctx.restore();

    drawSand(ctx, scale);
    this.drawStrip(ctx, calm);
  }

  private drawCells(ctx: Ctx, wall: WallCells, dy: number, calm: boolean): void {
    const t = this.time;
    for (let i = 0; i < CELLS; i++) {
      const kind = wall.kinds[i]!;
      if (kind === KIND.empty) continue;
      const r = Math.floor(i / COLS);
      const x = (i % COLS) * CELL;
      const y = r * CELL + dy;
      if (kind === KIND.clam) {
        const since = t - this.hitAt[i]!;
        const toes = r === 7 && this.phase === 'idle' && this.live;
        drawClam(ctx, {
          x, y, hits: wall.hits[i]!, full: this.full[i]!, old: this.old[i] === 1,
          squash: !calm && since < 0.07 ? 0.06 * (1 - since / 0.07) : 0,
          tilt: toes && !calm ? Math.sin(t * 6 + i) * 0.05 : 0,
        });
        if (toes) drawPip(ctx, x + 40, y + 7, this.colors.warn, this.colors.warnInk);
      } else if (kind === KIND.bubble) {
        const bob = calm ? 0 : Math.sin(t * 2.2 + i * 1.7) * 1.6;
        drawBubble(ctx, x + 24, y + 24 + bob, 14 + (calm ? 0 : Math.sin(t * 3 + i) * 0.5));
      } else {
        drawCurrent(ctx, x + 24, y + 24, kind === KIND.right ? 1 : -1, calm ? 0 : t * 0.9);
      }
    }
  }

  private drawLines(ctx: Ctx, night: boolean): void {
    if (this.phase !== 'idle' && this.phase !== 'windup') return;
    const from: [number, number] = [this.core.launchX, LAUNCH_Y];
    if (this.chalk && this.phase === 'idle') {
      const line = this.lineFor(this.chalk.aim, 'rolling', 'idea');
      drawPreview(ctx, line, { color: this.chalk.color, edge: night ? 'rgba(8, 26, 32, 0.75)' : 'rgba(255, 252, 244, 0.9)', dashed: true }, from);
      drawInitial(ctx, line.end[0], line.end[1], this.chalk.initial, this.chalk.color);
    }
    if (this.aim === null) return;
    drawPreview(ctx, this.lineFor(this.aim, this.comfort, 'preview'), { color: '#FFFDF6', edge: 'rgba(14, 40, 48, 0.72)' }, from);
  }

  private drawPearls(ctx: Ctx, sim: LaunchSim, alpha: number): void {
    for (let i = 0; i < sim.pearls.length; i++) {
      const p = sim.pearls[i]!;
      if (!p.live) continue;
      const x = lerp(this.prev[i * 2]!, p.x, alpha);
      const y = lerp(this.prev[i * 2 + 1]!, p.y, alpha);
      const wake = 1 - (this.time - this.wakeAt[i]!) / 0.2;
      if (wake > 0) {
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x - p.dx * 26 * wake, y - p.dy * 26 * wake);
        ctx.lineWidth = 7;
        ctx.lineCap = 'round';
        ctx.strokeStyle = `rgba(234, 251, 255, ${0.55 * wake})`;
        ctx.stroke();
      }
      drawPearl(ctx, x, y, PEARL_R);
    }
  }

  private drawOpenings(ctx: Ctx, calm: boolean): void {
    for (const o of this.openings) {
      const age = this.time - o.at;
      const x = (o.cell % COLS) * CELL;
      const y = Math.floor(o.cell / COLS) * CELL;
      if (calm) {
        if (age < 0.15) drawClam(ctx, { x, y, hits: o.hits, full: o.hits, old: o.old, wide: true, alpha: 1 - age / 0.15 });
        continue;
      }
      const float = clamp01((age - 0.12) / (OPEN_S - 0.12));
      drawClam(ctx, {
        x, y: y - 34 * ease.outCubic(float), hits: o.hits, full: o.hits, old: o.old, wide: true, alpha: 1 - float,
        scale: 1 + 0.14 * Math.sin(Math.min(1, age / 0.12) * Math.PI * 0.5), tilt: float * (o.cell % 2 === 0 ? 0.22 : -0.22),
      });
    }
  }

  /** They slide onto the sand, open all at once, look about, and shuffle back into the sea. */
  private drawShore(ctx: Ctx, wall: WallCells, calm: boolean): void {
    const k = clamp01(this.since / SHORE_S);
    const down = ease.outCubic(clamp01(k / 0.28));
    const back = clamp01((k - 0.55) / 0.45);
    for (let i = 0; i < CELLS; i++) {
      if (wall.kinds[i] !== KIND.clam) continue;
      const x = (i % COLS) * CELL;
      const y = Math.floor(i / COLS) * CELL;
      const wide = k > 0.3;
      const look = k > 0.3 && k < 0.55 ? Math.sin(this.time * 9 + i) * 0.08 : back * Math.sin(this.time * 16 + i) * 0.1;
      drawClam(ctx, {
        x, y: calm ? y : y + 14 * down - back * back * (FIELD_H + CELL), hits: wall.hits[i]!, full: this.full[i]!, old: this.old[i] === 1,
        wide, tilt: calm ? 0 : look, alpha: 1 - back,
      });
    }
  }

  private drawStrip(ctx: Ctx, calm: boolean): void {
    const t = this.time;
    const { phase, core } = this;
    const moving = phase === 'advance' ? ease.inOutCubic(clamp01(this.since / ADVANCE_S)) : 1;
    const x = FIELD_X + (calm ? core.launchX : lerp(this.fromX, core.launchX, moving));
    if (this.flag) drawFlag(ctx, FIELD_X + this.flag.x, STRIP_Y + 12, this.flag.color, calm ? 1 : ease.outBack(clamp01((t - this.flag.at) / 0.25)));

    const waddle = phase === 'advance' && !calm ? Math.sin(this.since * 34) * 0.1 : 0;
    const crouch = phase === 'windup' ? 5 : phase === 'flying' && this.sim && this.sim.pearls.length < core.pearls ? 2 : 0;
    const waving = phase === 'shore' || t - this.cheerAt < 0.9;
    const pose = waving ? 'cheer' : 'aim';
    const frame = otterFrame(t * 1000, 360);
    const idle = calm || phase !== 'idle' ? 0 : Math.sin(t * 2) * 0.8;
    const flip = x > VIEW_W * 0.62;
    let cupX = x + (flip ? -40 : 40);
    if (phase === 'handover' && this.plan?.handTo) {
      const k = clamp01(this.since / HANDOVER_S);
      const side = flip ? -1 : 1;
      drawArcadeOtter(ctx, x - side * 54 * k, OTTER_Y, OTTER, 'cheer', this.launcher, { alpha: 1 - k * k, frame, flip });
      drawArcadeOtter(ctx, x + side * 54 * (1 - k), OTTER_Y, OTTER, 'aim', this.plan.handTo, { alpha: Math.min(1, k * 1.6), flip });
      cupX = x + (flip ? -40 : 40) + side * Math.sin(k * Math.PI) * 10;
    } else {
      if (phase === 'shore' && this.guest) {
        const gx = x > VIEW_W / 2 ? x - 96 : x + 96;
        drawArcadeOtter(ctx, gx, OTTER_Y, OTTER, 'cheer', this.guest, { frame: frame === 0 ? 1 : 0, flip: !flip, alpha: clamp01(this.since * 5) });
      }
      drawArcadeOtter(ctx, x, OTTER_Y + crouch + idle, OTTER, pose, this.launcher, { frame, flip, rotation: waddle });
    }
    if (phase !== 'shore') {
      const bump = calm ? 0 : Math.max(0, 1 - (t - this.bumpAt) / 0.18);
      drawCup(ctx, cupX, OTTER_Y + 18, this.inCup, bump);
      const text = `× ${this.inCup}`;
      const caught = this.sim ? Math.min(PEARLS_MAX - core.pearls, this.sim.bubbles) : 0;
      const label = caught > 0 ? `${text} +${caught}` : text;
      ctx.font = "800 18px 'Nunito Variable', Nunito, system-ui, sans-serif";
      const w = ctx.measureText(label).width;
      drawCount(ctx, flip ? cupX - 20 - w : cupX + 20, OTTER_Y + 19, label, this.colors.ink, this.colors.surface);
    }
    for (const f of this.flights) {
      const k = clamp01((t - f.at) / BUBBLE_S);
      if (f.full) {
        drawBubble(ctx, f.x, f.y, 14 + 8 * k, 1 - k);
        continue;
      }
      if (calm) {
        drawBubble(ctx, f.x, f.y, 14, 1 - k);
        continue;
      }
      const px = lerp(f.x, cupX, ease.inQuad(k));
      const py = lerp(f.y, OTTER_Y + 6, ease.inQuad(k)) - Math.sin(k * Math.PI) * 26;
      drawPearl(ctx, px, py, 7);
    }
    if (this.find) this.drawFind(ctx, calm);
  }

  /** It rolls up the sand and hops onto a little sill at the edge of the strip. */
  private drawFind(ctx: Ctx, calm: boolean): void {
    const { emoji, at } = this.find!;
    const age = this.time - at;
    if (age > FIND_S + FIND_STAY_S) {
      this.find = null;
      return;
    }
    const left = this.core.launchX > FIELD_W / 2;
    const sillX = left ? 40 : VIEW_W - 40;
    const k = calm ? 1 : clamp01(age / FIND_S);
    const fade = clamp01((FIND_S + FIND_STAY_S - age) / 0.4);
    ctx.save();
    ctx.globalAlpha = fade * (calm ? clamp01(age / 0.15) : 1);
    ctx.fillStyle = '#8A5A2B';
    ctx.beginPath();
    ctx.roundRect(sillX - 26, 522, 52, 7, 3);
    ctx.fill();
    const x = lerp(left ? 190 : VIEW_W - 190, sillX, ease.outCubic(k));
    const hop = k > 0.7 ? Math.sin(((k - 0.7) / 0.3) * Math.PI) * 18 : 0;
    ctx.translate(x, 508 - hop);
    if (!calm) ctx.rotate((1 - ease.outCubic(k)) * (left ? 7 : -7));
    ctx.font = '26px "Apple Color Emoji", "Segoe UI Emoji", "Noto Color Emoji", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = '#000000';
    ctx.fillText(emoji, 0, 0);
    ctx.restore();
  }
}

/** Is this point (canvas units) in the sand strip? */
export const inStrip = (y: number): boolean => y >= STRIP_Y;
export const fieldPoint = (x: number, y: number): [number, number] => [x - FIELD_X, y - FIELD_Y];

