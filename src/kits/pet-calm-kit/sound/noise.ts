// Building blocks for the synthesized ambiences: looped noise buffers, slow modulators and a look-ahead
// scheduler for grains and pings. The buffer generators are pure (randomness is passed in) and unit-tested.

import { throttledRate } from './gain';

export const NOISE_SECONDS = 4;
export const SEAM_SECONDS = 0.25;

export type NoiseColour = 'white' | 'pink' | 'brown';

function rawNoise(colour: NoiseColour, length: number, rand: () => number): Float32Array {
  const out = new Float32Array(length);
  if (colour === 'white') {
    for (let i = 0; i < length; i++) out[i] = rand() * 2 - 1;
    return out;
  }
  if (colour === 'brown') {
    // Leaky integrator over white noise.
    let x = 0;
    for (let i = 0; i < length; i++) {
      const w = rand() * 2 - 1;
      x = (x + 0.02 * w) / 1.02;
      out[i] = x * 3.5;
    }
    return out;
  }
  // Pink: a cascade of one-pole filters over white noise, summed.
  let b0 = 0;
  let b1 = 0;
  let b2 = 0;
  let b3 = 0;
  let b4 = 0;
  let b5 = 0;
  let b6 = 0;
  for (let i = 0; i < length; i++) {
    const w = rand() * 2 - 1;
    b0 = 0.99886 * b0 + w * 0.0555179;
    b1 = 0.99332 * b1 + w * 0.0750759;
    b2 = 0.969 * b2 + w * 0.153852;
    b3 = 0.8665 * b3 + w * 0.3104856;
    b4 = 0.55 * b4 + w * 0.5329522;
    b5 = -0.7616 * b5 - w * 0.016898;
    out[i] = (b0 + b1 + b2 + b3 + b4 + b5 + b6 + w * 0.5362) * 0.11;
    b6 = w * 0.115926;
  }
  return out;
}

/**
 * A seamless loop of noise: `seconds` long, made from a slightly longer run whose tail is cross-faded into
 * its start, so the sample after the last one is (very nearly) the first one again. Values stay in -1..1.
 */
export function makeNoise(
  colour: NoiseColour,
  sampleRate: number,
  rand: () => number,
  seconds = NOISE_SECONDS,
  seamSeconds = SEAM_SECONDS,
): Float32Array {
  const length = Math.max(2, Math.round(sampleRate * seconds));
  const seam = Math.max(1, Math.min(length - 1, Math.round(sampleRate * seamSeconds)));
  const raw = rawNoise(colour, length + seam, rand);
  const out = new Float32Array(length);
  for (let i = 0; i < length; i++) {
    if (i < seam) {
      // The material that would have followed the loop's end fades out while the loop's start fades in.
      const t = i / seam;
      const a = colour === 'brown' ? t : Math.sin((t * Math.PI) / 2);
      const b = colour === 'brown' ? 1 - t : Math.cos((t * Math.PI) / 2);
      out[i] = raw[i] * a + raw[length + i] * b;
    } else {
      out[i] = raw[i];
    }
  }
  let peak = 0;
  for (let i = 0; i < length; i++) peak = Math.max(peak, Math.abs(out[i]));
  if (peak > 0.98) {
    const k = 0.98 / peak;
    for (let i = 0; i < length; i++) out[i] *= k;
  }
  return out;
}

/** The step across the loop seam and the largest step anywhere inside the buffer. */
export function seamReport(buf: Float32Array): { seamStep: number; maxInnerStep: number } {
  let maxInnerStep = 0;
  for (let i = 1; i < buf.length; i++) maxInnerStep = Math.max(maxInnerStep, Math.abs(buf[i] - buf[i - 1]));
  return { seamStep: Math.abs(buf[0] - buf[buf.length - 1]), maxInnerStep };
}

// ---- WebAudio helpers (browser only) -----------------------------------------------------------

export interface NoiseBank {
  get(colour: NoiseColour): AudioBuffer;
}

/** Noise buffers generated once per context and shared by every layer. */
export function createNoiseBank(ctx: BaseAudioContext, rand: () => number): NoiseBank {
  const cache = new Map<NoiseColour, AudioBuffer>();
  return {
    get(colour) {
      let buffer = cache.get(colour);
      if (!buffer) {
        const data = makeNoise(colour, ctx.sampleRate, rand);
        buffer = ctx.createBuffer(1, data.length, ctx.sampleRate);
        buffer.getChannelData(0).set(data);
        cache.set(colour, buffer);
      }
      return buffer;
    },
  };
}

