// The breath clock: a pure function of elapsed time. Two phones that feed it the same plan and the same
// shared clock always agree on the phase, with no messages between them.
import type { BreathFrame, BreathPattern, BreathPhase, BreathPlan, PaceOpts } from '../types';
import { getPattern } from './patterns';

/** Every count is a quarter shorter at the gentler pace. */
export const GENTLER_SCALE = 0.75;

interface TimedPhase {
  phase: BreathPhase;
  ms: number;
  start: number;
  end: number;
  from: number;
  to: number;
}

function phaseMs(seconds: number, gentler: boolean): number {
  return Math.round(seconds * (gentler ? GENTLER_SCALE : 1) * 1000);
}

/** The phases actually breathed: holds dropped first (when `skipHolds`), then scaled (when `gentler`). */
export function effectivePhases(p: BreathPattern, opts?: PaceOpts): BreathPhase[] {
  const gentler = opts?.gentler === true;
  const kept = opts?.skipHolds ? p.phases.filter((ph) => ph.kind !== 'hold' && ph.kind !== 'rest') : p.phases;
  return kept.map((ph) => ({ kind: ph.kind, seconds: phaseMs(ph.seconds, gentler) / 1000 }));
}

export function cycleMs(p: BreathPattern, opts?: PaceOpts): number {
  let total = 0;
  for (const ph of effectivePhases(p, opts)) total += Math.round(ph.seconds * 1000);
  return total;
}

export function hasHolds(p: BreathPattern): boolean {
  return p.phases.some((ph) => ph.kind === 'hold' || ph.kind === 'rest');
}

function timeline(p: BreathPattern, opts?: PaceOpts): TimedPhase[] {
  const phases = effectivePhases(p, opts);
  const out: TimedPhase[] = [];
  let at = 0;
  phases.forEach((phase, i) => {
    const ms = Math.round(phase.seconds * 1000);
    const next = phases[(i + 1) % phases.length];
    let from = 0;
    let to = 0;
    if (phase.kind === 'in') to = next.kind === 'top-up' ? 0.8 : 1;
    else if (phase.kind === 'top-up') [from, to] = [0.8, 1];
    else if (phase.kind === 'hold') [from, to] = [1, 1];
    else if (phase.kind === 'out') [from, to] = [1, 0];
    out.push({ phase, ms, start: at, end: at + ms, from, to });
    at += ms;
  });
  return out;
}

/**
 * Returns a pure function of `elapsedMs`. Phases own half-open intervals `[start, end)`: a boundary instant
 * belongs to the next phase with `progress = 0`. With a cycle limit (`opts.cycles`, else `p.maxCycles`) the
 * frame freezes at the end of the last out-breath and `ended` is true.
 */
export function breathClock(p: BreathPattern, opts?: PaceOpts & { cycles?: number }): (elapsedMs: number) => BreathFrame {
  const phases = timeline(p, opts);
  const total = phases.length > 0 ? phases[phases.length - 1].end : 0;
  const limit = opts?.cycles ?? p.maxCycles;
  const last = phases[phases.length - 1];

  return (elapsedMs: number): BreathFrame => {
    const elapsed = Number.isFinite(elapsedMs) && elapsedMs > 0 ? elapsedMs : 0;
    if (limit !== undefined && elapsed >= limit * total) {
      return {
        phase: last.phase,
        index: phases.length - 1,
        progress: 1,
        cycle: Math.max(0, limit - 1),
        lungs: 0,
        phaseRemainingMs: 0,
        ended: true,
      };
    }
    const cycle = Math.floor(elapsed / total);
    const t = elapsed - cycle * total;
    let index = phases.length - 1;
    for (let i = 0; i < phases.length; i++) {
      if (t < phases[i].end) {
        index = i;
        break;
      }
    }
    const cur = phases[index];
    const progress = Math.min(1, Math.max(0, (t - cur.start) / cur.ms));
    const lungs = cur.from + ((cur.to - cur.from) * (1 - Math.cos(Math.PI * progress))) / 2;
    return {
      phase: cur.phase,
      index,
      progress,
      cycle,
      lungs,
      phaseRemainingMs: Math.max(0, cur.end - t),
      ended: false,
    };
  };
}

/** How many cycles fit a requested length at a pace: always at least 1, never past `maxCycles`. */
export function cyclesFor(p: BreathPattern, seconds: number, opts?: PaceOpts): number {
  const one = cycleMs(p, opts);
  let cycles = Math.max(1, Math.round((Math.max(0, seconds) * 1000) / one));
  if (p.maxCycles) cycles = Math.min(cycles, p.maxCycles);
  return cycles;
}

/** A session always ends on the end of an out-breath: whole cycles only. */
export function planBreath(plan: BreathPlan): { cycles: number; cycleMs: number; totalMs: number } {
  const p = getPattern(plan.patternId);
  const pace = { gentler: plan.gentler, skipHolds: plan.skipHolds };
  const one = cycleMs(p, pace);
  const cycles = cyclesFor(p, plan.seconds, pace);
  return { cycles, cycleMs: one, totalMs: cycles * one };
}
