// The shared audio engine: one lazily created AudioContext, a sound-effects bus with a master gain
// and a soft limiter, and a separate quiet music bus. Nothing here ever throws — on a device or in
// an environment without WebAudio every call is a silent no-op.
//
// Browsers only let audio start from a user gesture. This module arms one-time listeners for the
// first tap / key press and resumes the context then; `unlockAudio()` can also be called directly
// from a gesture handler.

import { PREF, getPref, subscribePref } from '@/core/prefs';

export interface AudioEngine {
  ctx: AudioContext;
  /** Sound effects connect here (master gain → limiter → speakers). */
  sfxBus: GainNode;
  /** Music connects here (its own gain, straight to the speakers so effects never duck it). */
  musicBus: GainNode;
}

/** Device-local volume preferences (0..1), on top of the on/off switches. */
export const FX_VOLUME_PREF = 'fx.volume';
export const FX_MUSIC_VOLUME_PREF = 'fx.musicVolume';

const SFX_BASE_GAIN = 0.9;
const MUSIC_BASE_GAIN = 0.5;

let engine: AudioEngine | null = null;
let unavailable = false;
let armed = false;
const stateListeners = new Set<() => void>();

export function soundEnabled(): boolean {
  return getPref<boolean>(PREF.sound, true) !== false;
}

/** Music needs its own switch AND the master sound switch: "sound off" always means a silent phone. */
export function musicEnabled(): boolean {
  return soundEnabled() && getPref<boolean>(PREF.music, true) !== false;
}

function clamp01(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}

export function sfxVolume(): number {
  return clamp01(getPref<number>(FX_VOLUME_PREF, 1), 1);
}

export function musicVolume(): number {
  return clamp01(getPref<number>(FX_MUSIC_VOLUME_PREF, 1), 1);
}

/** The music bus is closed whenever music is not allowed, whoever is feeding it. */
function musicLevel(): number {
  return musicEnabled() ? MUSIC_BASE_GAIN * musicVolume() : 0;
}

type AudioContextCtor = new (options?: AudioContextOptions) => AudioContext;

function contextCtor(): AudioContextCtor | null {
  if (typeof window === 'undefined') return null;
  const w = window as unknown as { AudioContext?: AudioContextCtor; webkitAudioContext?: AudioContextCtor };
  return w.AudioContext ?? w.webkitAudioContext ?? null;
}

/** Is WebAudio present at all? (Does not create a context.) */
export function audioSupported(): boolean {
  return !unavailable && contextCtor() !== null;
}

/** The engine if it already exists — never creates one. */
export function currentEngine(): AudioEngine | null {
  return engine;
}

function applyVolumes(): void {
  if (!engine) return;
  const t = engine.ctx.currentTime;
  try {
    engine.sfxBus.gain.setTargetAtTime(SFX_BASE_GAIN * sfxVolume(), t, 0.02);
    engine.musicBus.gain.setTargetAtTime(musicLevel(), t, 0.05);
  } catch {
    /* a closed context: nothing to adjust */
  }
}

/** Create the context on first use. Returns null when audio is unavailable. */
export function ensureEngine(): AudioEngine | null {
  if (engine || unavailable) return engine;
  const Ctor = contextCtor();
  if (!Ctor) {
    unavailable = true;
    return null;
  }
  try {
    let ctx: AudioContext;
    try {
      ctx = new Ctor({ latencyHint: 'interactive' });
    } catch {
      ctx = new Ctor();
    }
    const limiter = ctx.createDynamicsCompressor();
    limiter.threshold.value = -12;
    limiter.knee.value = 10;
    limiter.ratio.value = 6;
    limiter.attack.value = 0.003;
    limiter.release.value = 0.16;
    limiter.connect(ctx.destination);
    const sfxBus = ctx.createGain();
    sfxBus.gain.value = SFX_BASE_GAIN * sfxVolume();
    sfxBus.connect(limiter);
    const musicBus = ctx.createGain();
    musicBus.gain.value = musicLevel();
    musicBus.connect(ctx.destination);
    engine = { ctx, sfxBus, musicBus };
    ctx.addEventListener?.('statechange', () => {
      // iOS interrupts audio for calls / Siri / backgrounding; a later gesture brings it back.
      if (ctx.state !== 'running') arm();
      stateListeners.forEach((fn) => fn());
    });
    if (ctx.state !== 'running') arm();
  } catch {
    unavailable = true;
    engine = null;
  }
  return engine;
}

