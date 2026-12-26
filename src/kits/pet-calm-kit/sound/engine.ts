// The soundscape engine: one soundscape at a time on the app's shared audio context, held in a module-level store
// so every `useSoundscape()` caller sees the same state. All sound is synthesized; no file is ever fetched.
import { audioContext, music, musicBus } from '@/core/fx';
import { rng } from '@/core/gamekit';
import { PREF, getPref, setPref, subscribePref } from '@/core/prefs';
import { now } from '@/core/sdk';
import { DEFAULT_SOUND_PREFS, PREF_KEYS, normaliseSoundPrefs } from '../prefs';
import type { SoundPrefs, SoundStatus, SoundscapeDef, SoundscapeId } from '../types';
import { BUILT_IDS, getSoundscape } from './defs';
import {
  CROSS_FADE_OUT_SEC,
  FADE_IN_SEC,
  FADE_OUT_SEC,
  LINGER_MS,
  MUSIC_BUS_MAKEUP,
  clamp01,
  layerNodeGain,
  masterGain,
  remainingSecFor,
  stopGain,
} from './gain';
import { createNoiseBank, createScheduler, type NoiseBank, type Scheduler } from './noise';
import { createScapeKit, type ScapeBuild } from './scapes/common';
import { buildDrizzle } from './scapes/drizzle';
import { buildSwell } from './scapes/swell';

const RECIPES: Partial<Record<SoundscapeId, ScapeBuild>> = { swell: buildSwell, drizzle: buildDrizzle };

export interface EngineState {
  status: SoundStatus;
  playing?: SoundscapeId;
  volume: number;
  /** What is in force now: the standing choice, or the length this one sound was started with. */
  stopAfterSec: number | null;
  stopAt?: number;
  remainingSec?: number;
  layers: Record<string, number>;
}

interface Voice {
  id: SoundscapeId;
  out: GainNode;
  layerNodes: Record<string, GainNode>;
  sched: Scheduler;
  dispose(): void;
}

// ---- prefs --------------------------------------------------------------------------------------

export function readSoundPrefs(): SoundPrefs {
  return normaliseSoundPrefs(getPref<unknown>(PREF_KEYS.sound, DEFAULT_SOUND_PREFS), BUILT_IDS);
}

export function writeSoundPrefs(patch: Partial<SoundPrefs>): void {
  setPref(PREF_KEYS.sound, { ...readSoundPrefs(), ...patch });
}

/** Ambience needs the music switch and the master sound switch: "sound off" always means a silent phone. */
export function ambienceAllowed(): boolean {
  return getPref<boolean>(PREF.music, true) !== false && getPref<boolean>(PREF.sound, true) !== false;
}

function layerGainsFor(def: SoundscapeDef, prefs: SoundPrefs): Record<string, number> {
  const stored = prefs.layers[def.id] ?? {};
  const gains: Record<string, number> = {};
  for (const layer of def.layers) gains[layer.id] = clamp01(stored[layer.id] ?? layer.gain);
  return gains;
}

// ---- store --------------------------------------------------------------------------------------

let state: EngineState = { status: 'idle', volume: DEFAULT_SOUND_PREFS.volume, stopAfterSec: DEFAULT_SOUND_PREFS.stopAfterSec, layers: {} };
/** The choice for the next sound: the saved one, unless a screen asked for another without saving it. */
let standingStopAfter: number | null = DEFAULT_SOUND_PREFS.stopAfterSec;
let booted = false;
const listeners = new Set<() => void>();

function set(patch: Partial<EngineState>): void {
  state = { ...state, ...patch };
  listeners.forEach((fn) => fn());
}

function boot(): void {
  if (booted) return;
  booted = true;
  const prefs = readSoundPrefs();
  standingStopAfter = prefs.stopAfterSec;
  state = { ...state, volume: prefs.volume, stopAfterSec: prefs.stopAfterSec, status: ambienceAllowed() ? 'idle' : 'muted' };
  const onSwitch = () => {
    if (!ambienceAllowed()) {
      hardStop();
      set({ status: 'muted' });
    } else if (state.status === 'muted') {
      set({ status: 'idle' });
    }
  };
  subscribePref(PREF.music, onSwitch);
  subscribePref(PREF.sound, onSwitch);
  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibility);
    window.addEventListener('pageshow', onVisibility);
  }
}

