// Echoes: recording a sprint as its input codes, and replaying one step for step beside a later run.

import { createInputLog, decodeInputs, type GhostBlob, type InputEvent } from '@/kits/arcade-kit';
import {
  COMFORT_ORDER, ECHO_HEADER, ECHO_MAX_CHARS, MODES, RULES_VERSION, type Comfort,
} from './rules';
import { createSim, stepSim, type SimState } from './sim';

export interface Recorder {
  /** Store the inputs that were passed to the step that made `sim.step === step`. */
  push(step: number, inputs: readonly number[]): void;
  /** Undefined when the log is too long to keep; the run then counts without an echo. */
  finish(score: number): GhostBlob | undefined;
}

export function createRecorder(seed: number, comfort: Comfort): Recorder {
  const log = createInputLog();
  log.push(0, ECHO_HEADER + COMFORT_ORDER.indexOf(comfort));
  return {
    push(step, inputs) {
      for (let i = 0; i < inputs.length; i++) log.push(step, inputs[i]);
    },
    finish(score) {
      const blob = log.toGhost({ seed, rulesVersion: RULES_VERSION, score });
      return blob && blob.inputs.length <= ECHO_MAX_CHARS ? blob : undefined;
    },
  };
}

export interface EchoPlayer {
  readonly sim: SimState;
  /** False once the replay is known not to match its recording; hide it then. */
  valid: boolean;
  /** Advance the echo by one step. */
  step(): void;
}

/** A second simulation fed with the recorded inputs. Null when the blob is not one of ours. */
export function createEcho(blob: GhostBlob): EchoPlayer | null {
  if (blob.v !== 1 || blob.rulesVersion !== RULES_VERSION) return null;
  let events: InputEvent[];
  try {
    events = decodeInputs(blob.inputs);
  } catch {
    return null;
  }
  const comfort = COMFORT_ORDER[(events[0]?.code ?? -1) - ECHO_HEADER];
  if (!comfort || events[0].step !== 0) return null;

  const sim = createSim({ mode: 'sprint', seed: blob.seed, comfort });
  const due: number[] = [];
  let at = 1;
  const player: EchoPlayer = {
    sim,
    valid: true,
    step() {
      if (sim.phase === 'over') return;
      const next = sim.step + 1;
      due.length = 0;
      while (at < events.length && events[at].step <= next) due.push(events[at++].code);
      stepSim(sim, due);
      if (sim.step >= MODES.sprint.timeLimit && sim.score !== blob.score) {
        player.valid = false;
        if (import.meta.env?.DEV) console.warn('Tidestack: an echo did not match its recording and was hidden');
      }
    },
  };
  return player;
}

/** Replay a whole recording at once (tests and integrity checks). */
export function replayEcho(blob: GhostBlob): SimState | null {
  const echo = createEcho(blob);
  if (!echo) return null;
  while (echo.sim.phase !== 'over') echo.step();
  return echo.sim;
}
