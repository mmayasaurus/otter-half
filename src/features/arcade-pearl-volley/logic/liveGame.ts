// One phone's side of a two-phone match (spec 5.4). It owns no score: that is the session's shared state, handed in
// through `court()`. It keeps the pearl, decides about the legs that travel toward my seat, and hides the delay of the
// others. Everything it needs from outside is injected, so the tests can join two of them with an adjustable delay.
import { damp } from '@/core/gamekit';
import { comingCurrents, currentsFor, stageOf } from './currents';
import { courtResult, type CourtInput, type CourtState } from './court';
import { Drift, SLOW_MS, SLOW_RATE, type CourtGame, type CourtView, type PearlView } from './game';
import {
  delayFor, legFrom, legMsg, newHand, planArrival, showComing, showLeaving, stepHand,
  type ChannelMsg, type Hand, type HandEvent, type Leg,
} from './handoff';
import { along, bounce, newPaddle, offsetOn, paddleSpeed, stepPaddle, touches, trace, type Path } from './pearl';
import { HZ, LIVE, PEARL, SERVE, STEP_MS, TIDE_EVERY, speed, steps } from './tuning';
import { isTogether, other, type Band, type LiveMode, type Paddle, type Seat, type SeatInput, type VolleyEvent } from './types';
import { servePearl } from './volley';

export interface LiveIo {
  /** The shared play clock in ms, without pauses. */
  now(): number;
  /** Hand an input to the session. False: it was not taken, because the match is paused. */
  send(input: CourtInput): boolean;
  post(msg: ChannelMsg): void;
  /** One-way delay in ms, or null while it is unknown. */
  latency(): number | null;
}

export interface LiveOptions {
  mode: LiveMode;
  seed: number;
  seat: Seat;
  /** Mine is certain; the other one is corrected by the first paddle message. */
  widths: readonly [number, number];
  io: LiveIo;
  calm?: boolean;
}

/** A serve this far in the past was not meant for a phone that hears of it only now (it has just come back). */
const STALE_SERVE_MS = 400;
const PADDLE_STEPS = Math.ceil(HZ / 15);

interface Shown { leg: Leg; path: Path }

export class LiveGame implements CourtGame {
  readonly seat: Seat;
  private readonly o: LiveOptions;
  private readonly far: Seat;
  private hand: Hand;
  private court_: CourtState | null = null;
  private bands: Band[];
  private flight: Shown | null = null;
  /** The leg that was still on its way to the far side when the next one was announced. */
  private before: Shown | null = null;
  private lag = 0;
  /** How late the far end is shown; fixed for a leg, so that a shaky connection never makes the pearl jump. */
  private delay: number = LIVE.delayMin;
  private announced = true;
  private tested = false;
  private walls = 0;
  private drift: Drift | null = null;
  private frozen: PearlView | null = null;
  private readonly paddles: [Paddle, Paddle];
  private farX: number;
  private lean = 0;
  private t = 0;
  private since = 0;
  private wait = 0;
  private over = false;
  private count = 0;
  private sent = { x: Number.NaN, ago: 0 };
  private queue: VolleyEvent[] = [];

  constructor(o: LiveOptions) {
    this.o = o;
    this.seat = o.seat;
    this.far = other(o.seat);
    this.hand = newHand(o.seat);
    this.paddles = [newPaddle(o.widths[0]), newPaddle(o.widths[1])];
    this.farX = this.paddles[this.far].x;
    this.bands = currentsFor(o.seed, 1, 0);
  }

  get holding(): Hand['at'] {
    return this.hand.at;
  }
  get serveNo(): number {
    return this.hand.serveNo;
  }

  private clock(): number {
    this.t = Math.max(this.t, this.o.io.now());
    return this.t;
  }

  private dispatch(e: HandEvent): void {
    const [next, effect] = stepHand(this.hand, e);
    if (next.at !== this.hand.at) this.since = this.t;
    this.hand = next;
    if (effect?.t === 'send-leg') this.o.io.post(legMsg(effect.leg));
    else if (effect?.t === 'send') this.o.io.send(effect.input);
  }

