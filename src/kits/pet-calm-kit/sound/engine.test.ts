// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PREF, setPref } from '@/core/prefs';
vi.mock('@/core/sdk', async (original) => ({
  ...(await original<typeof import('@/core/sdk')>()),
  now: () => Date.now(),
  useSession: () => ({ status: 'ready', me: { id: 'A' }, partner: { id: 'B' } }),
}));

vi.setConfig({ testTimeout: 40_000 });

/** Just enough of WebAudio to run the graph code; parameters remember the last value they were sent to. */
class Param {
  value = 0;
  setValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime(v: number) { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.value = v; return this; }
  setTargetAtTime(v: number) { this.value = v; return this; }
  cancelScheduledValues() { return this; }
}
const made: { kind: string; node: Record<string, unknown> }[] = [];
function node(kind: string): Record<string, unknown> {
  const params = new Map<string, Param>();
  const base: Record<string, unknown> = { connect: (n: unknown) => n, disconnect: () => undefined, start: () => undefined, stop: () => undefined, setPeriodicWave: () => undefined, addEventListener: () => undefined };
  const proxy = new Proxy(base, {
    get(t, key: string) {
      if (key in t) return t[key];
      if (['gain', 'frequency', 'detune', 'Q', 'pan', 'threshold', 'ratio', 'knee', 'attack', 'release', 'playbackRate', 'delayTime', 'offset'].includes(key)) {
        let p = params.get(key);
        if (!p) params.set(key, (p = new Param()));
        return p;
      }
      return undefined;
    },
    set(t, key: string, v) { t[key] = v; return true; },
  });
  made.push({ kind, node: proxy });
  return proxy;
}
let startState: AudioContextState = 'suspended';
let refuse = false;
const contexts: FakeContext[] = [];
class FakeContext {
  state: AudioContextState = startState;
  sampleRate = 8000;
  destination = node('destination');
  get currentTime() { return Date.now() / 1000; }
  listeners: (() => void)[] = [];
  constructor() { contexts.push(this); }
  addEventListener(_type: string, fn: () => void) { this.listeners.push(fn); }
  become(state: AudioContextState) { this.state = state; this.listeners.forEach((fn) => fn()); }
  resume() { if (!refuse) this.state = 'running'; return Promise.resolve(); }
  suspend() { this.state = 'suspended'; return Promise.resolve(); }
  createBuffer(_c: number, length: number) { const data = new Float32Array(length); return { duration: length / 8000, getChannelData: () => data }; }
  createGain() { return node('gain'); }
  createOscillator() { return node('osc'); }
  createBiquadFilter() { return node('filter'); }
  createBufferSource() { return node('source'); }
  createDynamicsCompressor() { return node('comp'); }
  createAnalyser() { return node('analyser'); }
  createStereoPanner() { return node('pan'); }

  createWaveShaper() { return node('shaper'); }
  createPeriodicWave() { return {}; }
}

type Engine = typeof import('./engine');
let engine: Engine;
const status = () => engine.getState().status;

beforeEach(async () => {
  vi.useFakeTimers();
  vi.stubGlobal('AudioContext', FakeContext);
  startState = 'suspended';
  refuse = false;
  made.length = 0;
  contexts.length = 0;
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

  it('says so when the phone refuses to start sound, and recovers on the next tap', async () => {
    refuse = true;
    engine.play('swell');
    await vi.advanceTimersByTimeAsync(10);
    expect(status()).toBe('blocked');
    refuse = false;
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