/**
 * The app's one AudioContext, for sound that `sfx` and `music` cannot express (a soundscape running
 * for minutes). Call it from a tap: the context wakes on user gestures. Null where WebAudio is
 * missing. It is shared — never `suspend()` or `close()` it; stop and disconnect your own nodes.
 */
export function audioContext(): AudioContext | null {
  return ensureEngine()?.ctx ?? null;
}

/**
 * Where long-running sound connects: honours the sound and music switches and the music volume.
 * Belongs to `audioContext()`. Null where WebAudio is missing.
 */
export function musicBus(): AudioNode | null {
  return ensureEngine()?.musicBus ?? null;
}

/** Is the context created and actually producing sound? */
export function audioRunning(): boolean {
  return engine !== null && engine.ctx.state === 'running';
}

/** Notified whenever the context starts or stops running. Returns an unsubscribe function. */
export function onAudioState(fn: () => void): () => void {
  stateListeners.add(fn);
  return () => {
    stateListeners.delete(fn);
  };
}

/**
 * Resume audio. Call from a user gesture (tap, key press); resolves true when sound can play.
 * It creates the context only if sound or music is switched on, so a muted device never opens an
 * audio session. Safe to call any number of times, never rejects.
 */
export async function unlockAudio(): Promise<boolean> {
  try {
    if (!soundEnabled()) return false;
    const e = ensureEngine();
    if (!e) return false;
    if (typeof document !== 'undefined' && document.hidden) return false;
    if (e.ctx.state !== 'running') {
      await e.ctx.resume();
      // Some iOS versions only fully wake the output after a buffer has been started in the gesture.
      try {
        const src = e.ctx.createBufferSource();
        src.buffer = e.ctx.createBuffer(1, 1, e.ctx.sampleRate);
        src.connect(e.ctx.destination);
        src.start(0);
      } catch {
        /* the silent kick is optional */
      }
    }
    const running = e.ctx.state === 'running';
    if (running) disarm();
    return running;
  } catch {
    return false;
  }
}

const GESTURES = ['pointerdown', 'pointerup', 'touchend', 'keydown', 'click'] as const;

function onGesture(): void {
  void unlockAudio();
}

function arm(): void {
  if (armed || typeof window === 'undefined') return;
  armed = true;
  for (const type of GESTURES) window.addEventListener(type, onGesture, { capture: true, passive: true });
}

function disarm(): void {
  if (!armed || typeof window === 'undefined') return;
  armed = false;
  for (const type of GESTURES) window.removeEventListener(type, onGesture, { capture: true });
}

function onVisibility(): void {
  if (!engine) return;
  try {
    if (document.hidden) {
      // Silence and save battery in the background; game loops are paused there anyway.
      if (engine.ctx.state === 'running') void engine.ctx.suspend().catch(() => undefined);
    } else if (soundEnabled()) {
      void engine.ctx.resume().catch(() => undefined);
    }
  } catch {
    /* closed context */
  }
}

// Module start-up (browser only): wait for the first gesture, follow preference changes.
if (typeof window !== 'undefined' && typeof document !== 'undefined') {
  arm();
  document.addEventListener('visibilitychange', onVisibility);
  // Flipping a switch IS a user gesture, so this is a good moment to wake the context.
  subscribePref(PREF.sound, () => {
    applyVolumes();
    if (soundEnabled()) void unlockAudio();
    else if (engine && engine.ctx.state === 'running') void engine.ctx.suspend().catch(() => undefined);
    stateListeners.forEach((fn) => fn());
  });
  subscribePref(PREF.music, () => {
    applyVolumes();
    if (musicEnabled()) void unlockAudio();
    stateListeners.forEach((fn) => fn());
  });
  subscribePref(FX_VOLUME_PREF, applyVolumes);
  subscribePref(FX_MUSIC_VOLUME_PREF, applyVolumes);
}
