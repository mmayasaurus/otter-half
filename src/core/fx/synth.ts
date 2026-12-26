// A very small subtractive/additive synth on top of WebAudio, and the recipe for every named sound
// effect. Recipes only schedule nodes on a `BaseAudioContext`, so the same code plays live through
// the phone speaker and renders offline (OfflineAudioContext) for verification.
//
// House style: sine and triangle voices, short envelopes with a soft attack, gentle intervals,
// filtered noise for texture. Nothing buzzy, nothing sharp — it should sound like a cozy toy box.

export type SfxName =
  | 'tap'
  | 'pop'
  | 'success'
  | 'fail'
  | 'coin'
  | 'pearl'
  | 'levelup'
  | 'whoosh'
  | 'place'
  | 'slide'
  | 'flip'
  | 'match'
  | 'combo'
  | 'error'
  | 'notify'
  | 'win'
  | 'lose'
  | 'tick'
  | 'splash'
  | 'dice';

export interface VoiceSpec {
  type?: OscillatorType;
  /** Frequency in Hz (before the play-time pitch multiplier). */
  freq: number;
  /** Glide to this frequency over the note (exponential). */
  to?: number;
  /** Start offset in seconds from the sound's start. */
  at?: number;
  /** Total length in seconds. */
  dur: number;
  /** Peak gain (0..1). */
  vol: number;
  /** Attack time in seconds. Default 0.005. */
  attack?: number;
  /** Seconds to hold the peak before the decay starts. Default 0. */
  hold?: number;
  /** Low-pass cutoff in Hz to soften the voice. */
  lp?: number;
  /** Vibrato: rate in Hz and depth in Hz. */
  vibrato?: readonly [rate: number, depth: number];
}

export interface NoiseSpec {
  at?: number;
  dur: number;
  vol: number;
  attack?: number;
  filter?: BiquadFilterType;
  /** Filter frequency in Hz, and an optional sweep target. */
  freq?: number;
  to?: number;
  q?: number;
}

/** Where a recipe writes: a context, an output node, a start time and a pitch multiplier. */
export interface SynthTarget {
  ctx: BaseAudioContext;
  out: AudioNode;
  /** Context time at which the sound starts. */
  t0: number;
  /** Frequency multiplier (1 = as written, 2 = an octave up). */
  pitch: number;
}

const SILENT = 0.0001;
const noiseBuffers = new WeakMap<BaseAudioContext, AudioBuffer>();

function noiseBuffer(ctx: BaseAudioContext): AudioBuffer {
  let buffer = noiseBuffers.get(ctx);
  if (!buffer) {
    const length = Math.max(1, Math.floor(ctx.sampleRate));
    buffer = ctx.createBuffer(1, length, ctx.sampleRate);
    const data = buffer.getChannelData(0);
    // Fixed-seed generator: the "random" hiss is identical on every run.
    let s = 0x2f6e2b1;
    for (let i = 0; i < length; i++) {
      s = (Math.imul(s, 1664525) + 1013904223) | 0;
      data[i] = (s >>> 8) / 8388608 - 1;
    }
    noiseBuffers.set(ctx, buffer);
  }
  return buffer;
}

function envelope(gain: AudioParam, t: number, vol: number, attack: number, hold: number, dur: number): void {
  const peak = Math.max(SILENT, vol);
  const a = Math.min(Math.max(0.001, attack), dur * 0.6);
  gain.setValueAtTime(SILENT, t);
  gain.linearRampToValueAtTime(peak, t + a);
  const decayFrom = Math.min(t + a + Math.max(0, hold), t + dur - 0.005);
  if (decayFrom > t + a) gain.setValueAtTime(peak, decayFrom);
  gain.exponentialRampToValueAtTime(SILENT, t + dur);
}

