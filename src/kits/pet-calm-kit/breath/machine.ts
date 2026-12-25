// The pacer's state machines as pure functions of time. `BreathPacer` owns the frame loop and the cues;
// everything about what counts, what is banked and when a session ends lives here and is unit-tested.
import { careMinutes } from '../session/math';
import type { BreathFrame, BreathPattern, BreathSummary, PaceOpts } from '../types';
import { breathClock, cycleMs, cyclesFor, hasHolds } from './clock';

export const LEAD_IN_MS = 3000;
export const RESUME_LEAD_IN_MS = 1500;
/** A cue fires only when its phase began less than this long ago: nothing stale after a stall. */
export const CUE_FRESH_MS = 300;

export type Pace = Required<PaceOpts>;

export function normalisePace(p: BreathPattern, opts?: PaceOpts): Pace {
  return { gentler: opts?.gentler === true, skipHolds: opts?.skipHolds === true && hasHolds(p) };
}

// ---- solo and echo ------------------------------------------------------------------------------

export type SoloStatus = 'ready' | 'lead-in' | 'breathing' | 'paused' | 'done';

export interface SoloState {
  status: SoloStatus;
  pattern: BreathPattern;
  /** The length that was asked for, in seconds. */
  requestedSec: number;
  pace: Pace;
  cycleMs: number;
  plannedCycles: number;
  /** Whole cycles finished in earlier segments. */
  bankedCycles: number;
  /** Milliseconds breathed in earlier segments (lead-ins and pauses never count). */
  breathedMs: number;
  /** When the running lead-in ends. */
  leadUntil: number;
  /** When the current breathing segment started. */
  segmentStartedAt: number;
  completed: boolean;
  /** Full cycles finished in the final segment (set when done). */
  finalCycles: number;
}

export function soloInit(pattern: BreathPattern, requestedSec: number, opts?: PaceOpts): SoloState {
  const pace = normalisePace(pattern, opts);
  return {
    status: 'ready',
    pattern,
    requestedSec,
    pace,
    cycleMs: cycleMs(pattern, pace),
    plannedCycles: cyclesFor(pattern, requestedSec, pace),
    bankedCycles: 0,
    breathedMs: 0,
    leadUntil: 0,
    segmentStartedAt: 0,
    completed: false,
    finalCycles: 0,
  };
}

export function soloTotalMs(s: SoloState): number {
  return s.plannedCycles * s.cycleMs;
}

/** The breath clock position: banked whole cycles plus the running segment. */
export function soloClockMs(s: SoloState, now: number): number {
  const banked = s.bankedCycles * s.cycleMs;
  if (s.status === 'breathing') return Math.min(soloTotalMs(s), banked + Math.max(0, now - s.segmentStartedAt));
  if (s.status === 'done') return s.completed ? soloTotalMs(s) : banked + s.finalCycles * s.cycleMs;
  return banked;
}

export function soloFrame(s: SoloState, now: number): BreathFrame {
  return breathClock(s.pattern, { ...s.pace, cycles: s.plannedCycles })(soloClockMs(s, now));
}

export function soloBegin(s: SoloState, now: number): SoloState {
  if (s.status !== 'ready') return s;
  return { ...s, status: 'lead-in', leadUntil: now + LEAD_IN_MS };
}

/** Advance with time: a lead-in becomes breathing, breathing ends when the planned cycles are reached. */
export function soloTick(s: SoloState, now: number): SoloState {
  let next = s;
  if (next.status === 'lead-in' && now >= next.leadUntil) {
    next = { ...next, status: 'breathing', segmentStartedAt: next.leadUntil };
  }
  if (next.status === 'breathing') {
    const segment = now - next.segmentStartedAt;
    const left = soloTotalMs(next) - next.bankedCycles * next.cycleMs;
    if (segment >= left) {
      next = {
        ...next,
        status: 'done',
        completed: true,
        breathedMs: next.breathedMs + left,
        finalCycles: next.plannedCycles - next.bankedCycles,
      };
    }
  }
  return next;
}

function bank(s: SoloState, now: number): SoloState {
  if (s.status !== 'breathing') return s;
  const segment = Math.max(0, Math.min(now - s.segmentStartedAt, soloTotalMs(s) - s.bankedCycles * s.cycleMs));
  return {
    ...s,
    breathedMs: s.breathedMs + segment,
    bankedCycles: s.bankedCycles + Math.floor(segment / s.cycleMs),
  };
}

/** Pause banks the finished cycles; the breath in progress is picked up again from its in-breath. */
export function soloPause(s: SoloState, now: number): SoloState {
  if (s.status !== 'breathing' && s.status !== 'lead-in') return s;
  return { ...bank(s, now), status: 'paused' };
}

export function soloResume(s: SoloState, now: number): SoloState {
  if (s.status !== 'paused') return s;
  return { ...s, status: 'lead-in', leadUntil: now + RESUME_LEAD_IN_MS };
}

