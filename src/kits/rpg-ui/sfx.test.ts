import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { BattleEvent } from '@/kits/rpg-engine';

const tone = vi.hoisted(() => vi.fn());
const touch = vi.hoisted(() => ({ tap: vi.fn(), light: vi.fn(), medium: vi.fn(), heavy: vi.fn(), success: vi.fn(), error: vi.fn() }));
vi.mock('@/core/fx', () => ({ sfx: { tone }, haptics: touch }));
const { RECIPES, rpgHaptics, rpgSfx, sfxForEvent } = await import('./sfx');

beforeEach(() => vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout', 'performance'] }));
afterEach(() => {
  rpgSfx.stopAll();
  vi.advanceTimersByTime(5000);
  vi.useRealTimers();
  tone.mockClear();
});

describe('recipes', () => {
  it('are eleven, short and quiet', () => {
    expect(Object.keys(RECIPES)).toHaveLength(11);
    for (const [name, notes] of Object.entries(RECIPES)) {
      expect(notes.length, name).toBeLessThanOrEqual(8);
      for (const n of notes) {
        expect(n.at + n.d, name).toBeLessThanOrEqual(1200);
        expect(n.vol ?? 0.35, name).toBeLessThanOrEqual(0.6);
      }
    }
  });
});

describe('rpgSfx', () => {
  it('plays every note, late ones by timer', () => {
    vi.advanceTimersByTime(1000);
    rpgSfx.settle();
    expect(tone).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(300);
    expect(tone.mock.calls.map((c) => c[0])).toEqual([784, 659, 523]);
  });
  it('drops a repeat inside 70 ms and plays the next one after it', () => {
    vi.advanceTimersByTime(1000);
    rpgSfx.hit();
    vi.advanceTimersByTime(60);
    rpgSfx.hit();
    expect(tone).toHaveBeenCalledTimes(1);
    vi.advanceTimersByTime(20);
    rpgSfx.hit();
    expect(tone).toHaveBeenCalledTimes(2);
  });
  it('stopAll cancels what has not sounded', () => {
    vi.advanceTimersByTime(1000);
    rpgSfx.lineLit();
    rpgSfx.stopAll();
    vi.advanceTimersByTime(1000);
    expect(tone).toHaveBeenCalledTimes(1);
  });
});

it('rpgHaptics never touch the sound', () => {
  Object.values(rpgHaptics).forEach((f) => f());
  expect(tone).not.toHaveBeenCalled();
  expect(touch.light).toHaveBeenCalledTimes(2);
  expect(touch.success).toHaveBeenCalledTimes(2);
  expect([touch.medium, touch.tap, touch.heavy].map((f) => f.mock.calls.length)).toEqual([1, 1, 1]);
});

it.each<[BattleEvent, ReturnType<typeof sfxForEvent>]>([
  [{ t: 'hit', src: 'a', dst: 'f0', amount: 3 }, 'hit'], [{ t: 'mark', dst: 'f0', id: 'lit', op: 'add' }, 'mark'],
  [{ t: 'mark', dst: 'f0', id: 'lit', op: 'cash' }, 'cash'], [{ t: 'mark', dst: 'f0', id: 'lit', op: 'fade' }, null],
  [{ t: 'knot', id: 'k', op: 'untie' }, 'knot'], [{ t: 'knot', id: 'k', op: 'show' }, null], [{ t: 'knot', id: 'k', op: 'retie' }, null],
  [{ t: 'stagger', uid: 's0' }, 'knot'], [{ t: 'splice', opener: 'a', finisher: 'b', openId: 'x', finishId: 'y' }, 'splice'],
  [{ t: 'settle', uid: 'f0' }, 'settle'], [{ t: 'round', n: 1 }, null], [{ t: 'frazzle', uid: 'a' }, null], [{ t: 'rally', uid: 'a' }, null],
  [{ t: 'end', outcome: 'settled' }, null], [{ t: 'from-the-future' } as unknown as BattleEvent, null],
])('sfxForEvent %j', (event, name) => expect(sfxForEvent(event)).toBe(name));