/** One enveloped oscillator. */
export function voice(target: SynthTarget, spec: VoiceSpec): void {
  const { ctx, out, pitch } = target;
  const t = target.t0 + (spec.at ?? 0);
  const dur = Math.max(0.01, spec.dur);
  const osc = ctx.createOscillator();
  osc.type = spec.type ?? 'sine';
  const f0 = Math.max(20, spec.freq * pitch);
  osc.frequency.setValueAtTime(f0, t);
  if (spec.to !== undefined) osc.frequency.exponentialRampToValueAtTime(Math.max(20, spec.to * pitch), t + dur);

  let lfo: OscillatorNode | null = null;
  if (spec.vibrato) {
    lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(spec.vibrato[0], t);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(spec.vibrato[1] * pitch, t);
    lfo.connect(depth);
    depth.connect(osc.frequency);
    lfo.start(t);
    lfo.stop(t + dur + 0.03);
  }

  const gain = ctx.createGain();
  envelope(gain.gain, t, spec.vol, spec.attack ?? 0.005, spec.hold ?? 0, dur);
  if (spec.lp !== undefined) {
    const filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(spec.lp, t);
    filter.Q.setValueAtTime(0.5, t);
    osc.connect(filter);
    filter.connect(gain);
  } else {
    osc.connect(gain);
  }
  gain.connect(out);
  osc.start(t);
  osc.stop(t + dur + 0.03);
}

/** A burst of filtered noise. */
export function noise(target: SynthTarget, spec: NoiseSpec): void {
  const { ctx, out } = target;
  const t = target.t0 + (spec.at ?? 0);
  const dur = Math.max(0.005, spec.dur);
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer(ctx);
  src.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = spec.filter ?? 'lowpass';
  const f0 = Math.max(40, spec.freq ?? 1200);
  filter.frequency.setValueAtTime(f0, t);
  if (spec.to !== undefined) filter.frequency.exponentialRampToValueAtTime(Math.max(40, spec.to), t + dur);
  filter.Q.setValueAtTime(spec.q ?? 0.7, t);
  const gain = ctx.createGain();
  envelope(gain.gain, t, spec.vol, spec.attack ?? 0.003, 0, dur);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(out);
  // Start at a different place in the buffer for each offset so layered bursts do not phase.
  src.start(t, ((spec.at ?? 0) * 7.31) % 0.9);
  src.stop(t + dur + 0.03);
}

/** A soft bell / chime: a sine with two quiet upper partials that die away faster. */
export function bell(target: SynthTarget, freq: number, at: number, dur: number, vol: number): void {
  voice(target, { freq, at, dur, vol, attack: 0.004 });
  voice(target, { freq: freq * 2.0, at, dur: dur * 0.55, vol: vol * 0.22, attack: 0.003 });
  voice(target, { freq: freq * 3.01, at, dur: dur * 0.3, vol: vol * 0.1, attack: 0.002 });
}

export interface SfxRecipe {
  /** Seconds from start until the sound has fully died away. */
  length: number;
  build: (target: SynthTarget) => void;
}

// Note frequencies (equal temperament, A4 = 440 Hz).
const A3s = 233.08;
const D4 = 293.66;
const G4 = 392.0;
const A4 = 440.0;
const C5 = 523.25;
const D5 = 587.33;
const E5 = 659.25;
const G5 = 783.99;
const A5 = 880.0;
const B5 = 987.77;
const C6 = 1046.5;
const D6 = 1174.66;
const E6 = 1318.51;
const G6 = 1567.98;
const A6 = 1760.0;
const C7 = 2093.0;
const E7 = 2637.02;
const G7 = 3135.96;

