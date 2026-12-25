// A quiet generative ambient loop: slow warm chords with the occasional chime drifting over them,
// like a music box left open by the water. It is composed on the fly from a tiny seeded note picker
// (no audio files), stays well under the sound effects, and plays only while the device's sound and
// music switches are both on.
//
// Call `music.start()` when a calm screen wants it and `music.stop()` when leaving. Starting is
// reference-free and idempotent; the loop fades in and out and pauses with the page.

import { setPref } from '@/core/prefs';
import {
  FX_MUSIC_VOLUME_PREF,
  audioRunning,
  currentEngine,
  ensureEngine,
  musicEnabled,
  musicVolume,
  onAudioState,
  unlockAudio,
} from './audio';
import { voice, type SynthTarget } from './synth';

export type MusicMood = 'cove' | 'night' | 'play';

export interface MusicOptions {
  /** 'cove' (default: warm, slow), 'night' (lower, sparser), 'play' (a touch brighter and busier). */
  mood?: MusicMood;
  /** 0..1 on top of the device music volume. Default 1. */
  volume?: number;
  /** Fade-in time in seconds. Default 2.5. */
  fadeIn?: number;
}

interface MoodSpec {
  /** Seconds per chord. */
  bar: number;
  /** Chords as frequency lists (Hz). */
  chords: readonly (readonly number[])[];
  /** Chime notes to choose from. */
  scale: readonly number[];
  /** Average chimes per bar. */
  density: number;
  padVol: number;
  chimeVol: number;
  lowpass: number;
}

// D major, voiced openly: Dmaj9 → Bm7 → Gmaj7 → A6. Chimes use the D major pentatonic.
const D3 = 146.83;
const E3 = 164.81;
const Fs3 = 185.0;
const G3 = 196.0;
const A3 = 220.0;
const B3 = 246.94;
const Cs4 = 277.18;
const D4 = 293.66;
const E4 = 329.63;
const Fs4 = 369.99;
const A4 = 440.0;
const B4 = 493.88;
const D5 = 587.33;
const E5 = 659.25;
const Fs5 = 739.99;
const A5 = 880.0;
const B5 = 987.77;
const D6 = 1174.66;

const MOODS: Record<MusicMood, MoodSpec> = {
  cove: {
    bar: 7,
    chords: [
      [D3, A3, Fs4, E4],
      [B3 / 2, Fs3, D4, A4],
      [G3 / 2, D3, B3, Fs4],
      [A3 / 2, E3, Cs4, Fs4],
    ],
    scale: [D5, E5, Fs5, A5, B5, D6],
    density: 2.2,
    padVol: 0.05,
    chimeVol: 0.05,
    lowpass: 1100,
  },
  night: {
    bar: 9,
    chords: [
      [D3 / 2, A3 / 2, Fs3, E4],
      [G3 / 2, D3, B3, D4],
      [B3 / 2, Fs3, A3, D4],
      [A3 / 2, E3, G3, Cs4],
    ],
    scale: [A4, B4, D5, Fs5, A5],
    density: 1.2,
    padVol: 0.055,
    chimeVol: 0.04,
    lowpass: 800,
  },
  play: {
    bar: 5,
    chords: [
      [D3, A3, Fs4, B4],
      [G3, D4, B4, E4],
      [B3 / 2, Fs3, D4, A4],
      [A3, E4, Cs4, Fs4],
    ],
    scale: [D5, Fs5, A5, B5, D6, E5],
    density: 3.2,
    padVol: 0.045,
    chimeVol: 0.055,
    lowpass: 1400,
  },
};

const LOOKAHEAD = 1.5; // seconds of audio scheduled ahead of the clock
const TICK_MS = 400;

let wanted = false; // a screen asked for music
let mood: MusicMood = 'cove';
let userVolume = 1;
let fadeIn = 2.5;

let out: GainNode | null = null; // this session's output (fades in/out), feeding the music bus
let filter: BiquadFilterNode | null = null;
let timer: ReturnType<typeof setInterval> | null = null;
let nextBarAt = 0;
let barIndex = 0;
let seed = 0x51f15e;
let offState: (() => void) | null = null;

