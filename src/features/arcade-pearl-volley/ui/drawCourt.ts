// The picture of a match: pool, currents, otters, pearl and words. It holds only what fades or wobbles; what happens in
// the game comes in through `view` and the events, and nothing here ever goes back.
import { clamp, createParticles, ease, lerp, type Particles, type Surface } from '@/core/gamekit';
import {
  boardTheme, drawArcadeOtter, drawWater, isCalmEffects, otterFrame, particleBudget, type OtterColors, type OtterPose,
} from '@/kits/arcade-board-kit';
import { CURRENT_NAMES, RALLY_CALLS, copy } from '../content/copy';
import type { Look } from '../content/looks';
import { describeCurrents } from '../logic/currents';
import type { CourtView } from '../logic/game';
import { COURT, WIN_SCORE } from '../logic/tuning';
import { other, type Band, type Seat, type VolleyEvent } from '../logic/types';
import { drawPearl } from './drawPearl';

export interface SeatLook {
  name: string;
  otter: OtterColors;
  /** The member's own colour, for the paddle bar and the shell pips. */
  color: string;
}

export interface SceneOptions {
  seats: readonly [SeatLook, SeatLook];
  /** Who reads the words: one seat, or both ends of one phone. */
  reader: Seat | 'both';
  /** The seat drawn at the bottom of the phone. */
  bottom: Seat;
  /** The signed-in member's seat: its paddle bar is plain, the other one is striped. */
  mine: Seat;
  together: boolean;
  look: Look;
  /** No words and no numbers: for the small pictures of the how-to cards. */
  quiet?: boolean;
}

const TAU = Math.PI * 2;
const { w: W, h: H, mid: MID } = COURT;
const FONT = "'Fraunces Variable', Fraunces, Georgia, serif";
const BODY = "'Nunito Variable', Nunito, system-ui, sans-serif";

const SKIN = {
  day: {
    deck: '#E9D6AC', grain: '#CDB57F', stone: ['#B9A98B', '#D8C9A9', '#A59A86'], rim: '#A98852', rimLight: '#F7EACB',
    flow: '#F5FFFD', band: '#FFFFFF', ghost: '#0E4552', ink: '#0B3B47', wash: '#0B3B47',
  },
  night: {
    deck: '#33302E', grain: '#48423C', stone: ['#5A544C', '#6B6358', '#4A4640'], rim: '#6E5B3D', rimLight: '#8D7856',
    flow: '#BFEAEC', band: '#8FD5DA', ghost: '#D6F3F2', ink: '#E9FBF8', wash: '#020E12',
  },
} as const;

/** Turn the canvas so that `seat` sees its own end at the bottom. */
function forSeat(ctx: CanvasRenderingContext2D, seat: Seat, draw: () => void): void {
  if (seat === 0) {
    draw();
    return;
  }
  ctx.save();
  ctx.translate(W, H);
  ctx.rotate(Math.PI);
  draw();
  ctx.restore();
}

const keyOf = (view: CourtView): string => view.bands.map((b) => `${b.cy}:${b.a}`).join('|');
const LINES = [3, 5, 7] as const;
const FLOW_STEP = 12;

interface Say { text: string; left: number; strong: boolean }
interface Pop { text: string; seat: Seat; x: number; age: number }

export class CourtScene {
  options: SceneOptions;
  private readonly particles: Particles = createParticles({ max: 120 });
  private readonly trail: Array<{ x: number; y: number }> = [];
  private bandKey = '';
  private rally = 0;
  private bands: readonly Band[] = [];
  private oldBands: readonly Band[] = [];
  private fade = 1;
  private say: Say | null = null;
  private pops: Pop[] = [];
  /** Per seat: seconds since the paws last met the pearl, and since the last stretch. */
  private readonly dip: [number, number] = [9, 9];
  private readonly stretch: [number, number] = [9, 9];
  private readonly glad: [number, number] = [0, 0];
  private readonly shrug: [number, number] = [0, 0];
  private drawn: { x: number; y: number } | null = null;
  private last: { x: number; y: number } | null = null;
  private time = 0;
  private ended = 0;

  constructor(options: SceneOptions) {
    this.options = options;
  }

  // ---------------------------------------------------------------- time and events