  // ---------------------------------------------------------------- news from outside

  /** The shared state, whenever it changes (and once when the match begins or this phone comes back). */
  court(court: CourtState): void {
    const was = this.court_;
    this.court_ = court;
    if (court.serveNo <= this.hand.serveNo) return;
    const t = this.clock();
    const still = this.pearl();
    if (was && court.last && court.rally > was.rally) this.settle(was, court, court.last);
    else this.drift = null;
    this.frozen = court.heldBy === null ? null : still;
    const early = this.hand.early;
    this.flight = null;
    this.before = null;
    this.announced = true;
    this.wait = court.serveAt === null ? 0 : court.serveAt - t;
    if (!this.over) {
      this.count = 0;
      this.bands = currentsFor(this.o.seed, court.rally, 0);
      this.queue.push({ t: 'tide', bands: this.bands });
    }
    this.dispatch({ t: 'court', court });
    if (this.over) this.dispatch({ t: 'freeze' });
    else if (early && this.hand.leg === early) this.take(early);
    else if (court.serveAt !== null && t > court.serveAt + STALE_SERVE_MS) {
      this.dispatch({ t: 'freeze' });
      this.dispatch({ t: 'thaw' });
    }
  }

  /** A slip was accepted: the pearl drifts out on both phones, and on the last one it does so slowly. */
  private settle(was: CourtState, court: CourtState, last: NonNullable<CourtState['last']>): void {
    const mine = last.seat === this.seat;
    if (!mine) this.queue.push({ t: 'slip', seat: last.seat });
    const result = courtResult(this.o.mode)(court);
    this.over = result !== null;
    const slow = this.over && this.o.calm !== true;
    const shown = this.flight;
    if (shown) {
      const at = mine ? Math.max(shown.path.face, (this.t - shown.leg.t0) / STEP_MS) : shown.path.face;
      this.drift = new Drift(shown.path, at, slow ? SLOW_RATE : 1, slow ? steps(SLOW_MS) : PEARL.pastSteps);
    }
    if (this.o.mode === 'live') {
      const scorer: Seat = court.score[0] > was.score[0] ? 0 : 1;
      this.queue.push({ t: 'score', seat: scorer });
    }
    if (result) this.queue.push({ t: 'over', winner: result.winner });
  }

  receive(msg: ChannelMsg): void {
    if (msg.k === 'p') {
      this.farX = msg.x;
      this.paddles[this.far].width = msg.w;
      return;
    }
    if (this.over) return;
    this.clock();
    const leg = legFrom(msg);
    this.dispatch({ t: 'leg', leg });
    if (this.hand.at === 'mine' && this.hand.leg === leg) this.take(leg);
  }

  /** The other phone has hit the pearl back to me. */
  private take(leg: Leg): void {
    const bands = this.bandsAt(leg.n);
    const path = trace(leg.start, bands);
    const { lag, defer } = planArrival(this.t - leg.t0, path, delayFor(this.o.io.latency()));
    this.before = this.flight;
    this.flight = { leg: { ...leg, t0: leg.t0 + defer }, path };
    this.lag = lag;
    this.announced = false;
    this.tested = false;
    this.walls = 0;
    this.farX = leg.px ?? leg.start.x;
    this.lean = LIVE.leanMs;
  }

  /** The session stopped, because somebody is missing or this phone is hidden. */
  pause(): void {
    if (this.hand.at !== 'frozen') this.frozen = this.pearl();
    this.dispatch({ t: 'freeze' });
  }

  /** It goes again: ask for the interrupted rally once more. */
  resume(): void {
    this.clock();
    this.since = this.t;
    if (!this.over) this.dispatch({ t: 'thaw' });
  }

  // ---------------------------------------------------------------- one step

  private bandsAt(n: number): Band[] {
    return currentsFor(this.o.seed, this.court_?.rally ?? 1, stageOf(n));
  }

