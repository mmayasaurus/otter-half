import { describe, expect, it, vi } from 'vitest';
import type { SessionSummary, UseSessionOpts } from '../types';
import { createSessionCore } from './core';

function rig(opts: Partial<UseSessionOpts> = {}) {
  let t = 1_000_000;
  const onFinish = vi.fn<(s: SessionSummary) => void>();
  const save = vi.fn();
  const clear = vi.fn();
  const core = createSessionCore({
    now: () => t,
    opts: () => ({ plannedSec: 60, onFinish, ...opts }),
    saveCheckpoint: save,
    clearCheckpoint: clear,
  });
  return { core, onFinish, save, clear, go: (sec: number) => { t += sec * 1000; core.sync(); }, jump: (sec: number) => { t += sec * 1000; } };
}

describe('session core', () => {
  it('finishes once with the planned length when the page was away for ten minutes', () => {
    const { core, onFinish, go, jump } = rig();
    core.start();
    go(10);
    core.hidden();
    jump(600);
    core.sync();
    core.sync();
    expect(core.getSnapshot()).toMatchObject({ state: 'done', elapsedSec: 60, remainingSec: 0, progress: 1 });
    expect(onFinish).toHaveBeenCalledTimes(1);
    const s = onFinish.mock.calls[0][0];
    expect(s).toMatchObject({ completed: true, elapsedSec: 60, endedBy: 'finished' });
    expect(s.endedAt - s.startedAt).toBe(60_000);
  });

  it("waits while hidden when whenHidden is 'pause'", () => {
    const { core, onFinish, go, jump } = rig({ whenHidden: 'pause' });
    core.start();
    go(10);
    core.hidden();
    jump(600);
    core.sync();
    expect(core.getSnapshot()).toMatchObject({ state: 'paused', autoPaused: true, elapsedSec: 10 });
    core.resume();
    go(5);
    expect(core.getSnapshot()).toMatchObject({ state: 'running', autoPaused: false, elapsedSec: 15 });
    expect(onFinish).not.toHaveBeenCalled();
  });

  it('reports a session that is left, and nothing when none is open', () => {
    const { core, onFinish, go } = rig({ plannedSec: 180 });
    core.leave();
    expect(onFinish).not.toHaveBeenCalled();
    core.start();
    go(40);
    core.leave();
    core.leave();
    core.stop();
    expect(onFinish).toHaveBeenCalledTimes(1);
    expect(onFinish.mock.calls[0][0]).toMatchObject({ endedBy: 'left', counted: true, completed: false, minutes: 1 });
  });

  it('checkpoints at the start, every ten seconds, on pause and when hidden, and clears at the end', () => {
    const { core, save, clear, go } = rig({ resumeKey: 'k' });
    core.start();
    expect(save).toHaveBeenCalledTimes(1);
    go(4);
    expect(save).toHaveBeenCalledTimes(1);
    go(6);
    expect(save).toHaveBeenCalledTimes(2);
    core.pause();
    core.hidden();
    expect(save).toHaveBeenCalledTimes(4);
    core.stop();
    expect(clear).toHaveBeenCalledWith('k');
    core.checkpoint();
    expect(save).toHaveBeenCalledTimes(4);
  });

  it('never shows a smaller number when the clock is corrected backwards', () => {
    const { core, go } = rig({ plannedSec: 0 });
    core.start();
    go(8);
    go(-3);
    expect(core.getSnapshot()).toMatchObject({ elapsedSec: 8, remainingSec: null, progress: null });
  });

  it('can be started again after it is done', () => {
    const { core, onFinish, go } = rig();
    core.start();
    go(60);
    core.start();
    expect(core.getSnapshot()).toMatchObject({ state: 'running', elapsedSec: 0, summary: undefined });
    go(60);
    expect(onFinish).toHaveBeenCalledTimes(2);
  });
});
