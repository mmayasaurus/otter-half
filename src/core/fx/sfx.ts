// The sound-effects API: `sfx.play(name)` and `sfx.tone(freq, seconds)`.
//
// Honours the device's sound preference, limits polyphony so a cascade cannot turn into a wall of
// noise, and silently does nothing where audio is unavailable or not yet unlocked.

import { setPref } from '@/core/prefs';
import {
  FX_VOLUME_PREF,
  audioRunning,
  audioSupported,
  ensureEngine,
  sfxVolume,
  soundEnabled,
  unlockAudio,
} from './audio';
import { SFX_NAMES, SFX_RECIPES, buildNoise, buildTone, type NoiseOptions, type SfxName, type SynthTarget, type ToneOptions } from './synth';

export interface SfxOptions {
  /** Loudness multiplier, 0..1.5. Default 1. */
  volume?: number;
  /**
   * Pitch multiplier: 1 = as designed, 2 = an octave up, 0.5 = an octave down (clamped to 0.25..4).
   * For musical steps use `semitones(n)`: `sfx.play('combo', { pitch: semitones(chain * 2) })`.
   */
  pitch?: number;
  /** Start this many seconds from now. Default 0. */
  delay?: number;
}

/** Pitch multiplier for a number of semitones: `semitones(12) === 2`. */
export function semitones(n: number): number {
  return Math.pow(2, n / 12);
}

/** Most sounds that may overlap; beyond this the oldest is faded out to make room. */
export const MAX_VOICES = 10;
/** The same preset is not restarted more often than this (seconds) — repeats would only phase. */
const SAME_NAME_GAP = 0.028;

interface ActiveVoice {
  gain: GainNode;
  key: string;
  start: number;
  end: number;
  timer: ReturnType<typeof setTimeout>;
}

const active: ActiveVoice[] = [];

function finite(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? v : fallback;
}

function dispose(v: ActiveVoice): void {
  clearTimeout(v.timer);
  try {
    v.gain.disconnect();
  } catch {
    /* already gone */
  }
}

/** Open a voice on the live context: returns where the recipe should write, or null to skip. */
function openVoice(key: string, length: number, volume: number, delay: number): { target: Omit<SynthTarget, 'pitch'>; commit: () => void } | null {
  if (!soundEnabled()) return null;
  const engine = ensureEngine();
  if (!engine) return null;
  const { ctx } = engine;
  if (ctx.state !== 'running') {
    // Not unlocked yet (or interrupted). Do not queue: queued sounds would all burst out at once
    // when the context wakes. Nudge it instead — this works when we are inside a gesture.
    void unlockAudio();
    return null;
  }
  const now = ctx.currentTime;
  const t0 = now + Math.max(0, delay) + 0.004;

  // Forget finished voices; skip rapid duplicates; steal the oldest when full.
  for (let i = active.length - 1; i >= 0; i--) {
    if (active[i]!.end <= now) {
      dispose(active[i]!);
      active.splice(i, 1);
    }
  }
  for (const v of active) {
    if (v.key === key && Math.abs(v.start - t0) < SAME_NAME_GAP) return null;
  }
  while (active.length >= MAX_VOICES) {
    const oldest = active.shift()!;
    try {
      oldest.gain.gain.cancelScheduledValues(now);
      oldest.gain.gain.setTargetAtTime(0, now, 0.012);
    } catch {
      /* ignore */
    }
    clearTimeout(oldest.timer);
    setTimeout(() => dispose(oldest), 90);
  }

  const gain = ctx.createGain();
  gain.gain.value = Math.min(Math.max(volume, 0), 1.5);
  gain.connect(engine.sfxBus);
  return {
    target: { ctx, out: gain, t0 },
    commit() {
      const end = t0 + length;
      const voice: ActiveVoice = {
        gain,
        key,
        start: t0,
        end,
        timer: setTimeout(
          () => {
            const i = active.indexOf(voice);
            if (i >= 0) active.splice(i, 1);
            dispose(voice);
          },
          (end - now + 0.12) * 1000,
        ),
      };
      active.push(voice);
    },
  };
}

function play(name: SfxName, options: SfxOptions = {}): void {
  try {
    const recipe = SFX_RECIPES[name];
    if (!recipe) return;
    const opened = openVoice(name, recipe.length, finite(options.volume, 1), finite(options.delay, 0));
    if (!opened) return;
    const pitch = Math.min(4, Math.max(0.25, finite(options.pitch, 1)));
    try {
      recipe.build({ ...opened.target, pitch });
    } finally {
      opened.commit();
    }
  } catch {
    /* sound must never break the app */
  }
}