export const SFX_RECIPES: Record<SfxName, SfxRecipe> = {
  // A light fingertip on wood: a short falling sine with a whisper of click.
  tap: {
    length: 0.09,
    build: (s) => {
      voice(s, { freq: 740, to: 520, dur: 0.06, vol: 0.2, attack: 0.002 });
      noise(s, { dur: 0.014, vol: 0.04, filter: 'highpass', freq: 3200 });
    },
  },
  // A bubble popping: a fast upward chirp.
  pop: {
    length: 0.14,
    build: (s) => {
      voice(s, { freq: 280, to: 780, dur: 0.11, vol: 0.26, attack: 0.003 });
      voice(s, { freq: 1500, at: 0.05, dur: 0.035, vol: 0.05, attack: 0.002 });
    },
  },
  // Two rising chimes, a fifth apart: "yes, that's it".
  success: {
    length: 0.52,
    build: (s) => {
      bell(s, E5, 0, 0.24, 0.19);
      bell(s, B5, 0.095, 0.4, 0.2);
    },
  },
  // Two soft falling notes: a gentle "not quite", never a buzzer.
  fail: {
    length: 0.5,
    build: (s) => {
      voice(s, { type: 'triangle', freq: G4, to: 372, dur: 0.19, vol: 0.2, lp: 1500, attack: 0.008 });
      voice(s, { type: 'triangle', freq: D4, to: 266, at: 0.15, dur: 0.32, vol: 0.2, lp: 1300, attack: 0.008 });
    },
  },
  // A shell clinking into the jar: quick grace note, bright ring.
  coin: {
    length: 0.4,
    build: (s) => {
      voice(s, { freq: B5, dur: 0.07, vol: 0.17, attack: 0.002 });
      voice(s, { freq: E6, at: 0.06, dur: 0.3, vol: 0.2, attack: 0.002 });
      voice(s, { freq: E7, at: 0.06, dur: 0.12, vol: 0.035, attack: 0.002 });
    },
  },
  // A pearl: glassy, shimmering, a little longer — rarer than a shell.
  pearl: {
    length: 0.62,
    build: (s) => {
      voice(s, { freq: A5, to: D6, dur: 0.09, vol: 0.1, attack: 0.004 });
      voice(s, { freq: D6, at: 0.05, dur: 0.52, vol: 0.15, attack: 0.008, vibrato: [7, 5] });
      voice(s, { freq: A6, at: 0.1, dur: 0.46, vol: 0.085, attack: 0.01, vibrato: [5.5, 6] });
      voice(s, { freq: 2960, at: 0.15, dur: 0.3, vol: 0.03, attack: 0.01 });
    },
  },
  // A climbing arpeggio that lands on a warm chord.
  levelup: {
    length: 1.02,
    build: (s) => {
      bell(s, C5, 0, 0.24, 0.15);
      bell(s, E5, 0.08, 0.24, 0.15);
      bell(s, G5, 0.16, 0.24, 0.15);
      bell(s, C6, 0.24, 0.3, 0.16);
      voice(s, { freq: C6, at: 0.35, dur: 0.62, vol: 0.09, attack: 0.02, hold: 0.1 });
      voice(s, { freq: E6, at: 0.35, dur: 0.62, vol: 0.075, attack: 0.02, hold: 0.1 });
      voice(s, { freq: G6, at: 0.35, dur: 0.62, vol: 0.06, attack: 0.02, hold: 0.1 });
    },
  },
  // Air moving past: band-passed noise sweeping upward.
  whoosh: {
    length: 0.3,
    build: (s) => {
      noise(s, { dur: 0.27, vol: 0.2, attack: 0.1, filter: 'bandpass', freq: 420, to: 2500, q: 1.1 });
    },
  },
  // A piece set down on the board: a low soft thud.
  place: {
    length: 0.13,
    build: (s) => {
      voice(s, { freq: 190, to: 104, dur: 0.1, vol: 0.3, attack: 0.002 });
      noise(s, { dur: 0.03, vol: 0.09, filter: 'lowpass', freq: 950 });
    },
  },
  // Dice in a cup and out on the felt: wooden knocks that spread out and settle.
  dice: {
    length: 0.62,
    build: (s) => {
      const knocks: readonly (readonly [at: number, freq: number, vol: number])[] = [
        [0, 520, 0.12], [0.045, 640, 0.1], [0.085, 470, 0.13], [0.14, 700, 0.1], [0.2, 560, 0.14], [0.285, 610, 0.11], [0.4, 430, 0.15], [0.49, 500, 0.07],
      ];
      for (const [at, freq, vol] of knocks) {
        voice(s, { freq, to: freq * 0.72, at, dur: 0.05, vol, attack: 0.001 });
        noise(s, { at, dur: 0.018, vol: vol * 0.5, filter: 'bandpass', freq: 2100, q: 1.2 });
      }
    },
  },
  // A tile sliding across felt.
  slide: {
    length: 0.18,
    build: (s) => {
      noise(s, { dur: 0.15, vol: 0.13, attack: 0.035, filter: 'bandpass', freq: 1250, to: 620, q: 1.8 });
      voice(s, { freq: 330, to: 262, dur: 0.13, vol: 0.07, attack: 0.02 });
    },
  },
  // A card turning over: two papery ticks and a tiny lift.
  flip: {
    length: 0.14,
    build: (s) => {
      noise(s, { dur: 0.024, vol: 0.11, filter: 'highpass', freq: 2300 });
      noise(s, { at: 0.056, dur: 0.036, vol: 0.13, filter: 'bandpass', freq: 1650, q: 0.9 });
      voice(s, { type: 'triangle', freq: 430, to: 630, at: 0.02, dur: 0.07, vol: 0.09, attack: 0.004 });
    },
  },
  // Things that belong together: a sweet major third ringing at once.
  match: {
    length: 0.4,
    build: (s) => {
      bell(s, C6, 0, 0.3, 0.15);
      bell(s, E6, 0.014, 0.32, 0.14);
      voice(s, { freq: G6, at: 0.07, dur: 0.26, vol: 0.07, attack: 0.004 });
    },
  },
  // A bright pluck made to be stepped up in pitch along a chain.
  combo: {
    length: 0.28,
    build: (s) => {
      voice(s, { type: 'triangle', freq: G5, dur: 0.14, vol: 0.19, attack: 0.002 });
      voice(s, { freq: D6, at: 0.045, dur: 0.21, vol: 0.15, attack: 0.003 });
      noise(s, { dur: 0.03, vol: 0.025, filter: 'highpass', freq: 6000 });
    },
  },
  // Something could not be done: two muted low taps.
  error: {
    length: 0.32,
    build: (s) => {
      voice(s, { type: 'triangle', freq: A3s, dur: 0.11, vol: 0.24, lp: 900, attack: 0.004 });
      voice(s, { type: 'triangle', freq: 207.65, at: 0.13, dur: 0.16, vol: 0.24, lp: 850, attack: 0.004 });
    },
  },
  // A marimba-like "something arrived" — warm, unhurried, a fifth apart.
  notify: {
    length: 0.68,
    build: (s) => {
      voice(s, { freq: D5, dur: 0.32, vol: 0.2, attack: 0.003 });
      voice(s, { freq: D5 * 4, dur: 0.06, vol: 0.045, attack: 0.002 });
      voice(s, { freq: A5, at: 0.17, dur: 0.48, vol: 0.19, attack: 0.003 });
      voice(s, { freq: A5 * 4, at: 0.17, dur: 0.06, vol: 0.035, attack: 0.002 });
    },
  },
  // A small fanfare: three steps up, a held top note, sparkles on the way out.
  win: {
    length: 1.15,
    build: (s) => {
      bell(s, C5, 0, 0.22, 0.15);
      bell(s, E5, 0.1, 0.22, 0.15);
      bell(s, G5, 0.2, 0.22, 0.15);
      bell(s, C6, 0.3, 0.75, 0.17);
      voice(s, { freq: E6, at: 0.32, dur: 0.7, vol: 0.07, attack: 0.03, hold: 0.12 });
      voice(s, { freq: G6, at: 0.32, dur: 0.7, vol: 0.06, attack: 0.03, hold: 0.12 });
      voice(s, { freq: C7, at: 0.46, dur: 0.12, vol: 0.04, attack: 0.003 });
      voice(s, { freq: E7, at: 0.56, dur: 0.12, vol: 0.035, attack: 0.003 });
      voice(s, { freq: G7, at: 0.66, dur: 0.14, vol: 0.03, attack: 0.003 });
    },
  },
  // A soft descending sigh that settles — a hug, not a scolding.
  lose: {
    length: 1.08,
    build: (s) => {
      voice(s, { type: 'triangle', freq: E5, dur: 0.3, vol: 0.15, lp: 1500, attack: 0.012 });
      voice(s, { type: 'triangle', freq: C5, at: 0.23, dur: 0.32, vol: 0.15, lp: 1400, attack: 0.012 });
      voice(s, { type: 'triangle', freq: A4, to: 415, at: 0.47, dur: 0.58, vol: 0.16, lp: 1200, attack: 0.015, hold: 0.08 });
      voice(s, { freq: A4 / 2, at: 0.47, dur: 0.55, vol: 0.07, attack: 0.03 });
    },
  },
  // A quiet clock tick for countdowns.
  tick: {
    length: 0.045,
    build: (s) => {
      voice(s, { freq: 1100, dur: 0.024, vol: 0.12, attack: 0.001 });
      noise(s, { dur: 0.008, vol: 0.035, filter: 'highpass', freq: 4200 });
    },
  },
  // An otter-sized splash: a wash of water and three bubbles rising after it.
  splash: {
    length: 0.48,
    build: (s) => {
      noise(s, { dur: 0.4, vol: 0.24, attack: 0.012, filter: 'lowpass', freq: 2700, to: 430, q: 0.8 });
      noise(s, { at: 0.05, dur: 0.3, vol: 0.09, attack: 0.02, filter: 'bandpass', freq: 950, to: 320, q: 1.4 });
      voice(s, { freq: 420, to: 900, at: 0.13, dur: 0.06, vol: 0.1, attack: 0.004 });
      voice(s, { freq: 560, to: 1150, at: 0.21, dur: 0.05, vol: 0.08, attack: 0.004 });
      voice(s, { freq: 380, to: 760, at: 0.29, dur: 0.06, vol: 0.06, attack: 0.004 });
    },
  },
};