  private mark(seat: Seat, leg: Leg, edge: number): void {
    this.count = leg.n;
    this.queue.push({ t: 'return', seat, n: leg.n, x: leg.start.x, edge });
    if (leg.n % TIDE_EVERY === 0) {
      this.bands = this.bandsAt(leg.n);
      this.queue.push({ t: 'tide', bands: this.bands });
    }
  }

  private sendBack(x: number, o: number, at: number, late: boolean): void {
    const { flight } = this;
    if (!flight) return;
    const paddle = this.paddles[this.seat];
    const n = flight.leg.n + 1;
    const start = bounce(x, this.seat, o, paddleSpeed(paddle), speed(n, isTogether(this.o.mode)));
    const leg: Leg = { serveNo: flight.leg.serveNo, n, t0: at, start, toward: this.far, px: paddle.x };
    this.flight = { leg, path: trace(start, this.bandsAt(n)) };
    this.before = null;
    this.delay = delayFor(this.o.io.latency());
    this.walls = 0;
    this.dispatch({ t: 'returned', leg });
    this.mark(this.seat, leg, o);
    if (late) this.queue.push({ t: 'save', seat: this.seat });
  }

  /** The pearl is mine: only this phone says whether it was returned. */
  private judge(t: number): void {
    const { flight } = this;
    if (!flight) return;
    const at = (t - flight.leg.t0) / STEP_MS;
    if (at < flight.path.face) return;
    const paddle = this.paddles[this.seat];
    if (!this.tested) {
      this.tested = true;
      const { x, face } = flight.path;
      if (touches(x, paddle.x, paddle.width)) {
        this.sendBack(x, offsetOn(x, paddle.x, paddle.width), flight.leg.t0 + face * STEP_MS, false);
        return;
      }
    }
    if (at <= flight.path.face + PEARL.lateSteps) {
      const { x } = along(flight.path, at);
      if (touches(x, paddle.x, paddle.width)) this.sendBack(x, x >= paddle.x ? 1 : -1, t, true);
      return;
    }
    this.queue.push({ t: 'slip', seat: this.seat });
    this.dispatch({ t: 'missed', x: flight.path.x });
  }

  step(inputs: readonly [SeatInput, SeatInput]): VolleyEvent[] {
    const t = this.clock();
    stepPaddle(this.paddles[this.seat], inputs[this.seat]);
    const far = this.paddles[this.far];
    this.lean = Math.max(0, this.lean - STEP_MS);
    far.x = damp(far.x, this.farX, this.lean > 0 ? 45 : LIVE.ease, 1 / HZ);
    this.tell();
    this.drift?.step();

    const court = this.court_;
    if (!this.over && court) {
      const { hand } = this;
      const quiet = t - this.since;
      if (hand.at === 'waiting' && court.serveAt !== null && t >= court.serveAt) this.serve(court, court.serveAt);
      if (this.hand.at === 'mine') {
        if (!this.announced && this.flight && t - this.flight.leg.t0 >= this.lag) {
          this.announced = true;
          this.before = null;
          const { leg } = this.flight;
          this.mark(this.far, leg, offsetOn(leg.start.x, leg.px ?? leg.start.x, far.width));
        }
        this.judge(t);
      } else if (this.hand.at === 'theirs' && this.flight) {
        if (t - this.flight.leg.t0 > this.flight.path.face * STEP_MS + LIVE.silenceMs) this.dispatch({ t: 'silence' });
      } else if ((this.hand.at === 'settling' || this.hand.at === 'frozen') && court.heldBy === null && quiet > LIVE.stuckMs) {
        this.since = t;
        this.dispatch({ t: 'silence' });
      }
      this.touchWalls();
    }
    const events = this.queue;
    this.queue = [];
    return events;
  }