function rand(): number {
  seed = (seed + 0x6d2b79f5) | 0;
  let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

function scheduleBar(target: SynthTarget, spec: MoodSpec, at: number, index: number): void {
  const chord = spec.chords[index % spec.chords.length]!;
  // Pad: each chord tone swells in, holds, and overlaps the next chord on the way out.
  chord.forEach((freq, i) => {
    voice(target, {
      type: i === 0 ? 'sine' : 'triangle',
      freq,
      at: at + i * 0.35,
      dur: spec.bar * 1.45,
      vol: spec.padVol * (i === 0 ? 1.1 : 0.7),
      attack: spec.bar * 0.32,
      hold: spec.bar * 0.3,
    });
  });
  // Chimes: a few soft notes, placed loosely on a slow grid so they feel played, not random.
  const slots = 8;
  let last = -1;
  for (let s = 0; s < slots; s++) {
    if (rand() > spec.density / slots) continue;
    let pick = Math.floor(rand() * spec.scale.length);
    if (pick === last) pick = (pick + 1) % spec.scale.length;
    last = pick;
    const freq = spec.scale[pick]!;
    const when = at + (s / slots) * spec.bar + rand() * 0.12;
    const vol = spec.chimeVol * (0.6 + rand() * 0.4);
    voice(target, { freq, at: when, dur: 2.4, vol, attack: 0.012 });
    voice(target, { freq: freq * 2, at: when, dur: 0.9, vol: vol * 0.18, attack: 0.01 });
    // A quiet echo a beat later stands in for a room.
    voice(target, { freq, at: when + 0.42, dur: 1.8, vol: vol * 0.3, attack: 0.02 });
  }
}

function pump(): void {
  const engine = currentEngine();
  if (!engine || !out || !filter) return;
  const { ctx } = engine;
  if (ctx.state !== 'running') return;
  const spec = MOODS[mood];
  // After a long pause (hidden tab) the schedule is in the past: restart from now.
  if (nextBarAt < ctx.currentTime - 0.5) nextBarAt = ctx.currentTime + 0.15;
  while (nextBarAt < ctx.currentTime + LOOKAHEAD) {
    try {
      scheduleBar({ ctx, out: filter, t0: 0, pitch: 1 }, spec, nextBarAt, barIndex);
    } catch {
      /* a failed bar is skipped; the next one will try again */
    }
    nextBarAt += spec.bar;
    barIndex++;
  }
}

function teardown(fadeSeconds: number): void {
  if (timer !== null) {
    clearInterval(timer);
    timer = null;
  }
  const node = out;
  const lp = filter;
  out = null;
  filter = null;
  if (!node) return;
  const engine = currentEngine();
  try {
    if (engine) {
      const t = engine.ctx.currentTime;
      node.gain.cancelScheduledValues(t);
      node.gain.setTargetAtTime(0, t, Math.max(0.02, fadeSeconds / 4));
    }
  } catch {
    /* closed context */
  }
  // Disconnecting drops every scheduled note of this session.
  setTimeout(
    () => {
      try {
        node.disconnect();
        lp?.disconnect();
      } catch {
        /* already gone */
      }
    },
    fadeSeconds * 1000 + 200,
  );
}

function sync(): void {
  const shouldPlay = wanted && musicEnabled();
  if (!shouldPlay) {
    if (out) teardown(1.2);
    return;
  }
  if (out) return; // already playing
  const engine = ensureEngine();
  if (!engine) return;
  if (!audioRunning()) {
    void unlockAudio(); // resolves (and triggers onAudioState → sync) once a gesture has happened
    return;
  }
  try {
    const { ctx } = engine;
    const spec = MOODS[mood];
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = spec.lowpass;
    filter.Q.value = 0.3;
    out = ctx.createGain();
    out.gain.setValueAtTime(0.0001, ctx.currentTime);
    out.gain.linearRampToValueAtTime(Math.min(1, Math.max(0, userVolume)), ctx.currentTime + Math.max(0.05, fadeIn));
    filter.connect(out);
    out.connect(engine.musicBus);
    nextBarAt = ctx.currentTime + 0.12;
    barIndex = 0;
    pump();
    timer = setInterval(pump, TICK_MS);
  } catch {
    teardown(0);
  }
}

function start(options: MusicOptions = {}): void {
  try {
    const nextMood = options.mood ?? 'cove';
    const moodChanged = nextMood !== mood;
    mood = nextMood;
    userVolume = typeof options.volume === 'number' && Number.isFinite(options.volume) ? options.volume : 1;
    fadeIn = typeof options.fadeIn === 'number' && options.fadeIn >= 0 ? options.fadeIn : 2.5;
    wanted = true;
    if (!offState) offState = onAudioState(sync);
    if (moodChanged && out) teardown(1.2); // cross into the new mood
    sync();
  } catch {
    /* music must never break the app */
  }
}

function stop(fadeOut = 1.2): void {
  try {
    wanted = false;
    if (out) teardown(Math.max(0, fadeOut));
    if (offState) {
      offState();
      offState = null;
    }
  } catch {
    /* music must never break the app */
  }
}

export const music = {
  /** Ask for the ambient loop. Plays only if the sound and music preferences are on. Idempotent. */
  start,
  /** Fade the loop out (default 1.2 s). */
  stop,
  /** Did a screen ask for music (whether or not the preferences allow it)? */
  get wanted(): boolean {
    return wanted;
  },
  /** Is the loop audibly running right now? */
  get playing(): boolean {
    return out !== null && audioRunning();
  },
  /** Is music allowed by the device preferences? */
  get enabled(): boolean {
    return musicEnabled();
  },
  /** Music volume 0..1, remembered on this device. */
  get volume(): number {
    return musicVolume();
  },
  set volume(value: number) {
    setPref(FX_MUSIC_VOLUME_PREF, Math.min(1, Math.max(0, Number.isFinite(value) ? value : 1)));
  },
};
