// Test double of this kit's sound tests (never imported by the app).

/** Just enough of WebAudio to run the graph code; parameters remember the last value they were sent to. */
export class Param {
  value = 0;
  setValueAtTime(v: number) { this.value = v; return this; }
  linearRampToValueAtTime(v: number) { this.value = v; return this; }
  exponentialRampToValueAtTime(v: number) { this.value = v; return this; }
  setTargetAtTime(v: number) { this.value = v; return this; }
  cancelScheduledValues() { return this; }
}
export const made: { kind: string; node: Record<string, unknown> }[] = [];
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
/** How the next context starts out, and whether the phone refuses to wake it. */
export const phone: { startState: AudioContextState; refuse: boolean } = { startState: 'suspended', refuse: false };
export const contexts: FakeContext[] = [];
export class FakeContext {
  state: AudioContextState = phone.startState;
  sampleRate = 8000;
  destination = node('destination');
  get currentTime() { return Date.now() / 1000; }
  listeners: (() => void)[] = [];
  constructor() { contexts.push(this); }
  addEventListener(_type: string, fn: () => void) { this.listeners.push(fn); }
  become(state: AudioContextState) { this.state = state; this.listeners.forEach((fn) => fn()); }
  resume() { if (!phone.refuse) this.state = 'running'; return Promise.resolve(); }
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

export function resetAudio(): void {
  phone.startState = 'suspended';
  phone.refuse = false;
  made.length = 0;
  contexts.length = 0;
}