function tone(freq: number, seconds: number, options: ToneOptions = {}): void {
  try {
    if (!Number.isFinite(freq) || !Number.isFinite(seconds) || seconds <= 0) return;
    const length = Math.min(Math.max(0.02, seconds), 4) + 0.05;
    const opened = openVoice(`tone:${Math.round(freq)}`, length, 1, finite(options.delay, 0));
    if (!opened) return;
    try {
      buildTone({ ...opened.target, pitch: 1 }, freq, seconds, options);
    } finally {
      opened.commit();
    }
  } catch {
    /* sound must never break the app */
  }
}

function noise(centreHz: number, seconds: number, options: NoiseOptions = {}): void {
  try {
    if (!Number.isFinite(centreHz) || !Number.isFinite(seconds) || seconds <= 0) return;
    const length = Math.min(Math.max(0.02, seconds), 4) + 0.05;
    const opened = openVoice(`noise:${Math.round(centreHz)}`, length, 1, finite(options.delay, 0));
    if (!opened) return;
    try {
      buildNoise({ ...opened.target, pitch: 1 }, centreHz, seconds, options);
    } finally {
      opened.commit();
    }
  } catch {
    /* sound must never break the app */
  }
}

type OfflineCtor = new (channels: number, length: number, sampleRate: number) => OfflineAudioContext;

function offlineCtor(): OfflineCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { OfflineAudioContext?: OfflineCtor; webkitOfflineAudioContext?: OfflineCtor };
  return w.OfflineAudioContext ?? w.webkitOfflineAudioContext ?? null;
}

/**
 * Render a preset to an AudioBuffer without playing it (mono, 44.1 kHz) — ignores the sound
 * preference and needs no user gesture. For tests, level meters and waveform previews. Resolves
 * null where OfflineAudioContext is unavailable.
 */
async function render(name: SfxName, options: Pick<SfxOptions, 'pitch' | 'volume'> = {}): Promise<AudioBuffer | null> {
  const Ctor = offlineCtor();
  const recipe = SFX_RECIPES[name];
  if (!Ctor || !recipe) return null;
  try {
    const sampleRate = 44100;
    const ctx = new Ctor(1, Math.ceil((recipe.length + 0.1) * sampleRate), sampleRate);
    const gain = ctx.createGain();
    gain.gain.value = Math.min(Math.max(finite(options.volume, 1), 0), 1.5);
    gain.connect(ctx.destination);
    recipe.build({ ctx, out: gain, t0: 0.005, pitch: Math.min(4, Math.max(0.25, finite(options.pitch, 1))) });
    return await ctx.startRendering();
  } catch {
    return null;
  }
}

export const sfx = {
  /** Play a named sound effect. No-op when sound is off, unavailable or not unlocked yet. */
  play,
  /** Play a custom synthesized blip: `sfx.tone(440, 0.15)`, `sfx.tone(300, 0.2, { slideTo: 600 })`. */
  tone,
  /** Play a short band of noise (breath, surf, a brush): `sfx.noise(900, 0.25, { q: 0.8 })`. */
  noise,
  /**
   * Wake the audio system from a user gesture. Happens automatically on the first tap or key
   * press anywhere; call it yourself only to know the outcome. Resolves true when sound can play.
   */
  unlock: unlockAudio,
  /** Every preset name. */
  names: SFX_NAMES,
  /** Is the sound preference on? */
  get enabled(): boolean {
    return soundEnabled();
  },
  /** Can a sound be heard right now (supported, enabled, unlocked)? */
  get ready(): boolean {
    return soundEnabled() && audioRunning();
  },
  /** Does this device have WebAudio at all? */
  get supported(): boolean {
    return audioSupported();
  },
  /** Master effects volume 0..1, remembered on this device. */
  get volume(): number {
    return sfxVolume();
  },
  set volume(value: number) {
    setPref(FX_VOLUME_PREF, Math.min(1, Math.max(0, finite(value, 1))));
  },
  /** How many effect voices are sounding (for diagnostics). */
  get voices(): number {
    return active.length;
  },
  /** Length of a preset in seconds. */
  duration(name: SfxName): number {
    return SFX_RECIPES[name]?.length ?? 0;
  },
  render,
};

export type { NoiseOptions, SfxName, ToneOptions };