  private serve(court: CourtState, at: number): void {
    const start = servePearl(this.o.seed, court.rally, court.toward, isTogether(this.o.mode));
    const leg: Leg = { serveNo: court.serveNo, n: 0, t0: at, start, toward: court.toward, px: null };
    this.flight = { leg, path: trace(start, this.bands) };
    this.before = null;
    this.drift = null;
    this.lag = 0;
    this.delay = delayFor(this.o.io.latency());
    this.announced = true;
    this.tested = false;
    this.walls = 0;
    this.dispatch({ t: 'serve', leg });
    this.queue.push({ t: 'serve', toward: court.toward });
  }

  /** My paddle, at most 15 times a second and at least once. */
  private tell(): void {
    const mine = this.paddles[this.seat];
    this.sent.ago += 1;
    const moved = !(Math.abs(mine.x - this.sent.x) < 1);
    if ((moved && this.sent.ago >= PADDLE_STEPS) || this.sent.ago >= steps(LIVE.keepAliveMs)) {
      this.sent = { x: mine.x, ago: 0 };
      this.o.io.post({ k: 'p', s: this.hand.serveNo, x: mine.x, w: mine.width });
    }
  }

  private touchWalls(): void {
    const { flight } = this;
    if (!flight || this.before || (this.hand.at !== 'mine' && this.hand.at !== 'theirs')) return;
    const at = this.shownMs(flight) / STEP_MS;
    while (this.walls < flight.path.walls.length && at >= flight.path.walls[this.walls]) {
      const i = flight.path.walls[this.walls++];
      if (i <= flight.path.face) this.queue.push({ t: 'wall', x: flight.path.xs[i], y: flight.path.ys[i] });
    }
  }

  // ---------------------------------------------------------------- the picture

  /** Ms into a leg that is shown right now, with the delay hidden in the far half of the court. */
  private shownMs(shown: Shown): number {
    const t = this.t - shown.leg.t0;
    return shown.leg.toward === this.seat ? showComing(t, shown.path, this.lag) : showLeaving(t, shown.path, this.delay);
  }

  private pearl(): PearlView | null {
    const drift = this.drift?.view();
    if (drift) return drift;
    if (this.over) return null;
    const { at } = this.hand;
    if (at === 'waiting') return { x: 180, y: 300, alpha: 1 };
    if (at === 'frozen') return this.frozen;
    const { flight } = this;
    if (!flight) return null;
    // Until the picture of their return begins, the old leg is still arriving on the far side.
    const waitingForPicture = at === 'mine' && this.before !== null && this.t - flight.leg.t0 < this.lag;
    const shown = waitingForPicture && this.before ? this.before : flight;
    const pos = along(shown.path, this.shownMs(shown) / STEP_MS);
    const past = at === 'settling' && flight.leg.toward === this.seat ? (this.t - flight.leg.t0) / STEP_MS - flight.path.face : 0;
    return { ...pos, alpha: Math.max(0, 1 - past / PEARL.pastSteps) };
  }

  view(): CourtView {
    const court = this.court_;
    const { at } = this.hand;
    const waiting = at === 'waiting' && !this.over && court !== null && court.serveAt !== null;
    const left = waiting && court.serveAt !== null ? Math.max(0, court.serveAt - this.t) : 0;
    const drifting = this.drift?.view() != null;
    return {
      phase: this.over ? 'over' : drifting ? 'past' : waiting ? 'serve' : at === 'frozen' ? 'frozen' : 'flight',
      pearl: this.pearl(),
      serve: waiting && !drifting ? { left, total: Math.max(this.wait, 1), toward: court.toward } : null,
      count: waiting && this.wait > SERVE.waitMs + 300 && left > 0 ? Math.min(3, Math.ceil(left / 1000)) : null,
      bands: this.bands,
      coming: comingCurrents(this.o.seed, court?.rally ?? 1, this.count),
      paddles: this.paddles,
      score: court?.score ?? [0, 0],
      rally: court?.rally ?? 1,
      n: this.count,
      longest: Math.max(court?.longest ?? 0, this.count),
    };
  }

  target(seat: Seat): number | null {
    return seat === this.seat && this.hand.at === 'mine' && this.flight ? this.flight.path.x : null;
  }
}
