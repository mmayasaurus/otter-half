import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({ tone: vi.fn(), tap: vi.fn(), light: vi.fn(), success: vi.fn() }));
vi.mock('@/core/fx', () => ({ sfx: { tone: fx.tone }, haptics: { tap: fx.tap, light: fx.light, success: fx.success } }));

import { CUE_TABLE, calmCue } from './cue';
import type { CalmCueKind } from './types';

beforeEach(() => vi.useFakeTimers());
afterEach(() => {
  vi.useRealTimers();
  Object.values(fx).forEach((f) => f.mockClear());
});

describe('calmCue', () => {
  it('rises and buzzes once for in, falls and buzzes twice for out', () => {
    calmCue('in');
    const inFreqs = fx.tone.mock.calls.map((c) => c[0] as number);
    expect(inFreqs[1]).toBeGreaterThan(inFreqs[0]);
    vi.runAllTimers();
    expect(fx.light).toHaveBeenCalledTimes(1);
    fx.tone.mockClear();
    fx.light.mockClear();
    calmCue('out');
    const outFreqs = fx.tone.mock.calls.map((c) => c[0] as number);
    expect(outFreqs[1]).toBeLessThan(outFreqs[0]);
    vi.runAllTimers();
    expect(fx.light).toHaveBeenCalledTimes(2);
  });

  it('keeps the channels independent', () => {
    calmCue('in', { sound: false });
    expect(fx.tone).not.toHaveBeenCalled();
    expect(fx.light).toHaveBeenCalledTimes(1);
    calmCue('done', { haptics: false });
    expect(fx.success).not.toHaveBeenCalled();
    expect(fx.tone).toHaveBeenCalledTimes(3);
    fx.tone.mockClear();
    calmCue('done', { haptics: false, volume: 0 });
    expect(fx.tone).not.toHaveBeenCalled();
  });

  it('plays only soft sine tones inside the volume it was given', () => {
    for (const kind of Object.keys(CUE_TABLE) as CalmCueKind[]) calmCue(kind, { volume: 0.4 });
    for (const [, , opts] of fx.tone.mock.calls) {
      expect(opts).toMatchObject({ type: 'sine', attack: 0.01 });
      expect((opts as { volume: number }).volume).toBeLessThanOrEqual(0.4);
    }
  });
});