export function subscribe(fn: () => void): () => void {
  boot();
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

export function getState(): EngineState {
  boot();
  return state;
}

// ---- audio graph --------------------------------------------------------------------------------

let ctx: AudioContext | null = null;
let master: GainNode | null = null;
let analyser: AnalyserNode | null = null;
let bank: NoiseBank | null = null;
let current: Voice | null = null;
const fading = new Set<Voice>();
let tickTimer: ReturnType<typeof setInterval> | null = null;
let statusTimer: ReturnType<typeof setTimeout> | null = null;
let stopTimer: ReturnType<typeof setTimeout> | null = null;
let seedRng: ReturnType<typeof rng> | null = null;

/**
 * Our own chain (master, compressor, make-up gain) on the app's shared context, built on the first play. The
 * music bus it ends in closes by itself when sound or music is switched off. The context belongs to
 * `@/core/fx`, which sleeps and wakes it with the page: this file resumes it from a tap but never suspends it.
 */
function ensureContext(): AudioContext | null {
  if (ctx) return ctx;
  const c = audioContext();
  const bus = musicBus();
  if (!c || !bus) return null;
  try {
    const makeUp = c.createGain();
    makeUp.gain.value = MUSIC_BUS_MAKEUP;
    makeUp.connect(bus);
    const comp = c.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.ratio.value = 3;
    comp.knee.value = 12;
    comp.attack.value = 0.02;
    comp.release.value = 0.3;
    comp.connect(makeUp);
    const m = c.createGain();
    m.gain.value = 0;
    m.connect(comp);
    const a = c.createAnalyser();
    a.fftSize = 1024;
    m.connect(a);
    seedRng = rng(now());
    const bankRand = seedRng.fork('noise');
    bank = createNoiseBank(c, () => bankRand.next());
    c.addEventListener('statechange', onContextState);
    ctx = c;
    master = m;
    analyser = a;
    return c;
  } catch {
    return null;
  }
}

function onContextState(): void {
  if (!ctx || !current) return;
  if (ctx.state === 'running') {
    if (state.status === 'blocked') set({ status: 'playing' });
  } else if (document.visibilityState !== 'hidden' && (state.status === 'playing' || state.status === 'starting')) {
    // A phone call or another app took the audio: say so, the next tap brings it back.
    set({ status: 'blocked' });
  }
}

function applyMaster(timeConstant = 0.08): void {
  if (!ctx || !master) return;
  const target = masterGain(state.volume) * stopGain(now(), state.stopAt);
  try {
    master.gain.setTargetAtTime(target, ctx.currentTime, timeConstant);
  } catch {
    /* closed context */
  }
}

function buildVoice(def: SoundscapeDef, fadeSec: number, gains: Record<string, number>): Voice | null {
  const build = RECIPES[def.id];
  if (!ctx || !master || !bank || !seedRng || !build) return null;
  const t = ctx.currentTime;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, t);
  out.gain.linearRampToValueAtTime(1, t + Math.max(0.05, fadeSec));
  out.connect(master);
  const layerNodes: Record<string, GainNode> = {};
  for (const layer of def.layers) {
    const g = ctx.createGain();
    g.gain.value = layerNodeGain(gains[layer.id] ?? layer.gain);
    g.connect(out);
    layerNodes[layer.id] = g;
  }
  const voiceRng = seedRng.fork(`${def.id}:${t}`);
  const schedRand = voiceRng.fork('sched');
  const sched = createScheduler(ctx, () => schedRand.next());
  const { kit, dispose } = createScapeKit(ctx, bank, sched, layerNodes, (label) => {
    const r = voiceRng.fork(label);
    return () => r.next();
  });
  try {
    build(kit);
  } catch {
    dispose();
    out.disconnect();
    return null;
  }
  sched.setRunning(typeof document === 'undefined' || document.visibilityState !== 'hidden');
  return {
    id: def.id,
    out,
    layerNodes,
    sched,
    dispose() {
      sched.stop();
      dispose();
      for (const g of Object.values(layerNodes)) g.disconnect();
      out.disconnect();
    },
  };
}

function fadeOutVoice(voice: Voice, fadeSec: number): void {
  if (!ctx) return;
  const t = ctx.currentTime;
  const seconds = Math.max(0.05, fadeSec);
  try {
    voice.out.gain.cancelScheduledValues(t);
    voice.out.gain.setValueAtTime(voice.out.gain.value, t);
    voice.out.gain.linearRampToValueAtTime(0, t + seconds);
  } catch {
    /* closed context */
  }
  fading.add(voice);
  setTimeout(
    () => {
      fading.delete(voice);
      voice.dispose();
    },
    seconds * 1000 + 80,
  );
}

