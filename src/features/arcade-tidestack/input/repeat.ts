// Hold-to-repeat and the input queue between the controls and the simulation. Both count simulation steps,
// never milliseconds, so what a player feels is what the recording stores.

import { DROP_GUARD_STEPS, IN, MAX_INPUTS_PER_STEP } from '../rules';

/** Step down repeats at a fixed pace with no extra delay. */
const DOWN_EVERY = 3;

export interface RepeatTiming {
  /** Steps a direction is held before it repeats. */
  delay: number;
  /** Steps between repeats. */
  every: number;
}

export interface HoldRepeat {
  /** Call on pointer down: the first input goes out at once. */
  press(code: number): void;
  release(code: number): void;
  releaseAll(): void;
  /** Call once per simulation step. */
  tick(): void;
  held(code: number): boolean;
}

/** Repeats left, right and step down while held. When both sides are held, the latest one wins. */
export function createHoldRepeat(emit: (code: number) => void, timing: () => RepeatTiming): HoldRepeat {
  const sides: number[] = [];
  let sideTicks = 0;
  let down = false;
  let downTicks = 0;
  const isSide = (code: number): boolean => code === IN.LEFT || code === IN.RIGHT;
  return {
    press(code) {
      if (isSide(code)) {
        const i = sides.indexOf(code);
        if (i >= 0) sides.splice(i, 1);
        sides.push(code);
        sideTicks = 0;
      } else if (code === IN.DOWN) {
        down = true;
        downTicks = 0;
      }
      emit(code);
    },
    release(code) {
      if (code === IN.DOWN) down = false;
      const i = sides.indexOf(code);
      if (i < 0) return;
      const wasActive = i === sides.length - 1;
      sides.splice(i, 1);
      if (wasActive) sideTicks = 0;
    },
    releaseAll() {
      sides.length = 0;
      down = false;
    },
    tick() {
      if (sides.length > 0) {
        sideTicks += 1;
        const { delay, every } = timing();
        const over = sideTicks - delay;
        if (over >= 0 && over % Math.max(1, every) === 0) emit(sides[sides.length - 1]);
      }
      if (down) {
        downTicks += 1;
        if (downTicks % DOWN_EVERY === 0) emit(IN.DOWN);
      }
    },
    held(code) {
      return code === IN.DOWN ? down : sides.includes(code);
    },
  };
}

export interface InputQueue {
  push(code: number): void;
  /** This step's inputs: at most eight, the rest wait. The returned array is reused by the next call. */
  take(stepsSinceSpawn: number): readonly number[];
  clear(): void;
}

/**
 * The drop guard lives here: a drop during the first steps after a spawn is swallowed, so a late flick cannot
 * fling the next piece.
 */
export function createInputQueue(): InputQueue {
  const waiting: number[] = [];
  const out: number[] = [];
  return {
    push(code) {
      waiting.push(code);
    },
    take(stepsSinceSpawn) {
      out.length = 0;
      let i = 0;
      while (i < waiting.length && out.length < MAX_INPUTS_PER_STEP) {
        const code = waiting[i++];
        if (code === IN.DROP && stepsSinceSpawn < DROP_GUARD_STEPS) continue;
        out.push(code);
      }
      waiting.splice(0, i);
      return out;
    },
    clear() {
      waiting.length = 0;
    },
  };
}