  update(dt: number, view: CourtView): void {
    this.time += dt;
    this.particles.update(dt);
    const calm = isCalmEffects();
    for (const seat of [0, 1] as const) {
      this.dip[seat] += dt;
      this.stretch[seat] += dt;
      this.glad[seat] = Math.max(0, this.glad[seat] - dt);
      this.shrug[seat] = Math.max(0, this.shrug[seat] - dt);
    }
    this.pops = this.pops.filter((p) => (p.age += dt) < 0.9);
    if (this.say && (this.say.left -= dt) <= 0) this.say = null;
    this.fade = calm ? 1 : Math.min(1, this.fade + dt / 0.3);
    if (view.phase === 'over') this.ended += dt;

    const key = keyOf(view);
    if (key !== this.bandKey || view.rally !== this.rally) {
      const fresh = key !== this.bandKey;
      this.bandKey = key;
      this.rally = view.rally;
      if (fresh) {
        this.oldBands = this.bands;
        this.bands = view.bands;
        this.fade = this.oldBands.length === 0 ? 1 : 0;
      }
      const { shape, strength } = describeCurrents(view.bands);
      const top = Math.max(...view.score);
      const low = Math.min(...view.score);
      if (!this.options.together && view.phase !== 'over' && top === WIN_SCORE - 1) {
        this.tell(low === top ? copy.status.last : copy.status.match, 1.4, true);
      } else this.tell(CURRENT_NAMES[shape][strength], 0.9);
    }

    this.last = this.drawn;
    this.drawn = view.pearl ? { x: view.pearl.x, y: view.pearl.y } : null;
    if (view.phase === 'flight' && this.drawn) {
      this.trail.unshift({ ...this.drawn });
      const most = view.n >= 10 ? 26 : 14;
      if (this.trail.length > most) this.trail.length = most;
      if (view.n >= 20 && !calm && Math.floor(this.time * 60) % 4 === 0) {
        this.particles.emit({
          ...this.drawn, count: 1, radius: 8, speed: [4, 20], life: [0.35, 0.6], size: [3, 6], shape: 'star', color: ['#FFF3C4', '#FFFFFF'],
        });
      }
    } else if (this.trail.length > 0) this.trail.pop();
  }

  private tell(text: string, seconds: number, strong = false): void {
    if (this.say?.strong && !strong) return;
    this.say = { text, left: seconds, strong };
  }

  on(events: readonly VolleyEvent[], view: CourtView): void {
    const foam = ['#FFFFFF', '#E3FAFA', '#BDEBEE'];
    for (const e of events) {
      if (e.t === 'serve') {
        this.particles.emit({ x: W / 2, y: MID, count: particleBudget(8), speed: [30, 90], life: [0.3, 0.5], size: [3, 6], color: foam, shape: 'ring' });
        if (this.say?.strong) this.say = null; // "Match pearl" belongs to the wait
        else if (!this.say) this.tell(copy.status.up, 0.6);
      } else if (e.t === 'return') {
        const y = COURT.face[e.seat];
        const up = e.seat === 0 ? -Math.PI / 2 : Math.PI / 2;
        this.dip[e.seat] = 0;
        this.particles.emit({ x: e.x, y, count: 1, speed: 0, life: 0.32, size: 14, endScale: 3.4, shape: 'ring', color: '#FFFFFF' });
        this.particles.emit({ x: e.x, y, count: particleBudget(8), angle: up, spread: 2.2, speed: [60, 170], life: [0.25, 0.5], size: [3, 6], drag: 2, color: foam });
        if (Math.abs(e.edge) > 0.8) {
          const aside = Math.sign(e.edge) * 0.85 * (e.seat === 0 ? 1 : -1);
          this.particles.emit({ x: e.x, y, count: particleBudget(16), angle: up + aside, spread: 0.6, speed: [140, 320], life: [0.35, 0.65], size: [3, 8], drag: 1.6, color: foam });
        }
        if (e.n === 10 || e.n === 20 || e.n === 30) {
          const calls = RALLY_CALLS[e.n];
          this.tell(calls[view.rally % calls.length], 1.1, true);
        }
      } else if (e.t === 'save') {
        this.stretch[e.seat] = 0;
        this.pops.push({ text: copy.status.just, seat: e.seat, x: view.paddles[e.seat].x, age: 0 });
      } else if (e.t === 'wall') {
        this.particles.emit({
          x: e.x, y: e.y, count: particleBudget(7), angle: e.x < W / 2 ? 0 : Math.PI, spread: 2.4, speed: [30, 100], life: [0.2, 0.4], size: [3, 7], drag: 3, color: foam,
        });
      } else if (e.t === 'score') {
        this.glad[e.seat] = 0.6;
        this.shrug[other(e.seat)] = 0.6;
      } else if (e.t === 'over') {
        this.glad[0] = 60;
        this.glad[1] = 60;
        this.say = null;
      }
    }
  }

