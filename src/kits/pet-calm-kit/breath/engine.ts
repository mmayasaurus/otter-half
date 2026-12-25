// One small driver per way of breathing, both behind the same interface: `BreathPacer` ticks it from the
// frame loop and draws what it gets back. No React, no clock of its own, so whole sessions run in unit tests.
import type { BreathFrame, BreathPattern, BreathSummary, PaceOpts, SessionRecord } from '../types';
import { breathClock, cycleMs, cyclesFor } from './clock';
import {
  buildSummary,
  countdownNumber,
  duetStatus,
  duetSummary,
  normalisePace,
  soloBegin,
  soloClockMs,
  soloFinish,
  soloFrame,
  soloInit,
  soloPause,
  soloResume,
  soloSetPace,
  soloSummary,
  soloTick,
  soloTotalMs,
  type Pace,
} from './machine';

export type PacerView = 'ready' | 'lead-in' | 'waiting' | 'breathing' | 'paused' | 'done';

export interface PacerTick {
  view: PacerView;
  frame: BreathFrame;
  clockMs: number;
  totalMs: number;
  /** Seconds left in a lead-in or a shared countdown; 0 otherwise. */
  count: number;
  /** Milliseconds breathed on this phone so far. */
  breathedMs: number;
  pace: Pace;
  /** Breathing has started at least once ("Finish here" may show). */
  started: boolean;
}

export interface PacerEngine {
  readonly live: boolean;
  /** Advance to `now` and describe the moment. */
  tick(now: number): PacerTick;
  begin(now: number): void;
  pause(now: number): void;
  resume(now: number): void;
  /** True when the pace really changed. */
  setPace(opts: PaceOpts, now: number): boolean;
  /** Ends on this phone at once. */
  finish(now: number): void;
  summary(now: number): BreathSummary;
  /** Going away now would lose a session that is under way. */
  underWay(): boolean;
  /** The session as a plain record for a checkpoint; `null` when nothing was breathed yet. */
  record(now: number): SessionRecord | null;
}

export interface EngineOpts {
  pattern: BreathPattern;
  seconds: number;
  pace?: PaceOpts;
  countAfterSec: number;
  /** Drawn with two otters. */
  duet: boolean;
}

export function createSoloEngine(o: EngineOpts): PacerEngine {
  let s = soloInit(o.pattern, o.seconds, o.pace);
  let started = false;

  const breathed = (now: number) =>
    s.status === 'breathing' ? s.breathedMs + Math.max(0, now - s.segmentStartedAt) : s.breathedMs;

  return {
    live: false,
    tick(now) {
      s = soloTick(s, now);
      if (s.status === 'breathing' || s.breathedMs > 0) started = true;
      return {
        view: s.status,
        frame: soloFrame(s, now),
        clockMs: soloClockMs(s, now),
        totalMs: soloTotalMs(s),
        count: s.status === 'lead-in' ? countdownNumber(now, s.leadUntil) : 0,
        breathedMs: breathed(now),
        pace: s.pace,
        started,
      };
    },
    begin(now) {
      s = soloBegin(s, now);
    },
    pause(now) {
      s = soloPause(soloTick(s, now), now);
    },
    resume(now) {
      s = soloResume(s, now);
    },
    setPace(opts, now) {
      const next = soloSetPace(soloTick(s, now), opts, now);
      const changed = next.pace.gentler !== s.pace.gentler || next.pace.skipHolds !== s.pace.skipHolds;
      s = next;
      return changed;
    },
    finish(now) {
      s = soloFinish(soloTick(s, now), now);
    },
    summary: (now) => soloSummary(s, now, o.countAfterSec, o.duet),
    underWay: () => s.status === 'breathing' || s.status === 'paused' || (s.status === 'lead-in' && s.breathedMs > 0),
    record(now) {
      const done = breathed(now);
      if (done <= 0) return null;
      // What is left to breathe: whole cycles, less the part of the running segment already behind us.
      const leftMs = Math.max(0, soloTotalMs(s) - soloClockMs(s, now));
      const running = s.status === 'breathing';
      return {
        startedAt: now - done,
        plannedMs: Math.round(done + leftMs),
        pausedAt: running ? null : now,
        pausedMs: 0,
        stoppedAt: null,
      };
    },
  };
}

export function createDuetEngine(o: EngineOpts & { startAt: number; mountedAt: number }): PacerEngine {
  const pace = normalisePace(o.pattern, o.pace);
  const one = cycleMs(o.pattern, pace);
  const cycles = cyclesFor(o.pattern, o.seconds, pace);
  const totalMs = cycles * one;
  const clock = breathClock(o.pattern, { ...pace, cycles });
  const sharedEnd = o.startAt + totalMs;
  let endedAt: number | null = null;
  let steppedOutOf: 'waiting' | 'breathing' | null = null;

  const status = (now: number) => duetStatus(now, o.startAt, totalMs);
  const breathed = (now: number) => {
    const to = Math.min(endedAt ?? now, sharedEnd);
    return Math.max(0, to - Math.max(o.startAt, o.mountedAt));
  };

  return {
    live: true,
    tick(now) {
      if (endedAt === null && status(now) === 'done') endedAt = Math.max(sharedEnd, o.mountedAt);
      const view: PacerView = endedAt !== null ? 'done' : status(now);
      const clockMs = steppedOutOf === 'waiting' ? 0 : Math.min(totalMs, Math.max(0, (endedAt ?? now) - o.startAt));
      return {
        view,
        frame: clock(clockMs),
        clockMs,
        totalMs,
        count: view === 'waiting' ? countdownNumber(now, o.startAt) : 0,
        breathedMs: breathed(now),
        pace,
        started: view === 'breathing' || breathed(now) > 0,
      };
    },
    begin() {},
    pause() {},
    resume() {},
    setPace: () => false,
    finish(now) {
      if (endedAt !== null) return;
      const at = status(now);
      steppedOutOf = at === 'waiting' ? 'waiting' : 'breathing';
      endedAt = now;
    },
    summary(now) {
      if (steppedOutOf === 'waiting') return buildSummary(0, 0, false, o.countAfterSec, o.pattern, pace, true);
      return duetSummary(
        { startAt: o.startAt, mountedAt: o.mountedAt, endedAt: endedAt ?? now, totalMs, cycleMs: one },
        o.countAfterSec,
        o.pattern,
        pace,
      );
    },
    underWay: () => endedAt === null,
    record(now) {
      const done = breathed(now);
      if (done <= 0) return null;
      return { startedAt: now - done, plannedMs: Math.round(done + Math.max(0, sharedEnd - now)), pausedAt: null, pausedMs: 0, stoppedAt: null };
    },
  };
}
