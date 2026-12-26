// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREF, setPref } from '@/core/prefs';
import {
  HAPTIC_PATTERNS, SFX_NAMES, audioContext, celebrate, clearCelebrations, floatText, haptics, music, musicBus, prefersReducedMotion, pulse, semitones, sfx, shake,
} from '@/core/fx';

const vibrate = vi.fn((_: number | number[]) => true);

beforeEach(() => {
  vibrate.mockClear();
  Object.defineProperty(navigator, 'vibrate', { configurable: true, value: vibrate });
});
afterEach(() => {
  clearCelebrations();
  document.body.innerHTML = '';
  setPref(PREF.haptics, true);
  setPref(PREF.sound, true);
  setPref(PREF.reducedMotion, false);
  vi.restoreAllMocks();
});

describe('sfx without WebAudio', () => {
  it('has every documented preset and never throws', async () => {
    expect([...SFX_NAMES].sort()).toEqual(
      ['tap', 'pop', 'success', 'fail', 'coin', 'pearl', 'levelup', 'whoosh', 'splash', 'tick', 'place', 'match', 'combo', 'win', 'lose', 'notify', 'flip', 'slide', 'error', 'dice'].sort(),
    );
    for (const name of sfx.names) {
      expect(() => sfx.play(name, { pitch: 2, volume: 0.5, delay: 0.1 })).not.toThrow();
      expect(sfx.duration(name)).toBeGreaterThan(0.01);
      expect(sfx.duration(name)).toBeLessThan(3);
    }
    expect(() => sfx.tone(440, 0.2, { slideTo: 220 })).not.toThrow();
    expect(() => sfx.noise(900, 0.2, { q: 2 })).not.toThrow();
    expect([audioContext(), musicBus()]).toEqual([null, null]);
    expect(() => music.start()).not.toThrow();
    expect(() => music.stop()).not.toThrow();
    await expect(sfx.unlock()).resolves.toBe(false);
    await expect(sfx.render('tap')).resolves.toBeNull();
    expect(sfx.voices).toBe(0);
  });

  it('follows the sound preference and knows its semitones', () => {
    setPref(PREF.sound, false);
    expect(sfx.enabled).toBe(false);
    setPref(PREF.sound, true);
    expect(sfx.enabled).toBe(true);
    expect([semitones(0), semitones(12), semitones(-12)]).toEqual([1, 2, 0.5]);
  });
});

describe('haptics', () => {
  it('plays named patterns, and nothing when switched off', () => {
    for (const name of Object.keys(HAPTIC_PATTERNS) as Array<keyof typeof HAPTIC_PATTERNS>) haptics[name]();
    expect(vibrate).toHaveBeenCalledTimes(Object.keys(HAPTIC_PATTERNS).length);
    vibrate.mockClear();
    setPref(PREF.haptics, false);
    haptics.success();
    expect(haptics.pattern([20, 30])).toBe(false);
    expect(vibrate.mock.calls.filter(([p]) => p !== 0)).toHaveLength(0);
  });

  it('stays quiet until the page has been touched: Chrome logs an error for every refused call', () => {
    const touched = Object.getOwnPropertyDescriptor(navigator, 'userActivation');
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { hasBeenActive: false } });
    expect(haptics.pattern(20)).toBe(false);
    expect(vibrate).not.toHaveBeenCalled();
    Object.defineProperty(navigator, 'userActivation', { configurable: true, value: { hasBeenActive: true } });
    expect(haptics.pattern(20)).toBe(true);
    if (touched) Object.defineProperty(navigator, 'userActivation', touched);
    else Reflect.deleteProperty(navigator, 'userActivation');
  });

  it('survives a missing or throwing vibrate', () => {
    vibrate.mockImplementationOnce(() => {
      throw new Error('blocked');
    });
    expect(() => haptics.heavy()).not.toThrow();
    Object.defineProperty(navigator, 'vibrate', { configurable: true, value: undefined });
    expect(() => haptics.tap()).not.toThrow();
    expect(haptics.supported).toBe(false);
  });
});

describe('visual helpers', () => {
  it('celebrate always settles, even where canvas is unavailable', async () => {
    const h = celebrate('shells', { count: 5 });
    h.stop();
    await expect(h.done).resolves.toBeUndefined();
    expect(document.querySelectorAll('canvas')).toHaveLength(0);
  });

  it('floatText adds a hidden, untouchable label', () => {
    floatText('+5', { x: 20, y: 30 });
    const el = [...document.body.querySelectorAll<HTMLElement>('*')].find((n) => n.textContent === '+5')!;
    expect(el.closest('[aria-hidden=true]')).toBeTruthy();
    expect(() => floatText(3, null)).not.toThrow();
  });

  it('shake and pulse accept a missing element', () => {
    expect(() => (shake(null), pulse(null), shake(document.body), pulse(document.body))).not.toThrow();
  });

  it('the reduced-motion preference wins over the system setting', () => {
    setPref(PREF.reducedMotion, true);
    expect(prefersReducedMotion()).toBe(true);
    setPref(PREF.reducedMotion, false);
    expect(prefersReducedMotion()).toBe(false);
  });
});