function startTicking(): void {
  if (tickTimer !== null) return;
  tickTimer = setInterval(tick, 1000);
}

function stopTicking(): void {
  if (tickTimer !== null) clearInterval(tickTimer);
  tickTimer = null;
}

/** The 1 s check: drives the stop-after envelope and ends the soundscape when its time is up. */
function tick(): void {
  if (!current) {
    stopTicking();
    return;
  }
  if (state.stopAt === undefined) return;
  const t = now();
  if (t >= state.stopAt) {
    hardStop();
    return;
  }
  applyMaster(0.4);
  const remainingSec = remainingSecFor(t, state.stopAt);
  if (remainingSec !== state.remainingSec) set({ remainingSec });
}

function onVisibility(): void {
  if (!ctx) return;
  const hidden = document.visibilityState === 'hidden';
  current?.sched.setRunning(!hidden);
  if (hidden || !current) return;
  // Back on screen: wake the context (phones suspend web audio in the background) and catch up.
  void ctx.resume().catch(() => undefined);
  tick();
}

function clearTimers(): void {
  if (statusTimer !== null) clearTimeout(statusTimer);
  if (stopTimer !== null) clearTimeout(stopTimer);
  statusTimer = null;
  stopTimer = null;
}

function restingStatus(): SoundStatus {
  return ambienceAllowed() ? 'idle' : 'muted';
}

/** Stop at once: no fade. Used when the stop-after time has passed or sound was switched off. */
function hardStop(): void {
  clearTimers();
  stopTicking();
  const voice = current;
  current = null;
  if (voice) fadeOutVoice(voice, 0.15);
  if (state.playing !== undefined || state.status !== restingStatus()) {
    set({ status: restingStatus(), playing: undefined, stopAfterSec: standingStopAfter, stopAt: undefined, remainingSec: undefined, layers: {} });
  }
}

// ---- public actions -----------------------------------------------------------------------------

export function play(
  id: SoundscapeId,
  opts: { volume?: number; fadeSec?: number; stopAfterSec?: number | null } = {},
): void {
  boot();
  const def = getSoundscape(id);
  if (!def) return;
  if (!ambienceAllowed()) {
    set({ status: 'muted' });
    return;
  }
  const c = ensureContext();
  if (!c) {
    set({ status: 'blocked' });
    return;
  }
  // The app's music loop and an ambience never play over each other.
  if (music.wanted) music.stop(CROSS_FADE_OUT_SEC);
  const prefs = readSoundPrefs();
  const volume = clamp01(opts.volume ?? state.volume);
  const stopAfterSec = opts.stopAfterSec === undefined ? state.stopAfterSec : opts.stopAfterSec;
  const stopAt = stopAfterSec === null ? undefined : now() + Math.max(1, stopAfterSec) * 1000;

  // Must run inside the tap that called us: this is what unlocks audio on phones.
  const resumed = c.state === 'running' ? Promise.resolve() : c.resume();
  const check = () => {
    if (!ctx || current?.id !== id) return;
    if (ctx.state !== 'running') set({ status: 'blocked' });
    else if (state.status === 'blocked') set({ status: 'playing' });
  };
  void resumed.then(check, check);

  const same = current?.id === id && state.status !== 'fading';
  if (!same) {
    clearTimers();
    if (current) fadeOutVoice(current, CROSS_FADE_OUT_SEC);
    const gains = layerGainsFor(def, prefs);
    const fadeSec = opts.fadeSec ?? FADE_IN_SEC;
    current = buildVoice(def, fadeSec, gains);
    if (!current) {
      set({ status: 'blocked', playing: undefined });
      return;
    }
    set({ status: 'starting', playing: id, volume, stopAfterSec, stopAt, remainingSec: remainingSecFor(now(), stopAt), layers: gains });
    statusTimer = setTimeout(() => {
      statusTimer = null;
      if (current?.id === id && state.status === 'starting') set({ status: ctx?.state === 'running' ? 'playing' : 'blocked' });
    }, fadeSec * 1000);
  } else {
    const patch: Partial<EngineState> = { volume };
    if (opts.stopAfterSec !== undefined) {
      patch.stopAfterSec = stopAfterSec;
      patch.stopAt = stopAt;
      patch.remainingSec = remainingSecFor(now(), stopAt);
    }
    set(patch);
  }
  if (opts.volume !== undefined || prefs.lastId !== id) writeSoundPrefs({ lastId: id, volume });
  applyMaster();
  startTicking();
}

