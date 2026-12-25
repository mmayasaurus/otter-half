// The built-in "three slow breaths" pacer as pure maths (spec 3.10): in 4 s, out 6 s, three times.
export const BREATH_IN_MS = 4000;
export const BREATH_OUT_MS = 6000;
export const BREATH_CYCLES = 3;
export const BREATH_CYCLE_MS = BREATH_IN_MS + BREATH_OUT_MS;
export const BREATH_TOTAL_MS = BREATH_CYCLE_MS * BREATH_CYCLES; // 30 s
export const BREATH_COUNTS_AFTER_MS = 20_000;

export interface BreathFrame {
  phase: 'in' | 'out';
  cycle: number; // 0..2
  progress: number; // 0..1 within the phase
  lungs: number; // 0..1, eased, for the otter's chest and the ring
  done: boolean;
  /** Counts up through the turns (in, out, in, …) so a caller can fire one cue per turn. */
  turn: number;
}

const easeInOut = (t: number) => (t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);

export function breathAt(elapsedMs: number): BreathFrame {
  const t = Math.max(0, elapsedMs);
  if (t >= BREATH_TOTAL_MS) {
    return { phase: 'out', cycle: BREATH_CYCLES - 1, progress: 1, lungs: 0, done: true, turn: BREATH_CYCLES * 2 };
  }
  const cycle = Math.floor(t / BREATH_CYCLE_MS);
  const inCycle = t - cycle * BREATH_CYCLE_MS;
  if (inCycle < BREATH_IN_MS) {
    const progress = inCycle / BREATH_IN_MS;
    return { phase: 'in', cycle, progress, lungs: easeInOut(progress), done: false, turn: cycle * 2 };
  }
  const progress = (inCycle - BREATH_IN_MS) / BREATH_OUT_MS;
  return { phase: 'out', cycle, progress, lungs: 1 - easeInOut(progress), done: false, turn: cycle * 2 + 1 };
}

/** Does stopping now still count as a breath entry? Finishing always does; otherwise 20 s or more. */
export function breathCounts(elapsedMs: number): boolean {
  return elapsedMs >= BREATH_COUNTS_AFTER_MS;
}

/** Time that passed between two frames. A long gap means the phone was asleep or the tab hidden: breath waits. */
export function breathStep(gapMs: number): number {
  return Math.min(1000, Math.max(0, gapMs));
}
