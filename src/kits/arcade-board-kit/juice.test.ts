import { afterEach, describe, expect, it } from 'vitest';
import { PREF, setPref } from '@/core/prefs';
import {
  CALM_PREF_KEY, chainFrequency, chainSemitone, isCalmEffects, makeChainPopper, otterFrame, particleBudget, setCalmEffects,
  shakeOffset, shakeSpec,
} from './juice';

afterEach(() => {
  setCalmEffects(false);
  setPref(PREF.reducedMotion, false);
});

describe('cascade ladder', () => {
  it('climbs the pentatonic and holds the top', () => {
    expect([0, 1, 2, 3, 4, 5, 6, 7, 8, 9].map(chainSemitone)).toEqual([0, 2, 4, 7, 9, 12, 14, 16, 19, 21]);
    expect([10, 500, -3, 2.9, NaN].map(chainSemitone)).toEqual([21, 21, 0, 4, 0]);
    for (let s = 0; s < 10; s++) expect(chainFrequency(s)).toBeCloseTo(523.251 * 2 ** (chainSemitone(s) / 12), 1);
  });

  function player(calm = false) {
    const log: string[] = [];
    let t = 0;
    const pop = makeChainPopper({
      clock: () => t,
      tone: (f, s, o) => log.push(`tone ${f} ${s} ${o.volume}${o.delay ? ` +${o.delay}` : ''}`),
      haptic: (h) => log.push(h),
      calm: () => calm,
    });
    return { log, at: (ms: number, step: number) => { t = ms; return pop(step); } };
  }

  it('plays at most one pop per 60 ms, measured from the last one played', () => {
    const p = player();
    expect([p.at(0, 0), p.at(59, 1), p.at(60, 1), p.at(100, 2), p.at(120, 2)]).toEqual([true, false, true, false, true]);
    expect(p.log.filter((l) => l.startsWith('tone'))).toHaveLength(3);
  });

  it('firms up the haptic from step 3 and adds an octave from step 10', () => {
    const p = player();
    p.at(0, 2);
    p.at(100, 3);
    p.at(200, 10);
    expect(p.log).toEqual([
      'tone 659.25 0.09 0.5', 'light', 'tone 783.99 0.09 0.5', 'medium', 'tone 1760 0.09 0.5', 'tone 3520 0.09 0.25 +0.03', 'medium',
    ]);
  });

  it('is lower, softer and lighter when calm', () => {
    const p = player(true);
    p.at(0, 12);
    expect(p.log).toEqual(['tone 880 0.09 0.3', 'light']);
  });
});

describe('shake', () => {
  it('has three sizes and returns to rest', () => {
    expect([shakeSpec('small'), shakeSpec('medium'), shakeSpec('big')]).toEqual([{ ms: 120, px: 3 }, { ms: 200, px: 6 }, { ms: 320, px: 10 }]);
    const spec = shakeSpec('big')!;
    for (let t = 0; t < 320; t += 5) {
      const amp = 10 * (1 - t / 320) ** 2;
      const { dx, dy } = shakeOffset(spec, t);
      expect(Math.abs(dx)).toBeLessThanOrEqual(amp);
      expect(Math.abs(dy)).toBeLessThanOrEqual(amp * 0.6 + 1e-9);
    }
    expect(shakeOffset(spec, 320)).toEqual({ dx: 0, dy: 0 });
    expect(shakeOffset(spec, 9999)).toEqual({ dx: 0, dy: 0 });
  });
});

describe('calm effects', () => {
  it('is off by default, and lively', () => {
    expect(isCalmEffects()).toBe(false);
    expect([otterFrame(0), otterFrame(240), otterFrame(480), otterFrame(100, 100)]).toEqual([0, 1, 0, 0]);
    expect(particleBudget(9)).toBe(9);
  });

  it.each([['the calm switch', CALM_PREF_KEY], ['reduced motion', PREF.reducedMotion]])('follows %s', (_, key) => {
    setPref(key, true);
    expect(isCalmEffects()).toBe(true);
    expect([shakeSpec('small'), shakeSpec('medium'), shakeSpec('big')]).toEqual([null, null, null]);
    expect(otterFrame(240)).toBe(0);
    expect(particleBudget(9)).toBe(5);
  });
});
