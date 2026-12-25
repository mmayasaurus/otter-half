import { describe, expect, it } from 'vitest';
import { careMinutes, pauseRecord, recordElapsedMs, resumeRecord, startRecord, stopRecord, summarise, toCare } from './math';

const T0 = 5_000_000;
const at = (sec: number) => T0 + sec * 1000;

describe('session records', () => {
  it('subtracts one pause, then a second one', () => {
    let r = startRecord(T0, 600);
    r = pauseRecord(r, at(20));
    expect(recordElapsedMs(r, at(49))).toBe(20_000);
    r = resumeRecord(r, at(50));
    expect(recordElapsedMs(r, at(70))).toBe(40_000);
    r = resumeRecord(pauseRecord(r, at(80)), at(100));
    expect(recordElapsedMs(r, at(110))).toBe(60_000);
  });

  it('freezes at the pause when stopped while paused', () => {
    const r = stopRecord(pauseRecord(startRecord(T0, 600), at(20)), at(300));
    expect(r.stoppedAt).toBe(at(20));
    expect(recordElapsedMs(r, at(9999))).toBe(20_000);
  });

  it('never passes the planned length, never goes below zero, and runs on when open-ended', () => {
    expect(recordElapsedMs(startRecord(T0, 60), at(600))).toBe(60_000);
    expect(recordElapsedMs(startRecord(T0, 60), at(-5))).toBe(0);
    expect(recordElapsedMs(startRecord(T0, 0), at(600))).toBe(600_000);
  });

  it('ignores repeated pauses, resumes and stops', () => {
    const running = startRecord(T0, 60);
    expect(resumeRecord(running, at(3))).toBe(running);
    const paused = pauseRecord(running, at(3));
    expect(pauseRecord(paused, at(9))).toBe(paused);
    const stopped = stopRecord(running, at(4));
    expect(stopRecord(stopped, at(9))).toBe(stopped);
    expect(pauseRecord(stopped, at(9))).toBe(stopped);
  });
});

describe('summarise', () => {
  it('keeps the work of a session left early', () => {
    const early = summarise(stopRecord(startRecord(T0, 180), at(40)), at(40), 30, 'stopped');
    expect(early).toMatchObject({ elapsedSec: 40, plannedSec: 180, completed: false, counted: true, minutes: 1 });
    const tiny = summarise(stopRecord(startRecord(T0, 180), at(12)), at(12), 30, 'stopped');
    expect(tiny).toMatchObject({ counted: false, minutes: 0 });
  });

  it('counts a session shorter than the threshold when it ran its whole length', () => {
    expect(summarise(startRecord(T0, 20), at(20), 30, 'finished')).toMatchObject({ counted: true, completed: true, minutes: 1 });
    expect(summarise(startRecord(T0, 20), at(19), 30, 'stopped')).toMatchObject({ counted: false, completed: false });
  });

  it('treats an open-ended session as completed once it counts', () => {
    expect(summarise(startRecord(T0, 0), at(29), 30, 'stopped').completed).toBe(false);
    expect(summarise(startRecord(T0, 0), at(30), 30, 'stopped').completed).toBe(true);
  });

  it('rounds minutes and never logs less than one for a session that counts', () => {
    expect([careMinutes(30, true), careMinutes(89, true), careMinutes(90, true), careMinutes(400, false)]).toEqual([1, 1, 2, 0]);
  });
});

describe('toCare', () => {
  it('is null when the session does not count, and the logCare input when it does', () => {
    expect(toCare({ counted: false, minutes: 0 }, { kind: 'breath', source: 'pet-calm' })).toBeNull();
    expect(toCare({ counted: true, minutes: 3 }, { kind: 'breath', source: 'pet-calm', refId: 'even-tide', together: true })).toEqual({
      kind: 'breath', source: 'pet-calm', refId: 'even-tide', together: true, minutes: 3,
    });
  });
});
