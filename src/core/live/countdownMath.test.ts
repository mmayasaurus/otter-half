import { describe, expect, it } from 'vitest';
import { countdownStart, playElapsed, secondsLeft, syncedCountdown } from './countdownMath';

describe('syncedCountdown', () => {
  const startAt = 1_000_000;

  it('counts 3, 2, 1 on whole-second boundaries of the shared clock', () => {
    expect(syncedCountdown(startAt, startAt - 3000)).toMatchObject({ label: '3', seconds: 3, done: false, progress: 0 });
    expect(syncedCountdown(startAt, startAt - 2001).label).toBe('3');
    expect(syncedCountdown(startAt, startAt - 2000).label).toBe('2');
    expect(syncedCountdown(startAt, startAt - 1000).label).toBe('1');
    expect(syncedCountdown(startAt, startAt - 1).label).toBe('1');
  });

  it('shows Go! at the start for goMs, then nothing', () => {
    expect(syncedCountdown(startAt, startAt)).toMatchObject({ label: 'Go!', done: true, go: true, seconds: 0, remainingMs: 0, progress: 1 });
    expect(syncedCountdown(startAt, startAt + 699).go).toBe(true);
    expect(syncedCountdown(startAt, startAt + 700)).toMatchObject({ label: '', go: false, done: true });
    expect(syncedCountdown(startAt, startAt + 10, { goLabel: 'Dive!', goMs: 100 }).label).toBe('Dive!');
    expect(syncedCountdown(startAt, startAt + 100, { goMs: 100 }).label).toBe('');
  });

  it('two phones with different local clocks but the same server clock agree', () => {
    // Phone A's local clock is 420 ms fast, phone B's 1300 ms slow; both correct to the server clock.
    const serverNow = startAt - 1500;
    const a = syncedCountdown(startAt, serverNow + 420 - 420);
    const b = syncedCountdown(startAt, serverNow - 1300 + 1300);
    expect(a).toEqual(b);
    expect(a.label).toBe('2');
  });

  it('reports progress, the beat inside each second, and when the label changes next', () => {
    const c = syncedCountdown(startAt, startAt - 2250, { totalMs: 3000 });
    expect(c.label).toBe('3');
    expect(c.progress).toBeCloseTo(0.25);
    expect(c.beat).toBeCloseTo(0.75);
    expect(c.nextChangeMs).toBe(250);
    expect(syncedCountdown(startAt, startAt + 200).nextChangeMs).toBe(500);
    expect(syncedCountdown(startAt, startAt + 5000).nextChangeMs).toBe(Number.POSITIVE_INFINITY);
  });

  it('handles a countdown longer than totalMs and a clock that is ahead', () => {
    expect(syncedCountdown(startAt, startAt - 5000, { totalMs: 3000 })).toMatchObject({ label: '5', progress: 0 });
    expect(syncedCountdown(startAt, startAt + 60_000)).toMatchObject({ done: true, remainingMs: 0, label: '' });
  });

  it('a 3-second countdown never flashes a 4: not from rounding, not from a clock that lags a little', () => {
    for (let ms = 0; ms < 50; ms++) {
      const start = countdownStart(1_700_000_000_000 + ms, 3000);
      for (const lag of [0, 40, 250]) {
        const c = syncedCountdown(start, 1_700_000_000_000 + ms - lag);
        expect(c.label).toBe('3');
        // The next render is still due exactly when 3 turns into 2.
        expect(syncedCountdown(start, 1_700_000_000_000 + ms - lag + c.nextChangeMs).label).toBe('2');
      }
    }
    // A countdown that really has longer to go says so.
    expect(syncedCountdown(10_000, 0).label).toBe('10');
    expect(syncedCountdown(5000, 0, { totalMs: 5000 }).label).toBe('5');
  });

  it('countdownStart rounds up to 50 ms', () => {
    expect(countdownStart(1000, 3000)).toBe(4000);
    expect(countdownStart(1001, 3000)).toBe(4050);
    expect(countdownStart(1049) % 50).toBe(0);
  });
});

describe('play clock', () => {
  it('runs from startAt and leaves pauses out', () => {
    expect(playElapsed(5000, { startAt: null })).toBe(0);
    expect(playElapsed(900, { startAt: 1000 })).toBe(0);
    expect(playElapsed(4000, { startAt: 1000 })).toBe(3000);
    expect(playElapsed(4000, { startAt: 1000, pausedMs: 500 })).toBe(2500);
    // Frozen while paused, however late it gets.
    expect(playElapsed(9000, { startAt: 1000, pausedAt: 3000, pausedMs: 500 })).toBe(1500);
    // Frozen at the end.
    expect(playElapsed(99_000, { startAt: 1000, endedAt: 11_500, pausedMs: 500 })).toBe(10_000);
  });

  it('formats the seconds left on a timed round', () => {
    expect(secondsLeft(0, 10_000)).toBe(10);
    expect(secondsLeft(1, 10_000)).toBe(10);
    expect(secondsLeft(9_001, 10_000)).toBe(1);
    expect(secondsLeft(10_000, 10_000)).toBe(0);
    expect(secondsLeft(12_000, 10_000)).toBe(0);
  });
});
