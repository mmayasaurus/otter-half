// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREF, setPref } from '@/core/prefs';
import { FakeContext, contexts, made, phone, resetAudio, type Param } from './testaudio';
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  now: () => Date.now(),
  useSession: () => ({ status: 'ready', me: { id: 'A' }, partner: { id: 'B' } }),
}));

vi.setConfig({ testTimeout: 40_000 });

type Engine = typeof import('./engine');
let engine: Engine;
const status = () => engine.getState().status;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', FakeContext);
  resetAudio();
  vi.resetModules();
  setPref(PREF.music, true);
  engine = await import('./engine');
});
afterEach(() => {
  engine.stop(0);
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('the soundscape engine', () => {
  it('fades in, plays, switches and stops', async () => {
    expect(status()).toBe('idle');
    engine.play('swell');
    expect(engine.getState()).toMatchObject({ status: 'starting', playing: 'swell' });
    await vi.advanceTimersByTimeAsync(3100);
    expect(status()).toBe('playing');
    engine.play('drizzle');
    expect(engine.getState()).toMatchObject({ status: 'starting', playing: 'drizzle' });
    expect(engine.engineDebug().fading).toBe(1);
    await vi.advanceTimersByTimeAsync(3100);
    expect(engine.engineDebug().fading).toBe(0);
    engine.stop();
    expect(status()).toBe('fading');
    await vi.advanceTimersByTimeAsync(4300);
    expect(engine.getState()).toMatchObject({ status: 'idle', playing: undefined });
    // The context is the app's: other sounds still need it.
    expect(engine.engineDebug().contextState).toBe('running');
  });

  it('drains over the last 20 s of a stop-after and then stops', async () => {
    engine.play('swell', { volume: 1, stopAfterSec: 60 });
    const master = made.filter((m) => m.kind === 'gain')[3].node.gain as Param;
    await vi.advanceTimersByTimeAsync(30_000);
    expect(master.value).toBeCloseTo(0.8, 5);
    await vi.advanceTimersByTimeAsync(20_000);
    expect(master.value).toBeCloseTo(0.4, 1);
    expect(engine.getState().remainingSec).toBe(10);
    await vi.advanceTimersByTimeAsync(11_000);
    expect(status()).toBe('idle');
  });

  it('keeps one stop-after choice for every control, and saves only what the person chose', async () => {
    const { PREF_KEYS } = await import('../prefs');
    setPref(PREF_KEYS.sound, undefined);
    vi.resetModules();
    engine = await import('./engine');
    const choice = () => engine.getState().stopAfterSec;
    const saved = () => engine.readSoundPrefs().stopAfterSec;
    const release = engine.retain();
    expect(choice()).toBe(1800);
    // A length given with play belongs to that sound, also when another soundscape takes over from it.
    engine.play('drizzle', { stopAfterSec: 900 });
    expect(engine.getState()).toMatchObject({ stopAfterSec: 900, remainingSec: 900 });
    engine.play('swell');
    expect(engine.getState()).toMatchObject({ stopAfterSec: 900, remainingSec: 900 });
    engine.stop(0);
    await vi.advanceTimersByTimeAsync(200);
    expect(choice()).toBe(1800);
    // A screen borrows the choice, before and while something plays, and hands it back.
    engine.setStopAfter(null, { remember: false });
    engine.play('swell');
    expect(engine.getState()).toMatchObject({ stopAfterSec: null, stopAt: undefined, remainingSec: undefined });
    expect(saved()).toBe(1800);
    engine.setStopAfter(1800, { remember: false });
    expect(engine.getState()).toMatchObject({ stopAfterSec: 1800, remainingSec: 1800 });
    engine.setStopAfter(300);
    expect([choice(), saved()]).toEqual([300, 300]);
    // Left without handing it back: it goes with the last control.
    engine.setStopAfter(null, { remember: false });
    release();
    await vi.advanceTimersByTimeAsync(4000);
    expect([status(), choice(), saved()]).toEqual(['idle', 300, 300]);
  });

  it('says so when the phone refuses to start sound, and recovers on the next tap', async () => {
    phone.refuse = true;
    engine.play('swell');
    await vi.advanceTimersByTimeAsync(10);
    expect(status()).toBe('blocked');
    phone.refuse = false;
    engine.play('swell');
    await vi.advanceTimersByTimeAsync(10);
    expect(status()).toBe('playing');
  });

  it('lives on the one shared context, and says so when the phone takes the audio away', async () => {
    engine.play('swell');
    await vi.advanceTimersByTimeAsync(3100);
    engine.play('drizzle');
    expect(contexts).toHaveLength(1);
    expect(contexts[0].state).toBe('running');
    contexts[0].become('suspended');
    expect(status()).toBe('blocked');
    contexts[0].become('running');
    expect(status()).toBe('playing');
  });

  it('plays nothing while music is switched off, and stops when it is switched off', async () => {
    const prefs = await import('@/core/prefs');
    prefs.setPref(PREF.music, false);
    engine.play('swell');
    expect(status()).toBe('muted');
    expect(engine.getState().playing).toBeUndefined();
    prefs.setPref(PREF.music, true);
    engine.play('swell');
    expect(status()).toBe('starting');
    prefs.setPref(PREF.music, false);
    expect(status()).toBe('muted');
  });

  it('stops within 4 s of the last control going away, and carries on when another one appears in time', async () => {
    const first = engine.retain();
    engine.play('swell');
    await vi.advanceTimersByTimeAsync(3100);
    first();
    await vi.advanceTimersByTimeAsync(1000);
    const second = engine.retain();
    await vi.advanceTimersByTimeAsync(5000);
    expect(status()).toBe('playing');
    second();
    await vi.advanceTimersByTimeAsync(4000);
    expect(status()).toBe('idle');
  });

  it('clamps and remembers volume and layer gains', async () => {
    const layer = (await import('./defs')).getSoundscape('swell')?.layers[0].id as string;
    engine.play('swell');
    engine.setVolume(7);
    engine.setLayer(layer, -3);
    engine.setLayer('no-such-layer', 1);
    expect(engine.getState().volume).toBe(1);
    expect(engine.getState().layers[layer]).toBe(0);
    expect(engine.readSoundPrefs()).toMatchObject({ volume: 1, layers: { swell: { [layer]: 0 } } });
  });
});
