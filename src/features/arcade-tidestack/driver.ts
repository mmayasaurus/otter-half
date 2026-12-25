// What the play surface needs from a game: advance one step, fill the picture, say how things stand.
// Solo runs and duels drive the simulation; the shared well has its own driver in coopDriver.ts.

import { COMFORT, riseInterval } from './rules';
import type { EchoPlayer, Recorder } from './record';
import type { EchoPicture, Picture } from './render/well';
import { landingY, stepSim, type SimEvent, type SimState } from './sim';

export interface DriverStatus {
  phase: string;
  score: number;
  tide: number;
  rows: number;
}

export interface Driver {
  /** One 60th of a second with this step's inputs. */
  tick(inputs: readonly number[]): readonly SimEvent[];
  /** Steps since the latest piece appeared, for the drop guard. */
  sinceSpawn(): number;
  fill(pic: Picture): void;
  /** Writes into and returns one reused object. */
  status(): DriverStatus;
}

const NEVER: readonly SimEvent[] = Object.freeze([]) as readonly SimEvent[];
/** The gauge gets restless in its last three seconds. */
const WARN_STEPS = 180;

export interface SimDriverOptions {
  recorder?: Recorder;
  echo?: EchoPlayer | null;
  echoLook?: { label: string; color: string; format: (score: number) => string };
  /** Show the queue of incoming swells. */
  rail?: boolean;
}

export function simDriver(sim: SimState, opts: SimDriverOptions = {}): Driver {
  const status: DriverStatus = { phase: 'entry', score: 0, tide: 0, rows: 0 };
  const { recorder, echo, echoLook } = opts;
  const timed = sim.mode !== 'sandbox';
  let echoScore = -1;
  const echoPic: EchoPicture | null = echo && echoLook
    ? { cells: echo.sim.cells, tide: 0, piece: null, label: echoLook.label, score: '', color: echoLook.color } : null;
  const previews = COMFORT[sim.comfort].previews;

  return {
    tick(inputs) {
      if (sim.phase === 'over') return NEVER;
      // Only inputs that reach the simulation are recorded, against the step they are applied in.
      const events = stepSim(sim, inputs);
      if (recorder && inputs.length > 0) recorder.push(sim.step, inputs);
      echo?.step();
      return events;
    },
    sinceSpawn: () => (sim.phase === 'falling' ? sim.sinceSpawn : Number.POSITIVE_INFINITY),
    fill(pic) {
      pic.cells = sim.cells;
      pic.tide = sim.tide;
      pic.piece = sim.phase === 'falling' ? sim.piece : null;
      pic.landing = pic.piece ? landingY(sim) : 0;
      pic.next = sim.queue;
      pic.nextCount = previews;
      pic.nextOwners = null;
      pic.pocket = sim.pocket;
      pic.pocketUsed = sim.pocketUsed;
      pic.bagLeft = sim.bagLeft;
      pic.pearlBag = sim.bagNo % 3 === 2;
      const whole = riseInterval(sim.tideRises);
      pic.gauge = timed ? 1 - sim.tideClock / whole : 0;
      pic.gaugeSeconds = Math.max(1, Math.ceil(sim.tideClock / 60));
      pic.gaugeWarn = timed && sim.tideClock <= WARN_STEPS;
      pic.waiting = sim.pendingRises;
      pic.rail = opts.rail ? sim.swellQueue : null;
      if (echoPic && echo && echoLook && echo.valid) {
        echoPic.tide = echo.sim.tide;
        echoPic.piece = echo.sim.piece;
        if (echo.sim.score !== echoScore) {
          echoScore = echo.sim.score;
          echoPic.score = echoLook.format(echoScore);
        }
        pic.echo = echoPic;
      } else pic.echo = null;
    },
    status() {
      status.phase = sim.phase;
      status.score = sim.score;
      status.tide = sim.tide;
      status.rows = sim.rows;
      return status;
    },
  };
}