  // ---------------------------------------------------------------- the frame

  draw(ctx: CanvasRenderingContext2D, surface: Pick<Surface, 'view'>, view: CourtView, alpha: number): void {
    const skin = SKIN[boardTheme()];
    const calm = isCalmEffects();
    this.deck(ctx, surface.view, skin);
    ctx.save();
    if (this.options.bottom === 1) {
      ctx.translate(W, H);
      ctx.rotate(Math.PI);
    }
    this.water(ctx, view, skin, calm);
    for (const seat of [0, 1] as const) this.otter(ctx, seat, view, calm);
    this.trailDots(ctx);
    this.particles.draw(ctx);
    this.pearl(ctx, view, alpha, calm);
    if (!this.options.quiet) this.words(ctx, view);
    ctx.restore();
  }

  /** Sand, a few stones and the pool's rim, out to the edges of the phone. */
  private deck(ctx: CanvasRenderingContext2D, area: Surface['view'], skin: (typeof SKIN)['day' | 'night']): void {
    ctx.fillStyle = skin.deck;
    ctx.fillRect(area.x - 1, area.y - 1, area.w + 2, area.h + 2);
    // A fixed scatter: the same few grains and stones whatever the size of the phone.
    let r = 7;
    const next = (): number => (r = (r * 73 + 41) % 1009) / 1009;
    for (let i = 0; i < 90; i++) {
      const x = lerp(area.x, area.x + area.w, next());
      const y = lerp(-120, H + 120, next());
      const size = 0.8 + next() * 1.4;
      ctx.fillStyle = i % 9 === 0 ? skin.stone[i % 3] : skin.grain;
      ctx.beginPath();
      if (i % 9 === 0) ctx.ellipse(x, y, size * 4, size * 2.8, next() * 3, 0, TAU);
      else ctx.arc(x, y, size, 0, TAU);
      ctx.fill();
    }
    ctx.strokeStyle = skin.rim;
    ctx.lineWidth = 7;
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 26);
    ctx.stroke();
    ctx.strokeStyle = skin.rimLight;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  private water(ctx: CanvasRenderingContext2D, view: CourtView, skin: (typeof SKIN)['day' | 'night'], calm: boolean): void {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(0, 0, W, H, 26);
    ctx.clip();
    const t = this.time * 1000;
    // Each end has its own shore: the water is pale by the otters and deep where the pearl crosses.
    for (const seat of [0, 1] as const) forSeat(ctx, seat, () => drawWater(ctx, { x: 0, y: -8, w: W, h: MID + 8.5 }, t + seat * 900));

    if (this.fade < 1) for (const band of this.oldBands) this.current(ctx, band, (1 - this.fade), skin, view, calm);
    for (const band of this.bands) this.current(ctx, band, this.fade, skin, view, calm);
    if (view.coming) for (const band of view.coming) this.coming(ctx, band, skin);

    // A rope of small floats across the middle.
    ctx.globalAlpha = 0.45;
    ctx.fillStyle = skin.flow;
    for (let x = 15; x < W; x += 22) {
      ctx.beginPath();
      ctx.arc(x, MID, 2.2, 0, TAU);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    if (!this.options.quiet && view.count === null) this.numbers(ctx, view, skin);

    const tense = !this.options.together && view.phase !== 'over' && Math.max(...view.score) === WIN_SCORE - 1;
    if (tense) {
      ctx.strokeStyle = skin.wash;
      for (let i = 0; i < 4; i++) {
        ctx.globalAlpha = 0.09;
        ctx.lineWidth = 16 + i * 18;
        ctx.strokeRect(0, 0, W, H);
      }
    }
    ctx.restore();
  }

  /** A band of moving water. Its lines drift the way it bends the pearl; three, five or seven of them say how much. */
  private current(ctx: CanvasRenderingContext2D, band: Band, alpha: number, skin: (typeof SKIN)['day' | 'night'], view: CourtView, calm: boolean): void {
    const dir = Math.sign(band.a);
    const { strength } = describeCurrents([band]);
    const lines = LINES[strength];
    const top = band.cy - band.h / 2;
    ctx.save();
    const tint = ctx.createLinearGradient(0, top, 0, top + band.h);
    tint.addColorStop(0, `${skin.band}00`);
    tint.addColorStop(0.5, `${skin.band}3D`);
    tint.addColorStop(1, `${skin.band}00`);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = tint;
    ctx.fillRect(0, top, W, band.h);

    const drift = calm ? 0 : this.time * (34 + strength * 26);
    const pearl = view.phase === 'flight' ? view.pearl : null;
    ctx.strokeStyle = skin.flow;
    ctx.fillStyle = skin.flow;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < lines; i++) {
      const base = top + (band.h * (i + 0.5)) / lines;
      const centre = 1 - Math.abs((base - band.cy) / (band.h / 2));
      const lineY = (x: number): number => {
        let y = base + Math.sin((x - dir * drift) / 26 + i * 1.7) * 2.2;
        if (pearl) {
          // The pearl pushes the lines it swims through aside.
          const dx = x - pearl.x;
          const dy = base - pearl.y;
          y += (dy >= 0 ? 9 : -9) * Math.exp(-(dx * dx) / 500 - (dy * dy) / 260);
        }
        return y;
      };
      ctx.globalAlpha = alpha * (0.34 + 0.4 * centre);
      ctx.lineWidth = 1.5 + centre * 0.8;
      ctx.setLineDash([46, 30]);
      ctx.lineDashOffset = -dir * drift + i * 23;
      ctx.beginPath();
      for (let x = -FLOW_STEP; x <= W + FLOW_STEP; x += FLOW_STEP) ctx.lineTo(x, lineY(x));
      ctx.stroke();
      ctx.setLineDash([]);
      // Arrow heads ride at the leading end of every other dash.
      const gap = 152;
      const offset = (((dir * drift + i * 53) % gap) + gap) % gap;
      ctx.globalAlpha = alpha * (0.6 + 0.35 * centre);
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      for (let x = offset - gap; x < W + gap; x += gap) {
        const y = lineY(x);
        ctx.moveTo(x - dir * 6, y - 4.5);
        ctx.lineTo(x, y);
        ctx.lineTo(x - dir * 6, y + 4.5);
      }
      ctx.stroke();
    }
    ctx.restore();
  }