export function setVolume(v: number): void {
  boot();
  const volume = clamp01(v);
  writeSoundPrefs({ volume });
  set({ volume });
  applyMaster();
}

export function setLayer(layerId: string, gainValue: number): void {
  boot();
  const id = state.playing;
  const voice = current;
  if (!id || !voice || !(layerId in voice.layerNodes) || !ctx) return;
  const value = clamp01(gainValue);
  const prefs = readSoundPrefs();
  writeSoundPrefs({ layers: { ...prefs.layers, [id]: { ...(prefs.layers[id] ?? {}), [layerId]: value } } });
  try {
    voice.layerNodes[layerId].gain.setTargetAtTime(layerNodeGain(value), ctx.currentTime, 0.08);
  } catch {
    /* closed context */
  }
  set({ layers: { ...state.layers, [layerId]: value } });
}

export function setStopAfter(sec: number | null, { remember = true }: { remember?: boolean } = {}): void {
  boot();
  standingStopAfter = sec;
  if (remember) writeSoundPrefs({ stopAfterSec: sec });
  if (!current) {
    set({ stopAfterSec: sec });
    return;
  }
  const stopAt = sec === null ? undefined : now() + Math.max(1, sec) * 1000;
  set({ stopAfterSec: sec, stopAt, remainingSec: remainingSecFor(now(), stopAt) });
  applyMaster();
}

export function stop(fadeSec: number = FADE_OUT_SEC): void {
  boot();
  const voice = current;
  if (!voice) {
    if (state.status !== 'muted' && state.status !== 'idle' && state.status !== 'fading') set({ status: restingStatus() });
    return;
  }
  clearTimers();
  current = null;
  set({ status: 'fading', stopAfterSec: standingStopAfter });
  fadeOutVoice(voice, fadeSec);
  stopTimer = setTimeout(
    () => {
      stopTimer = null;
      if (!current) {
        stopTicking();
        set({ status: restingStatus(), playing: undefined, stopAt: undefined, remainingSec: undefined, layers: {} });
      }
    },
    Math.max(0.05, fadeSec) * 1000 + 100,
  );
}

// ---- lifetime -----------------------------------------------------------------------------------

let holders = 0;
let lingerTimer: ReturnType<typeof setTimeout> | null = null;

/**
 * Called by every mounted soundscape control. When the last one has been gone for 1500 ms the engine fades
 * out over 2 s, so sound carries across screens that each mount a control and never plays on one without.
 */
export function retain(): () => void {
  boot();
  holders += 1;
  if (lingerTimer !== null) clearTimeout(lingerTimer);
  lingerTimer = null;
  let released = false;
  return () => {
    if (released) return;
    released = true;
    holders -= 1;
    if (holders > 0) return;
    if (lingerTimer !== null) clearTimeout(lingerTimer);
    lingerTimer = setTimeout(() => {
      lingerTimer = null;
      if (holders > 0) return;
      // A value set for a while belongs to the screens that are gone now.
      standingStopAfter = readSoundPrefs().stopAfterSec;
      if (current || state.status === 'blocked') stop(CROSS_FADE_OUT_SEC);
      if (state.stopAfterSec !== standingStopAfter) set({ stopAfterSec: standingStopAfter });
    }, LINGER_MS);
  };
}

// ---- diagnostics (demo and tests only) ----------------------------------------------------------

let levelBuffer: Float32Array<ArrayBuffer> | null = null;

/** RMS level after the master gain, 0..1. For the demo's meter; not part of the public API. */
export function engineLevel(): number {
  if (!analyser) return 0;
  if (!levelBuffer || levelBuffer.length !== analyser.fftSize) levelBuffer = new Float32Array(analyser.fftSize);
  analyser.getFloatTimeDomainData(levelBuffer);
  let sum = 0;
  for (let i = 0; i < levelBuffer.length; i++) sum += levelBuffer[i] * levelBuffer[i];
  return Math.sqrt(sum / levelBuffer.length);
}

export function engineDebug(): { contextState: string; holders: number; fading: number; halvings: number } {
  return {
    contextState: ctx?.state ?? 'none',
    holders,
    fading: fading.size,
    halvings: current?.sched.halvings ?? 0,
  };
}
