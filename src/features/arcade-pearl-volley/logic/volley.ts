// A whole match on one phone (spec 4 and 5.1), one fixed step at a time. `stepVolley` moves the state on in place and
// says what happened; pictures, sounds and particles hang on those events and on nothing else.
import { rng } from '@/core/gamekit';
import { currentsFor, stageOf } from './currents';
import { aim, bounce, crossed, crossingAt, newPaddle, offsetOn, paddleSpeed, stepPaddle, stepPearl, touches } from './pearl';
import { COURT, PEARL, SERVE, TIDE_EVERY, WIN_SCORE, speed, steps } from './tuning';
import { isTogether, other, type Band, type ModeId, type Paddle, type Pearl, type Seat, type SeatInput, type VolleyEvent } from './types';

export interface VolleyState {
  mode: ModeId;
  seed: number;
  score: [number, number];
  /** 1-based. */
  rally: number;
  /** Returns in this rally. */
  n: number;
  toward: Seat;
  phase: 'serve' | 'flight' | 'late' | 'past' | 'over';
  phaseSteps: number;
  /** How long the current serve waits, in steps. */
  wait: number;
  pearl: Pearl;
  bands: Band[];
  paddles: [Paddle, Paddle];
  longest: number;
  winner: Seat | null;
}

export const firstToward = (seed: number): Seat => rng(seed).fork('first').int(0, 1) as Seat;

/** The pearl as it leaves the middle of the court. */
export function servePearl(seed: number, rally: number, toward: Seat, together: boolean): Pearl {
  const pearl: Pearl = { x: COURT.w / 2, y: COURT.mid, vx: 0, vy: 0, v: speed(0, together), spin: 0 };
  aim(pearl, rng(seed).fork(`serve:${rally}`).pick(SERVE.slopes), toward === 0);
  return pearl;
}

export function newVolley(o: { mode: ModeId; seed: number; widths: readonly [number, number] }): VolleyState {
  const together = isTogether(o.mode);
  const toward = firstToward(o.seed);
  return {
    mode: o.mode, seed: o.seed, score: [0, 0], rally: 1, n: 0, toward, phase: 'serve', phaseSteps: 0,
    wait: steps(together ? SERVE.rallyMs : SERVE.waitMs),
    pearl: servePearl(o.seed, 1, toward, together), bands: currentsFor(o.seed, 1, 0),
    paddles: [newPaddle(o.widths[0]), newPaddle(o.widths[1])], longest: 0, winner: null,
  };
}

function enter(s: VolleyState, phase: VolleyState['phase']): void {
  s.phase = phase;
  s.phaseSteps = 0;
}

function sendBack(s: VolleyState, x: number, o: number, late: boolean, events: VolleyEvent[]): void {
  const seat = s.toward;
  s.n += 1;
  s.longest = Math.max(s.longest, s.n);
  s.pearl = bounce(x, seat, o, paddleSpeed(s.paddles[seat]), speed(s.n, isTogether(s.mode)));
  s.toward = other(seat);
  enter(s, 'flight');
  events.push({ t: 'return', seat, n: s.n, x, edge: o });
  if (late) events.push({ t: 'save', seat });
  if (s.n % TIDE_EVERY === 0) {
    s.bands = currentsFor(s.seed, s.rally, stageOf(s.n));
    events.push({ t: 'tide', bands: s.bands });
  }
}

function slip(s: VolleyState, events: VolleyEvent[]): void {
  const seat = s.toward;
  events.push({ t: 'slip', seat });
  if (isTogether(s.mode)) {
    enter(s, 'over');
    events.push({ t: 'over', winner: null });
    return;
  }
  const scorer = other(seat);
  s.score[scorer] += 1;
  events.push({ t: 'score', seat: scorer });
  if (s.score[scorer] >= WIN_SCORE) {
    s.winner = scorer;
    enter(s, 'over');
    events.push({ t: 'over', winner: scorer });
  } else enter(s, 'past');
}

function nextRally(s: VolleyState, events: VolleyEvent[]): void {
  // The pearl goes to whoever scored last: the player who just missed gets the calmer start.
  const scorer = other(s.toward);
  s.rally += 1;
  s.n = 0;
  s.toward = scorer;
  s.bands = currentsFor(s.seed, s.rally, 0);
  s.pearl = servePearl(s.seed, s.rally, scorer, false);
  // The 1.4 s between rallies began when the pearl slipped past, so its drift is part of them (as on two phones).
  s.wait = steps(SERVE.waitMs) - PEARL.pastSteps;
  enter(s, 'serve');
  events.push({ t: 'tide', bands: s.bands });
}

/** One step of play. */
export function stepVolley(s: VolleyState, inputs: readonly [SeatInput, SeatInput]): VolleyEvent[] {
  const events: VolleyEvent[] = [];
  stepPaddle(s.paddles[0], inputs[0]);
  stepPaddle(s.paddles[1], inputs[1]);
  s.phaseSteps += 1;

  if (s.phase === 'serve') {
    if (s.phaseSteps >= s.wait) {
      enter(s, 'flight');
      events.push({ t: 'serve', toward: s.toward });
    }
    return events;
  }

  // Once the match is decided the pearl only drifts on; the renderer decides how slowly that is shown.
  const before = { x: s.pearl.x, y: s.pearl.y };
  if (stepPearl(s.pearl, s.bands) && s.phase === 'flight') events.push({ t: 'wall', x: s.pearl.x, y: s.pearl.y });
  const seat = s.toward;
  const paddle = s.paddles[seat];

  if (s.phase === 'flight' && crossed(s.pearl.y, seat)) {
    const { x } = crossingAt(before, s.pearl, seat);
    if (touches(x, paddle.x, paddle.width)) sendBack(s, x, offsetOn(x, paddle.x, paddle.width), false, events);
    else enter(s, 'late');
  } else if (s.phase === 'late') {
    if (touches(s.pearl.x, paddle.x, paddle.width)) sendBack(s, s.pearl.x, s.pearl.x >= paddle.x ? 1 : -1, true, events);
    else if (s.phaseSteps >= PEARL.lateSteps) slip(s, events);
  } else if (s.phase === 'past' && s.phaseSteps >= PEARL.pastSteps) nextRally(s, events);
  return events;
}
