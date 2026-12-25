import { describe, expect, it } from 'vitest';
import { breathClock } from './clock';
import {
  LEAD_IN_MS,
  RESUME_LEAD_IN_MS,
  countdownNumber,
  duetStatus,
  duetSummary,
  isFreshPhase,
  normalisePace,
  quantiseBreath,
  smoothLungs,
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
  type SoloState,
} from './machine';
import { getPattern } from './patterns';

const T0 = 1_000_000;
const even = getPattern('even-tide');

function begun(s: SoloState, at = T0): SoloState {
  return soloTick(soloBegin(s, at), at + LEAD_IN_MS);
}

describe('solo pacer state machine', () => {
  it('starts ready with the planned cycles', () => {
    const s = soloInit(even, 60);
    expect(s.status).toBe('ready');
    expect(s.plannedCycles).toBe(5);
    expect(soloTotalMs(s)).toBe(55_000);
    expect(soloFrame(s, T0).lungs).toBe(0);
  });

  it('runs a 3 s lead-in with the lungs at rest, then breathes', () => {
    let s = soloBegin(soloInit(even, 60), T0);
    expect(s.status).toBe('lead-in');
    s = soloTick(s, T0 + 2999);
    expect(s.status).toBe('lead-in');
    expect(soloClockMs(s, T0 + 2999)).toBe(0);
    s = soloTick(s, T0 + LEAD_IN_MS + 40);
    expect(s.status).toBe('breathing');
    // The breathing clock starts where the lead-in ended, not at the frame that noticed.
    expect(soloClockMs(s, T0 + LEAD_IN_MS + 40)).toBe(40);
    expect(soloFrame(s, T0 + LEAD_IN_MS + 2750).lungs).toBeCloseTo(0.5, 6);
    expect(soloFrame(s, T0 + LEAD_IN_MS + 5500).phase.kind).toBe('out');
  });

  it('finishes once the planned cycles are reached, completed, with the exact breathed time', () => {
    let s = begun(soloInit(even, 60));
    s = soloTick(s, T0 + LEAD_IN_MS + 54_999);
    expect(s.status).toBe('breathing');
    s = soloTick(s, T0 + LEAD_IN_MS + 55_300);
    expect(s.status).toBe('done');
    expect(s.completed).toBe(true);
    const sum = soloSummary(s, T0 + 99_999, 30, false);
    expect(sum).toMatchObject({ seconds: 55, cycles: 5, completed: true, counted: true, minutes: 1, duet: false });
    expect(sum).toMatchObject({ patternId: 'even-tide', gentler: false, skipHolds: false });
    expect(soloFrame(s, T0 + 99_999)).toMatchObject({ ended: true, lungs: 0 });
  });

  it('pause banks whole cycles and resume restarts the current cycle from its in-breath', () => {
    let s = begun(soloInit(even, 180));
    const pauseAt = T0 + LEAD_IN_MS + 25_000; // two full cycles and 3 s into the third
    s = soloPause(s, pauseAt);
    expect(s.status).toBe('paused');
    expect(s.bankedCycles).toBe(2);
    expect(s.breathedMs).toBe(25_000);
    expect(soloClockMs(s, pauseAt + 60_000)).toBe(22_000);
    expect(soloFrame(s, pauseAt + 60_000)).toMatchObject({ cycle: 2, index: 0, progress: 0, lungs: 0 });

    const resumeAt = pauseAt + 60_000;
    s = soloResume(s, resumeAt);
    expect(s.status).toBe('lead-in');
    s = soloTick(s, resumeAt + RESUME_LEAD_IN_MS);
    expect(s.status).toBe('breathing');
    expect(soloFrame(s, resumeAt + RESUME_LEAD_IN_MS)).toMatchObject({ cycle: 2, index: 0, progress: 0 });
    // The paused minute and the lead-ins are not breathed time.
    const sum = soloSummary(s, resumeAt + RESUME_LEAD_IN_MS + 5000, 30, false);
    expect(sum.seconds).toBe(30);
    expect(sum.cycles).toBe(2);
    expect(sum.completed).toBe(false);
  });

  it('still reaches the planned number of cycles after a pause', () => {
    let s = begun(soloInit(even, 60));
    s = soloPause(s, T0 + LEAD_IN_MS + 30_000); // 2 cycles banked, 8 s into the third
    s = soloTick(soloResume(s, T0 + 100_000), T0 + 100_000 + RESUME_LEAD_IN_MS);
    const start = T0 + 100_000 + RESUME_LEAD_IN_MS;
    s = soloTick(s, start + 32_999);
    expect(s.status).toBe('breathing');
    s = soloTick(s, start + 33_000);
    expect(s.status).toBe('done');
    const sum = soloSummary(s, start + 40_000, 30, false);
    expect(sum).toMatchObject({ cycles: 5, completed: true, seconds: 63 });
  });

  it('"Finish here" keeps everything breathed so far', () => {
    let s = begun(soloInit(even, 180));
    s = soloFinish(s, T0 + LEAD_IN_MS + 40_500);
    expect(s.status).toBe('done');
    const sum = soloSummary(s, T0 + 200_000, 30, false);
    expect(sum).toMatchObject({ seconds: 40, cycles: 3, completed: false, counted: true, minutes: 1 });

    const short = soloSummary(soloFinish(begun(soloInit(even, 180)), T0 + LEAD_IN_MS + 12_000), T0, 30, false);
    expect(short).toMatchObject({ seconds: 12, cycles: 1, completed: false, counted: false, minutes: 0 });

    const never = soloSummary(soloInit(even, 180), T0, 30, false);
    expect(never).toMatchObject({ seconds: 0, cycles: 0, completed: false, counted: false, minutes: 0 });
  });

  it('ends Lullaby Count after four rounds whatever length was asked for', () => {
    const lullaby = getPattern('lullaby-count');
    let s = begun(soloInit(lullaby, 3600));
    expect(s.plannedCycles).toBe(4);
    s = soloTick(s, T0 + LEAD_IN_MS + 75_999);
    expect(s.status).toBe('breathing');
    s = soloTick(s, T0 + LEAD_IN_MS + 76_000);
    expect(s.status).toBe('done');
    expect(soloSummary(s, T0, 30, false)).toMatchObject({ cycles: 4, seconds: 76, completed: true });
  });

  it('runs Four Corners as 4 in, 4 out with "No holds"', () => {
    const corners = getPattern('four-corners');
    const s = begun(soloInit(corners, 60, { skipHolds: true }));
    expect(s.cycleMs).toBe(8000);
    const at = (ms: number) => soloFrame(s, T0 + LEAD_IN_MS + ms);
    expect(at(0).phase).toEqual({ kind: 'in', seconds: 4 });
    expect(at(4000).phase).toEqual({ kind: 'out', seconds: 4 });
    expect(at(8000).phase.kind).toBe('in');
    expect(at(8000).cycle).toBe(1);
  });

  it('ignores "No holds" for patterns without any', () => {
    expect(normalisePace(even, { skipHolds: true })).toEqual({ gentler: false, skipHolds: false });
    expect(normalisePace(getPattern('four-corners'), { skipHolds: true, gentler: true })).toEqual({ gentler: true, skipHolds: true });
  });

  it('re-plans the rest when the pace changes mid-session', () => {
    let s = begun(soloInit(even, 60)); // 5 cycles of 11 s
    const at = T0 + LEAD_IN_MS + 25_000; // 2 banked
    s = soloSetPace(s, { gentler: true }, at);
    expect(s.status).toBe('lead-in');
    expect(s.pace.gentler).toBe(true);
    expect(s.cycleMs).toBe(8250);
    expect(s.bankedCycles).toBe(2);
    // 33 s were left; at 8.25 s a cycle that is four more.
    expect(s.plannedCycles).toBe(6);
    s = soloTick(s, at + RESUME_LEAD_IN_MS);
    expect(soloFrame(s, at + RESUME_LEAD_IN_MS)).toMatchObject({ cycle: 2, index: 0, progress: 0 });
    s = soloTick(s, at + RESUME_LEAD_IN_MS + 33_000);
    expect(s.status).toBe('done');
    expect(soloSummary(s, at, 30, false)).toMatchObject({ cycles: 6, seconds: 58, completed: true, gentler: true });
  });

  it('changes pace quietly before the start and while paused, and never past maxCycles', () => {
    const ready = soloSetPace(soloInit(even, 60), { gentler: true }, T0);
    expect(ready.status).toBe('ready');
    expect(ready.plannedCycles).toBe(7);
    expect(soloSetPace(ready, { gentler: true }, T0)).toBe(ready);

    const lullaby = getPattern('lullaby-count');
    let s = begun(soloInit(lullaby, 76));
    s = soloPause(s, T0 + LEAD_IN_MS + 20_000); // 1 banked
    s = soloSetPace(s, { gentler: true, skipHolds: true }, T0 + 50_000);
    expect(s.status).toBe('paused');
    expect(s.cycleMs).toBe(9000);
    expect(s.plannedCycles).toBe(4);
  });

  it('ignores actions that do not fit the state', () => {
    const ready = soloInit(even, 60);
    expect(soloPause(ready, T0)).toBe(ready);
    expect(soloResume(ready, T0)).toBe(ready);
    const running = begun(ready);
    expect(soloBegin(running, T0)).toBe(running);
    const done = soloFinish(running, T0 + 10_000);
    expect(soloFinish(done, T0 + 20_000)).toBe(done);
    expect(soloPause(done, T0)).toBe(done);
  });
});

