import { beforeEach, describe, expect, it, vi } from 'vitest';

const fx = vi.hoisted(() => ({ enabled: true, tone: vi.fn() }));
vi.mock('@/core/fx', () => ({ sfx: fx }));
const { lengthOf, ring, voiceNotes } = await import('./sounds');

describe('den voices', () => {
  beforeEach(() => { fx.tone.mockClear(); fx.enabled = true; });
  it('plays the same tune for the same tap', () => {
    expect(voiceNotes('chimes', 42)).toEqual(voiceNotes('chimes', 42));
    for (let seed = 0; seed < 40; seed++) {
      expect(voiceNotes('chimes', seed).length).toBeGreaterThanOrEqual(4);
      expect(voiceNotes('chimes', seed).length).toBeLessThanOrEqual(6);
      const freqs = voiceNotes('pebbles', seed).map((n) => n.freq);
      expect([...freqs].sort((a, b) => a - b)).toEqual(freqs[0]! < freqs[1]! ? freqs : [...freqs].reverse());
    }
  });
  it('rings like chimes when it does not know the voice', () => {
    expect(voiceNotes('kazoo', 7)).toEqual(voiceNotes('chimes', 7));
  });
  it('does not retrigger, and stops at two voices', () => {
    const t = 1_000_000;
    expect(ring('a', 'bell', t)).toBe(true);
    expect(ring('a', 'bell', t + 200)).toBe(false);
    expect(ring('b', 'foghorn', t + 200)).toBe(true);
    expect(ring('c', 'pebbles', t + 300)).toBe(false);
    expect(ring('a', 'bell', t + lengthOf(voiceNotes('bell', t)) * 1000 + 1)).toBe(true);
  });
  it('is silent when the phone’s sound is off', () => {
    fx.enabled = false;
    expect(ring('z', 'bell', 9_000_000)).toBe(false);
    expect(fx.tone).not.toHaveBeenCalled();
  });
});