/** Every preset name, in the order of the PLATFORM contract. */
export const SFX_NAMES: readonly SfxName[] = [
  'tap',
  'pop',
  'success',
  'fail',
  'coin',
  'pearl',
  'levelup',
  'whoosh',
  'place',
  'slide',
  'flip',
  'match',
  'combo',
  'error',
  'notify',
  'win',
  'lose',
  'tick',
  'splash',
  'dice',
];

export interface ToneOptions {
  /** Oscillator shape. Default 'sine'. */
  type?: OscillatorType;
  /** 0..1 loudness multiplier. Default 1. */
  volume?: number;
  /** Attack in seconds. Default 0.005. */
  attack?: number;
  /** Glide to this frequency by the end of the tone. */
  slideTo?: number;
  /** Start this many seconds from now. Default 0. */
  delay?: number;
  /** Wobble of the pitch: `hz` times a second, `semitones` either way (up to 12). */
  vibrato?: { hz: number; semitones: number };
  /** Wobble of the loudness: `hz` times a second, `depth` 0..1 (1 = down to silence). */
  tremolo?: { hz: number; depth: number };
}

export interface NoiseOptions {
  /** Width of the band: 0.3 = airy, 1 (default) = breathy, 10 = almost a whistle. */
  q?: number;
  /** 0..1.5 loudness multiplier. Default 1. */
  volume?: number;
  /** Attack in seconds. Default 0.01. */
  attack?: number;
  /** Start this many seconds from now. Default 0. */
  delay?: number;
}