describe('live duet helpers', () => {
  const pace = { gentler: false, skipHolds: false };
  const startAt = T0 + 5000;
  const totalMs = 55_000;

  it('waits, breathes and ends on the shared clock', () => {
    expect(duetStatus(T0, startAt, totalMs)).toBe('waiting');
    expect(duetStatus(startAt, startAt, totalMs)).toBe('breathing');
    expect(duetStatus(startAt + totalMs - 1, startAt, totalMs)).toBe('breathing');
    expect(duetStatus(startAt + totalMs, startAt, totalMs)).toBe('done');
    expect(countdownNumber(T0, startAt)).toBe(5);
    expect(countdownNumber(startAt - 1, startAt)).toBe(1);
    expect(countdownNumber(startAt - 2001, startAt)).toBe(3);
  });

  it('counts the whole session for a phone that was there from the start', () => {
    const s = duetSummary({ startAt, mountedAt: T0, endedAt: startAt + totalMs, totalMs, cycleMs: 11_000 }, 30, even, pace);
    expect(s).toMatchObject({ seconds: 55, cycles: 5, completed: true, counted: true, minutes: 1, duet: true });
  });

  it('counts less for a phone that joined late, and only completes within one cycle of the start', () => {
    const late = duetSummary({ startAt, mountedAt: startAt + 20_000, endedAt: startAt + totalMs + 300, totalMs, cycleMs: 11_000 }, 30, even, pace);
    expect(late).toMatchObject({ seconds: 35, cycles: 3, completed: false, counted: true });
    const justInTime = duetSummary({ startAt, mountedAt: startAt + 11_000, endedAt: startAt + totalMs, totalMs, cycleMs: 11_000 }, 30, even, pace);
    expect(justInTime.completed).toBe(true);
  });

  it('reports what was done when a phone steps out, and zero after the end', () => {
    const out = duetSummary({ startAt, mountedAt: T0, endedAt: startAt + 23_500, totalMs, cycleMs: 11_000 }, 30, even, pace);
    expect(out).toMatchObject({ seconds: 23, cycles: 2, completed: false, counted: false, minutes: 0 });
    const tooLate = duetSummary({ startAt, mountedAt: startAt + totalMs + 1, endedAt: startAt + totalMs + 1, totalMs, cycleMs: 11_000 }, 30, even, pace);
    expect(tooLate).toMatchObject({ seconds: 0, cycles: 0, completed: false, counted: false });
    const beforeStart = duetSummary({ startAt, mountedAt: T0, endedAt: T0 + 1000, totalMs, cycleMs: 11_000 }, 30, even, pace);
    expect(beforeStart.seconds).toBe(0);
  });
});

describe('frame helpers', () => {
  it('fires cues only for a phase that began a moment ago', () => {
    const clock = breathClock(even);
    expect(isFreshPhase(clock(5500))).toBe(true);
    expect(isFreshPhase(clock(5799))).toBe(true);
    expect(isFreshPhase(clock(5800))).toBe(false);
    expect(isFreshPhase(clock(9000))).toBe(false);
    expect(isFreshPhase(breathClock(even, { cycles: 1 })(11_000))).toBe(false);
  });

  it('smooths towards the target without overshooting and quantises to twentieths', () => {
    let shown = 0;
    for (let i = 0; i < 60; i++) {
      const next = smoothLungs(shown, 1);
      expect(next).toBeGreaterThanOrEqual(shown);
      expect(next).toBeLessThanOrEqual(1);
      shown = next;
    }
    expect(shown).toBe(1);
    expect(smoothLungs(0.4, 0.8)).toBeCloseTo(0.5, 9);
    expect(quantiseBreath(0.524)).toBe(0.5);
    expect(quantiseBreath(0.53)).toBe(0.55);
    expect(quantiseBreath(7)).toBe(1);
    expect(quantiseBreath(-1)).toBe(0);
  });
});