  /** The next currents, in thin dashed outline. */
  private coming(ctx: CanvasRenderingContext2D, band: Band, skin: (typeof SKIN)['day' | 'night']): void {
    const dir = Math.sign(band.a);
    const { strength } = describeCurrents([band]);
    ctx.save();
    ctx.globalAlpha = 0.75;
    ctx.strokeStyle = skin.ghost;
    ctx.lineWidth = 1.5;
    ctx.setLineDash([7, 6]);
    ctx.beginPath();
    ctx.roundRect(14, band.cy - band.h / 2, W - 28, band.h, 14);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.lineCap = 'round';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    for (let i = 0; i <= strength; i++) {
      for (const side of [40, W - 40]) {
        const x = side + dir * (i - strength / 2) * 9;
        ctx.moveTo(x - dir * 4, band.cy - 7);
        ctx.lineTo(x + dir * 3, band.cy);
        ctx.lineTo(x - dir * 4, band.cy + 7);
      }
    }
    ctx.stroke();
    ctx.restore();
  }

  /** The score in the water, each player's in their own half and facing them; in Keep it up, the shared count. */
  private numbers(ctx: CanvasRenderingContext2D, view: CourtView, skin: (typeof SKIN)['day' | 'night']): void {
    ctx.save();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = skin.ink;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 96px ${FONT}`;
    for (const seat of [0, 1] as const) {
      const { reader } = this.options;
      if (this.options.together) {
        if (reader === 'both' || reader === seat) forSeat(ctx, seat, () => ctx.fillText(String(view.n), W / 2, MID + 128));
      } else forSeat(ctx, seat, () => ctx.fillText(String(view.score[seat]), W / 2, MID + 134));
    }
    ctx.restore();
  }

  private otter(ctx: CanvasRenderingContext2D, seat: Seat, view: CourtView, calm: boolean): void {
    const look = this.options.seats[seat];
    const { x: canonicalX, width } = view.paddles[seat];
    const face = COURT.face[0];
    forSeat(ctx, seat, () => {
      const x = seat === 0 ? canonicalX : W - canonicalX;
      const dip = calm ? 0 : 4 * Math.max(0, 1 - this.dip[seat] / 0.12);
      const reachOut = 1 + (calm ? 0 : 0.22 * Math.max(0, 1 - this.stretch[seat] / 0.3));
      const bob = calm ? 0 : Math.sin(this.time * 2.1 + seat * 2) * 1.2;
      const y = face + COURT.otterBehind + 8 + dip + bob;

      // The water it lies in.
      ctx.save();
      ctx.globalAlpha = 0.35;
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.ellipse(x, y + 7, width * 0.56, 13, 0, 0, TAU);
      ctx.fill();
      ctx.restore();

      let pose: OtterPose = 'bat';
      let size = (width / 0.95) * reachOut;
      let oy = y;
      let rotation = 0;
      if (this.glad[seat] > 0) {
        pose = 'cheer';
        size = 74;
        oy = y - 4 - (calm ? 0 : Math.abs(Math.sin(this.time * 9)) * 4);
      } else if (this.shrug[seat] > 0) {
        pose = 'float';
        rotation = calm ? 0 : Math.sin(this.shrug[seat] * 16) * 0.09;
      } else if (view.serve && view.serve.left > 350) pose = 'float';
      drawArcadeOtter(ctx, x, oy, size, pose, look.otter, {
        frame: otterFrame(this.time * 1000, 360), breath: 0.5 + 0.5 * Math.sin(this.time * 2.4), rotation,
      });
      this.bar(ctx, x, face + 11 + dip, width, look.color, seat);
    });
  }

  /** Exactly as wide as the paddle, so the real hit area is always in sight. Mine is plain, the other one is striped. */
  private bar(ctx: CanvasRenderingContext2D, x: number, y: number, width: number, color: string, seat: Seat): void {
    ctx.save();
    ctx.beginPath();
    ctx.roundRect(x - width / 2, y - 3.5, width, 7, 3.5);
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#17343C';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fill();
    ctx.clip();
    ctx.fillStyle = color;
    if (seat === this.options.mine) ctx.fillRect(x - width / 2 + 1.5, y - 2, width - 3, 4);
    else for (let at = x - width / 2 + 3; at < x + width / 2; at += 9) ctx.fillRect(at, y - 4, 5, 8);
    ctx.restore();
  }

  private trailDots(ctx: CanvasRenderingContext2D): void {
    ctx.save();
    ctx.fillStyle = '#FFFFFF';
    for (let i = 2; i < this.trail.length; i += 2) {
      const k = 1 - i / (this.trail.length + 2);
      ctx.globalAlpha = 0.55 * k;
      ctx.beginPath();
      ctx.arc(this.trail[i].x, this.trail[i].y, 1.5 + 6 * k, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }

  private pearl(ctx: CanvasRenderingContext2D, view: CourtView, alpha: number, calm: boolean): void {
    const { serve } = view;
    if (serve && view.pearl) {
      const done = clamp(1 - serve.left / Math.max(1, Math.min(serve.total, 1400)), 0, 1);
      this.rising(ctx, serve.toward, done, calm);
      const grown = calm ? 1 : ease.outBack(clamp((done - 0.35) / 0.4, 0, 1));
      drawPearl(ctx, view.pearl.x, view.pearl.y, COURT.pearl * grown, this.options.look);
      return;
    }
    const now = this.drawn;
    if (!view.pearl || !now) return;
    const was = this.last;
    const near = was !== null && Math.abs(was.x - now.x) < 30 && Math.abs(was.y - now.y) < 30;
    const x = near ? lerp(was.x, now.x, alpha) : now.x;
    const y = near ? lerp(was.y, now.y, alpha) : now.y;
    ctx.save();
    ctx.globalAlpha = view.pearl.alpha;
    if (!this.options.together && Math.max(...view.score) >= WIN_SCORE - 1) {
      const glow = ctx.createRadialGradient(x, y, 6, x, y, 30);
      glow.addColorStop(0, 'rgba(255, 240, 180, 0.75)');
      glow.addColorStop(1, 'rgba(255, 240, 180, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(x - 30, y - 30, 60, 60);
    }
    drawPearl(ctx, x, y, COURT.pearl, this.options.look);
    ctx.restore();
  }

  /** Bubbles gather in the middle, and a ripple arrow points where the pearl will go. */
  private rising(ctx: CanvasRenderingContext2D, toward: Seat, done: number, calm: boolean): void {
    ctx.save();
    ctx.strokeStyle = '#FFFFFF';
    ctx.lineWidth = 1.6;
    if (!calm && done < 0.75) {
      for (let i = 0; i < 9; i++) {
        const a = i * 2.4 + done * 3;
        const d = 34 * (1 - clamp(done / 0.6 - (i % 3) * 0.12, 0, 1)) + 3;
        ctx.globalAlpha = 0.8;
        ctx.beginPath();
        ctx.arc(W / 2 + Math.cos(a) * d, MID + Math.sin(a) * d, 2 + (i % 3) * 1.3, 0, TAU);
        ctx.stroke();
      }
    }
    forSeat(ctx, toward, () => {
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.lineWidth = 3.5;
      for (let i = 0; i < 3; i++) {
        const wave = calm ? 0.85 : 0.35 + 0.65 * Math.max(0, Math.sin(this.time * 7 - i * 1.1));
        ctx.globalAlpha = wave;
        const y = MID + 22 + i * 10;
        const half = 13 - i * 2.5;
        ctx.beginPath();
        ctx.moveTo(W / 2 - half, y);
        ctx.quadraticCurveTo(W / 2, y + 11, W / 2 + half, y);
        ctx.stroke();
      }
    });
    ctx.restore();
  }

  // ---------------------------------------------------------------- words

  private readers(): readonly Seat[] {
    return this.options.reader === 'both' ? [0, 1] : [this.options.reader];
  }

  private words(ctx: CanvasRenderingContext2D, view: CourtView): void {
    for (const seat of this.readers()) {
      forSeat(ctx, seat, () => {
        if (view.count !== null) this.digit(ctx, view.count);
        else if (this.say) this.pill(ctx, this.say.text, MID + 74, Math.min(1, this.say.left / 0.2), this.say.strong);
      });
    }
    for (const pop of this.pops) {
      const reader = this.options.reader === 'both' ? pop.seat : this.options.reader;
      // Above the otter that caught it, the right way up for whoever reads it.
      const above = COURT.face[pop.seat] + (pop.seat === 0 ? -34 - pop.age * 22 : 34 + pop.age * 22);
      forSeat(ctx, reader, () => {
        ctx.save();
        ctx.globalAlpha = Math.min(1, (0.9 - pop.age) / 0.3);
        ctx.font = `700 24px ${FONT}`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.lineWidth = 5;
        ctx.lineJoin = 'round';
        ctx.strokeStyle = '#17343C';
        ctx.fillStyle = '#FFF3C4';
        const x = clamp(reader === 0 ? pop.x : W - pop.x, 34, W - 34);
        const y = reader === 0 ? above : H - above;
        ctx.strokeText(pop.text, x, y);
        ctx.fillText(pop.text, x, y);
        ctx.restore();
      });
    }
  }

  private digit(ctx: CanvasRenderingContext2D, n: number): void {
    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `700 88px ${FONT}`;
    ctx.lineWidth = 12;
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#17343C';
    ctx.fillStyle = '#FFFFFF';
    ctx.strokeText(String(n), W / 2, MID + 104);
    ctx.fillText(String(n), W / 2, MID + 104);
    ctx.restore();
  }

  private pill(ctx: CanvasRenderingContext2D, text: string, y: number, alpha: number, strong: boolean): void {
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.font = strong ? `700 21px ${FONT}` : `800 15px ${BODY}`;
    const w = ctx.measureText(text).width + (strong ? 34 : 26);
    const h = strong ? 38 : 28;
    ctx.beginPath();
    ctx.roundRect((W - w) / 2, y - h / 2, w, h, h / 2);
    ctx.fillStyle = strong ? '#FFF3C4' : 'rgba(15, 48, 58, 0.86)';
    ctx.fill();
    ctx.fillStyle = strong ? '#17343C' : '#FFFFFF';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, W / 2, y + 1);
    ctx.restore();
  }
}