/** A number inside [min, max]; `fallback` for anything that is not a finite number. */
function bounded(v: number | undefined, min: number, max: number, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(max, Math.max(min, v)) : fallback;
}

/** Schedule a custom band of noise on a target (used by `sfx.noise`). */
export function buildNoise(target: SynthTarget, centreHz: number, seconds: number, options: NoiseOptions = {}): void {
  noise(target, {
    filter: 'bandpass',
    freq: bounded(centreHz, 40, 12000, 1000),
    q: bounded(options.q, 0.1, 30, 1),
    dur: bounded(seconds, 0.02, 4, 0.1),
    vol: 0.5 * bounded(options.volume, 0, 1.5, 1),
    attack: bounded(options.attack, 0.001, 4, 0.01),
  });
}

/** Schedule a custom tone on a target (shared by `sfx.tone` and offline rendering). */
export function buildTone(target: SynthTarget, freq: number, seconds: number, options: ToneOptions = {}): number {
  const dur = Math.min(Math.max(0.02, seconds), 4);
  const type = options.type ?? 'sine';
  // Buzzier shapes are tamed with a low-pass so a custom blip never turns harsh.
  const lp = type === 'sawtooth' || type === 'square' ? Math.min(6000, Math.max(900, freq * 3)) : undefined;
  const vol = (type === 'sine' || type === 'triangle' ? 0.22 : 0.12) * Math.min(Math.max(options.volume ?? 1, 0), 1.5);
  const base = Math.min(Math.max(freq, 30), 12000);
  let out = target.out;
  if (options.tremolo) {
    const { ctx, t0 } = target;
    const half = bounded(options.tremolo.depth, 0, 1, 0) / 2;
    const level = ctx.createGain();
    level.gain.setValueAtTime(1 - half, t0);
    const lfo = ctx.createOscillator();
    lfo.frequency.setValueAtTime(bounded(options.tremolo.hz, 0.1, 60, 6), t0);
    const depth = ctx.createGain();
    depth.gain.setValueAtTime(half, t0);
    lfo.connect(depth);
    depth.connect(level.gain);
    level.connect(target.out);
    lfo.start(t0);
    lfo.stop(t0 + dur + 0.03);
    out = level;
  }
  const wobble = options.vibrato;
  voice({ ...target, out }, {
    type,
    freq: base,
    vibrato: wobble && [bounded(wobble.hz, 0.1, 60, 6), base * (Math.pow(2, bounded(wobble.semitones, 0, 12, 0) / 12) - 1)],
    to: options.slideTo === undefined ? undefined : Math.min(Math.max(options.slideTo, 30), 12000),
    dur,
    vol,
    attack: options.attack ?? 0.005,
    lp,
  });
  return dur + 0.05;
}
