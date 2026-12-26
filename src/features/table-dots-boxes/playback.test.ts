import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { frames } from './Demo';
import { stepMs } from './View';
import { PAGES } from './content';
import { newRun } from './useRuns';

describe('a run of an animation', () => {
  beforeEach(() => void vi.useFakeTimers());
  afterEach(() => void vi.useRealTimers());

  /** Whether `p` has resolved by now. */
  const over = async (p: Promise<void>): Promise<boolean> => {
    let done = false;
    void p.then(() => (done = true));
    await vi.advanceTimersByTimeAsync(0);
    return done;
  };

  it('waits its time, or until the grid has settled when it asked for that', async () => {
    const run = newRun();
    const plain = run.wait(100);
    run.settled();
    expect(await over(plain)).toBe(false);
    await vi.advanceTimersByTimeAsync(100);
    expect(await over(plain)).toBe(true);
    const drawing = run.wait(600, true);
    run.settled();
    expect(await over(drawing)).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
  it('ends at once when it is stopped, and never waits again', async () => {
    const run = newRun();
    const waiting = run.wait(600);
    run.stop();
    expect(await over(waiting)).toBe(true);
    expect(run.stopped).toBe(true);
    expect(await over(run.wait(600))).toBe(true);
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe('pace', () => {
  it('draws a Scoop of any length before the shell loses patience', () => {
    for (let lines = 2; lines <= 25; lines++) {
      expect(stepMs(lines)).toBeGreaterThanOrEqual(48);
      expect(stepMs(lines) * (lines - 1) + 340).toBeLessThan(1850);
    }
  });
  it('shows every demo from its first picture to its last', () => {
    for (const page of PAGES) expect(frames(page.demo)).toHaveLength(page.demo.steps.length + 1);
  });
});
