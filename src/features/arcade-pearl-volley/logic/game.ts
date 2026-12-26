// What the canvas plays: a game that moves on by one step and can be looked at. One phone (this file) and two phones
// (liveGame.ts) give the picture the same shape, so there is one renderer and one screen for both.
import { comingCurrents } from './currents';
import { along, clampTo, trace, type Path } from './pearl';
import { createPebble, predict, type Bot } from './pebble';
import { PEARL, STEP_MS, steps } from './tuning';
import type { Band, ComfortLevel, LocalMode, Seat, SeatInput, VolleyEvent } from './types';
import { newVolley, stepVolley, type VolleyState } from './volley';

export interface PearlView { x: number; y: number; alpha: number }

export interface CourtView {
  phase: 'serve' | 'flight' | 'past' | 'over' | 'frozen';
  pearl: PearlView | null;
  /** While the pearl waits in the middle: ms to go, how long the wait is, and which way it will set off. */
  serve: { left: number; total: number; toward: Seat } | null;
  /** 3, 2 or 1 over the middle of the court. */
  count: number | null;
  bands: readonly Band[];
  /** The next currents, once they are shown in outline. */
  coming: readonly Band[] | null;
  paddles: readonly [{ x: number; width: number }, { x: number; width: number }];
  score: readonly [number, number];
  rally: number;
  n: number;
  longest: number;
}

export interface CourtGame {
  step(inputs: readonly [SeatInput, SeatInput]): VolleyEvent[];
  view(): CourtView;
  /** Where the pearl will meet `seat`'s face line, or null when it is not on its way there. */
  target(seat: Seat): number | null;
}

/** The last pearl of a match drifts out in slow motion. */
export const SLOW_MS = 700;
export const SLOW_RATE = 0.3;
const LEAD_BEAT = steps(500);

/** A pearl that has slipped past: it follows its path, slowly or not, and fades. */
export class Drift {
  private readonly path: Path;
  private at: number;
  private readonly rate: number;
  private left: number;
  private readonly total: number;
  constructor(path: Path, at: number, rate: number, total: number) {
    this.path = path;
    this.at = at;
    this.rate = rate;
    this.left = total;
    this.total = total;
  }
  step(): void {
    this.at += this.rate;
    this.left = Math.max(0, this.left - 1);
  }
  view(): PearlView | null {
    return this.left > 0 ? { ...along(this.path, this.at), alpha: clampTo((this.left / this.total) * 1.6, 0, 1) } : null;
  }
}

export interface LocalOptions {
  mode: LocalMode;
  seed: number;
  widths: readonly [number, number];
  /** The level Pebble plays at, in seat 1. */
  pebble?: ComfortLevel;
  /** Start with a 3-2-1. */
  lead?: boolean;
  /** No slow motion at the end. */
  calm?: boolean;
}

export class LocalGame implements CourtGame {
  readonly state: VolleyState;
  private readonly bot: Bot | null;
  private readonly calm: boolean;
  private lead: number;
  private drift: Drift | null = null;

  constructor(o: LocalOptions) {
    this.state = newVolley(o);
    this.bot = o.mode === 'pebble' ? createPebble(o.pebble ?? 'rolling', o.seed) : null;
    this.calm = o.calm === true;
    this.lead = o.lead ? 3 * LEAD_BEAT : 0;
  }

  step(inputs: readonly [SeatInput, SeatInput]): VolleyEvent[] {
    if (this.lead > 0) this.lead -= 1;
    const s = this.state;
    if (this.lead > 0) s.phaseSteps = -1; // otters may already move; the serve waits for the count
    if (s.phase === 'over') {
      this.drift?.step();
      return [];
    }
    const events = stepVolley(s, this.bot ? [inputs[0], this.bot.think(s)] : inputs);
    if (events.some((e) => e.t === 'over')) {
      this.drift = this.calm
        ? new Drift(trace(s.pearl, s.bands), 0, 1, PEARL.pastSteps)
        : new Drift(trace(s.pearl, s.bands), 0, SLOW_RATE, steps(SLOW_MS));
    }
    return events;
  }

  view(): CourtView {
    const s = this.state;
    const serving = s.phase === 'serve';
    const counting = this.lead > 0;
    return {
      phase: serving ? 'serve' : s.phase === 'past' || s.phase === 'over' ? s.phase : 'flight',
      pearl: s.phase === 'over' ? (this.drift?.view() ?? null)
        : { x: s.pearl.x, y: s.pearl.y, alpha: s.phase === 'past' ? 1 - s.phaseSteps / PEARL.pastSteps : 1 },
      serve: serving ? { left: Math.max(0, s.wait - Math.max(0, s.phaseSteps) + this.lead) * STEP_MS, total: s.wait * STEP_MS, toward: s.toward } : null,
      count: counting ? Math.ceil(this.lead / LEAD_BEAT) : null,
      bands: s.bands,
      coming: comingCurrents(s.seed, s.rally, s.n),
      paddles: s.paddles,
      score: s.score, rally: s.rally, n: s.n, longest: s.longest,
    };
  }

  target(seat: Seat): number | null {
    const s = this.state;
    return s.toward === seat && s.phase === 'flight' ? predict(s.pearl, s.bands, seat) : null;
  }
}

// ---------------------------------------------------------------- development autopilot

export type Pilot = 'perfect' | 'miss' | 'off';
const SPOTS = [0.25, -0.3, 0.45, -0.1, -0.5] as const;

/** Plays one seat for the two-phone scenario, which cannot chase a pearl with scripted fingers. */
export function pilotInput(pilot: Pilot, game: CourtGame, seat: Seat): SeatInput {
  const x = game.target(seat);
  const { n, paddles } = game.view();
  if (x === null) return { to: paddles[seat].x };
  // Off-centre by turns, so that rallies wander; never far enough to miss.
  if (pilot === 'perfect') return { to: x - (SPOTS[n % SPOTS.length] * paddles[seat].width) / 2 };
  return { to: x < 180 ? 320 : 40 };
}