/** "Gentler pace" or "No holds" changed. Finished cycles stay; the rest is re-planned at the new pace. */
export function soloSetPace(s: SoloState, opts: PaceOpts, now: number): SoloState {
  const pace = normalisePace(s.pattern, { ...s.pace, ...opts });
  if (pace.gentler === s.pace.gentler && pace.skipHolds === s.pace.skipHolds) return s;
  if (s.status === 'done') return s;
  const nextCycle = cycleMs(s.pattern, pace);
  if (s.status === 'ready') {
    return { ...s, pace, cycleMs: nextCycle, plannedCycles: cyclesFor(s.pattern, s.requestedSec, pace) };
  }
  const banked = bank(s, now);
  const remainingMs = Math.max(0, (banked.plannedCycles - banked.bankedCycles) * banked.cycleMs);
  let planned = banked.bankedCycles + Math.max(1, Math.round(remainingMs / nextCycle));
  if (s.pattern.maxCycles) planned = Math.max(banked.bankedCycles + 1, Math.min(planned, s.pattern.maxCycles));
  const next: SoloState = { ...banked, pace, cycleMs: nextCycle, plannedCycles: planned };
  if (s.status === 'breathing') return { ...next, status: 'lead-in', leadUntil: now + RESUME_LEAD_IN_MS };
  return next;
}

/** "Finish here", or the pacer went away: ends at once, keeping everything breathed so far. */
export function soloFinish(s: SoloState, now: number): SoloState {
  if (s.status === 'done') return s;
  if (s.status !== 'breathing') return { ...s, status: 'done', completed: false, finalCycles: 0 };
  const segment = Math.max(0, Math.min(now - s.segmentStartedAt, soloTotalMs(s) - s.bankedCycles * s.cycleMs));
  return {
    ...s,
    status: 'done',
    completed: false,
    breathedMs: s.breathedMs + segment,
    finalCycles: Math.floor(segment / s.cycleMs),
  };
}

export function buildSummary(
  breathedMs: number,
  cycles: number,
  completed: boolean,
  countAfterSec: number,
  pattern: BreathPattern,
  pace: Pace,
  duet: boolean,
): BreathSummary {
  const seconds = Math.floor(Math.max(0, breathedMs) / 1000);
  const counted = seconds >= countAfterSec;
  return {
    seconds,
    cycles,
    completed,
    counted,
    minutes: careMinutes(seconds, counted),
    patternId: pattern.id,
    gentler: pace.gentler,
    skipHolds: pace.skipHolds,
    duet,
  };
}

export function soloSummary(s: SoloState, now: number, countAfterSec: number, duet: boolean): BreathSummary {
  const end = soloFinish(s, now);
  return buildSummary(
    end.breathedMs,
    end.bankedCycles + end.finalCycles,
    end.completed,
    countAfterSec,
    end.pattern,
    end.pace,
    duet,
  );
}

// ---- live duet ----------------------------------------------------------------------------------

export type DuetStatus = 'waiting' | 'breathing' | 'done';

export function duetStatus(now: number, startAt: number, totalMs: number): DuetStatus {
  if (now < startAt) return 'waiting';
  return now >= startAt + totalMs ? 'done' : 'breathing';
}

/** Whole seconds left before a shared start, for "Starting together in N". */
export function countdownNumber(now: number, startAt: number): number {
  return Math.max(1, Math.ceil((startAt - now) / 1000));
}

/**
 * What one phone did in a live duet. Breathed time runs from `max(startAt, mountedAt)` to the shared end or
 * to the moment this phone stepped out. `completed` needs the end and a join within one cycle of the start.
 */
export function duetSummary(
  input: { startAt: number; mountedAt: number; endedAt: number; totalMs: number; cycleMs: number },
  countAfterSec: number,
  pattern: BreathPattern,
  pace: Pace,
): BreathSummary {
  const sharedEnd = input.startAt + input.totalMs;
  const from = Math.max(input.startAt, input.mountedAt);
  const to = Math.min(input.endedAt, sharedEnd);
  const breathedMs = Math.max(0, to - from);
  const reachedEnd = input.endedAt >= sharedEnd && breathedMs > 0;
  const completed = reachedEnd && input.mountedAt <= input.startAt + input.cycleMs;
  return buildSummary(breathedMs, Math.floor(breathedMs / input.cycleMs), completed, countAfterSec, pattern, pace, true);
}

/** Is this frame the first look at a phase that began a moment ago? Then its cue may fire. */
export function isFreshPhase(frame: BreathFrame): boolean {
  if (frame.ended) return false;
  return frame.progress * frame.phase.seconds * 1000 < CUE_FRESH_MS;
}

/** The shown lungs follow the computed value through a light smoothing, so a clock re-sync never jumps. */
export function smoothLungs(shown: number, target: number): number {
  const next = shown + (target - shown) * 0.25;
  return Math.abs(target - next) < 0.0005 ? target : next;
}

/** `breath` passed to the otters is quantised so their SVG re-renders at most twenty times per breath. */
export function quantiseBreath(lungs: number): number {
  return Math.round(Math.min(1, Math.max(0, lungs)) * 20) / 20;
}
