import { describe, expect, it } from 'vitest';
import { decodeInputs, type GhostBlob } from '@/kits/arcade-kit';
import { COMFORT_ORDER, IN, type Comfort } from './rules';
import { createEcho, createRecorder, replayEcho } from './record';
import { createSim, hashState, stepSim, type SimState } from './sim';
import { scripted } from './testing';

function play(seed: number, comfort: Comfort, style: Parameters<typeof scripted>[0]): { sim: SimState; blob: GhostBlob } {
  const sim = createSim({ mode: 'sprint', seed, comfort });
  const recorder = createRecorder(seed, comfort);
  const next = scripted(style);
  while (sim.phase !== 'over') {
    const inputs = next(sim);
    stepSim(sim, inputs);
    recorder.push(sim.step, inputs);
  }
  const blob = recorder.finish(sim.score);
  if (!blob) throw new Error('the log should fit');
  return { sim, blob };
}

describe('echoes', () => {
  it.each([
    [101, 'calm', 'tidy'],
    [202, 'rolling', 'wanderer'],
    [303, 'choppy', 'dropper'],
    [404, 'rolling', 'tidy'],
  ] as const)('replays seed %i (%s, %s) to the identical end', (seed, comfort, style) => {
    const { sim, blob } = play(seed, comfort, style);
    const again = replayEcho(blob)!;
    expect(hashState(again)).toBe(hashState(sim));
    expect(again.score).toBe(sim.score);
    expect(blob.inputs.length).toBeLessThan(8192);
    if (style === 'dropper') expect(sim.bails).toBeGreaterThan(0);
  });

  it('carries the comfort level in its header', () => {
    COMFORT_ORDER.forEach((comfort, i) => {
      const blob = createRecorder(1, comfort).finish(0)!;
      expect(decodeInputs(blob.inputs)).toEqual([{ step: 0, code: 16 + i }]);
      expect(createEcho(blob)!.sim.comfort).toBe(comfort);
    });
  });

  it('drops a log that would not fit', () => {
    const recorder = createRecorder(1, 'calm');
    for (let step = 1; step < 9000; step++) recorder.push(step, [IN.LEFT, IN.RIGHT]);
    expect(recorder.finish(10)).toBeUndefined();
  });

  it('refuses other rules and nonsense, and notices a score that does not add up', () => {
    const { blob } = play(5, 'calm', 'dropper');
    expect(createEcho({ ...blob, rulesVersion: 99 })).toBeNull();
    expect(createEcho({ ...blob, inputs: '' })).toBeNull();
    expect(createEcho({ ...blob, inputs: '***' })).toBeNull();
    const echo = createEcho({ ...blob, score: blob.score + 1 })!;
    while (echo.sim.phase !== 'over') echo.step();
    expect(echo.valid).toBe(false);
  });
});