/** A looping noise source, started at a random point of the loop so layers never line up. */
export function noiseSource(ctx: BaseAudioContext, bank: NoiseBank, colour: NoiseColour, rand: () => number): AudioBufferSourceNode {
  const src = ctx.createBufferSource();
  src.buffer = bank.get(colour);
  src.loop = true;
  src.start(0, rand() * NOISE_SECONDS * 0.9);
  return src;
}

/** A sine modulator: connect the returned gain to an AudioParam to swing it by ±depth around its value. */
export function lfo(ctx: BaseAudioContext, freq: number, depth: number, startAt = 0): { osc: OscillatorNode; out: GainNode } {
  const osc = ctx.createOscillator();
  osc.type = 'sine';
  osc.frequency.value = freq;
  const out = ctx.createGain();
  out.gain.value = depth;
  osc.connect(out);
  osc.start(startAt);
  return { osc, out };
}

/** Ramps a parameter to a new random target every `everySec()` seconds. Returns a stop function. */
export function wander(
  ctx: BaseAudioContext,
  param: AudioParam,
  min: number,
  max: number,
  everySec: () => number,
  rand: () => number,
): () => void {
  let timer: ReturnType<typeof setTimeout> | null = null;
  let stopped = false;
  const step = () => {
    if (stopped) return;
    const seconds = Math.max(0.2, everySec());
    const target = min + rand() * (max - min);
    try {
      param.cancelScheduledValues(ctx.currentTime);
      param.setValueAtTime(param.value, ctx.currentTime);
      param.linearRampToValueAtTime(target, ctx.currentTime + seconds);
    } catch {
      /* a closed context: nothing to move */
    }
    timer = setTimeout(step, seconds * 1000);
  };
  step();
  return () => {
    stopped = true;
    if (timer !== null) clearTimeout(timer);
  };
}

export const SCHED_EVERY_MS = 200;
export const SCHED_AHEAD_SEC = 0.5;
export const SCHED_LATE_SEC = 0.1;
/** Hard cap on short-lived grains a second, across one soundscape. */
export const MAX_GRAINS_PER_SEC = 14;

export interface Emitter {
  /** Events a second right now (already limited by the caller's range). */
  rate(): number;
  /** Schedule one event at context time `at`. */
  fire(at: number): void;
}

export interface Scheduler {
  add(emitter: Emitter): void;
  setRunning(running: boolean): void;
  stop(): void;
  /** How many times density is currently halved (0 = keeping up). */
  readonly halvings: number;
}

/**
 * Look-ahead scheduler: every 200 ms it schedules the events of the next 500 ms on the audio clock. When it
 * finds itself more than 100 ms late it halves the grain density until it has caught up.
 */
export function createScheduler(ctx: BaseAudioContext, rand: () => number): Scheduler {
  const emitters: { emitter: Emitter; next: number }[] = [];
  let timer: ReturnType<typeof setInterval> | null = null;
  let halvings = 0;

  const gap = (emitter: Emitter) => {
    const rate = throttledRate(Math.min(MAX_GRAINS_PER_SEC, Math.max(0.01, emitter.rate())), halvings);
    // Exponential-ish spacing with a floor, so events feel scattered rather than metronomic.
    return (0.35 + rand() * 1.3) / rate;
  };

  const pump = () => {
    const nowT = ctx.currentTime;
    const horizon = nowT + SCHED_AHEAD_SEC;
    let late = false;
    for (const slot of emitters) {
      if (slot.next < nowT - SCHED_LATE_SEC) {
        late = true;
        slot.next = nowT + rand() * 0.1;
      }
      let guard = 0;
      while (slot.next < horizon && guard++ < 12) {
        try {
          slot.emitter.fire(Math.max(slot.next, nowT + 0.005));
        } catch {
          /* one failed grain is not worth stopping the rain for */
        }
        slot.next += gap(slot.emitter);
      }
    }
    if (late) halvings = Math.min(4, halvings + 1);
    else if (halvings > 0) halvings -= 1;
  };

  const api: Scheduler = {
    add(emitter) {
      emitters.push({ emitter, next: ctx.currentTime + 0.05 + rand() * 0.4 });
    },
    setRunning(running) {
      if (running && timer === null) {
        const nowT = ctx.currentTime;
        for (const slot of emitters) slot.next = Math.max(slot.next, nowT + rand() * 0.3);
        timer = setInterval(pump, SCHED_EVERY_MS);
        pump();
      } else if (!running && timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    },
    stop() {
      if (timer !== null) clearInterval(timer);
      timer = null;
      emitters.length = 0;
    },
    get halvings() {
      return halvings;
    },
  };
  return api;
}
