// Device-local preferences of the Calm Kit. Never synced, never visible to the partner.
// Everything the kit stores lives under `pet-calm-kit.*` in `@/core/prefs` (localStorage `oh.pref.pet-calm-kit.*`).
import { useCallback, useMemo } from 'react';
import { getPref, setPref, usePref } from '@/core/prefs';
import { DEFAULT_PATTERN_ID, isPatternId } from './breath/patterns';
import type { BreathCues, BreathPrefs, SoundPrefs, SoundscapeId, StepPrefs } from './types';

export const PREF_KEYS = {
  breath: 'pet-calm-kit.breath',
  sound: 'pet-calm-kit.sound',
  steps: 'pet-calm-kit.steps',
  checkpoint: (resumeKey: string) => `pet-calm-kit.cp.${resumeKey}`,
} as const;

export const DEFAULT_CUES: BreathCues = { sound: true, haptics: true, words: true };

export const DEFAULT_BREATH_PREFS: BreathPrefs = {
  patternId: DEFAULT_PATTERN_ID,
  seconds: 60,
  gentler: false,
  skipHolds: false,
  cues: DEFAULT_CUES,
  cueVolume: 0.5,
};

export const DEFAULT_SOUND_PREFS: SoundPrefs = {
  lastId: 'swell',
  volume: 0.6,
  stopAfterSec: 1800,
  layers: {},
  hintSeen: false,
};

export const DEFAULT_STEP_PREFS: StepPrefs = { altOn: false };

function clamp01(v: unknown, fallback: number): number {
  return typeof v === 'number' && Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : fallback;
}

function isRecord(v: unknown): v is Record<string, unknown> {
  return typeof v === 'object' && v !== null && !Array.isArray(v);
}

/** Stored prefs may be old, partial or hand-edited: unknown ids and odd values fall back to the defaults. */
export function normaliseBreathPrefs(raw: unknown): BreathPrefs {
  const d = DEFAULT_BREATH_PREFS;
  if (!isRecord(raw)) return d;
  const cues = isRecord(raw.cues) ? raw.cues : {};
  return {
    patternId: isPatternId(raw.patternId) ? raw.patternId : d.patternId,
    seconds: typeof raw.seconds === 'number' && raw.seconds > 0 && Number.isFinite(raw.seconds) ? raw.seconds : d.seconds,
    gentler: raw.gentler === true,
    skipHolds: raw.skipHolds === true,
    cues: {
      sound: cues.sound !== false,
      haptics: cues.haptics !== false,
      words: cues.words !== false,
    },
    cueVolume: clamp01(raw.cueVolume, d.cueVolume),
  };
}

export function normaliseSoundPrefs(raw: unknown, known: readonly SoundscapeId[]): SoundPrefs {
  const d = DEFAULT_SOUND_PREFS;
  if (!isRecord(raw)) return d;
  const layers: Record<string, Record<string, number>> = {};
  if (isRecord(raw.layers)) {
    for (const [scape, gains] of Object.entries(raw.layers)) {
      if (!isRecord(gains)) continue;
      const clean: Record<string, number> = {};
      for (const [layer, gain] of Object.entries(gains)) {
        if (typeof gain === 'number' && Number.isFinite(gain)) clean[layer] = Math.min(1, Math.max(0, gain));
      }
      layers[scape] = clean;
    }
  }
  const stop = raw.stopAfterSec;
  return {
    lastId: known.includes(raw.lastId as SoundscapeId) ? (raw.lastId as SoundscapeId) : d.lastId,
    volume: clamp01(raw.volume, d.volume),
    stopAfterSec: stop === null ? null : typeof stop === 'number' && stop > 0 && Number.isFinite(stop) ? stop : d.stopAfterSec,
    layers,
    hintSeen: raw.hintSeen === true,
  };
}

export function normaliseStepPrefs(raw: unknown): StepPrefs {
  return { altOn: isRecord(raw) && raw.altOn === true };
}

export function readBreathPrefs(): BreathPrefs {
  return normaliseBreathPrefs(getPref<unknown>(PREF_KEYS.breath, DEFAULT_BREATH_PREFS));
}

export function writeBreathPrefs(patch: Partial<BreathPrefs>): void {
  setPref(PREF_KEYS.breath, normaliseBreathPrefs({ ...readBreathPrefs(), ...patch }));
}

/** `const [prefs, setPrefs] = useBreathPrefs()`; the setter takes a shallow patch. */
export function useBreathPrefs(): [BreathPrefs, (patch: Partial<BreathPrefs>) => void] {
  const [raw] = usePref<unknown>(PREF_KEYS.breath, DEFAULT_BREATH_PREFS);
  const prefs = useMemo(() => normaliseBreathPrefs(raw), [raw]);
  const patch = useCallback((next: Partial<BreathPrefs>) => writeBreathPrefs(next), []);
  return [prefs, patch];
}

export function readStepPrefs(): StepPrefs {
  return normaliseStepPrefs(getPref<unknown>(PREF_KEYS.steps, DEFAULT_STEP_PREFS));
}

export function useStepPrefs(): [StepPrefs, (patch: Partial<StepPrefs>) => void] {
  const [raw] = usePref<unknown>(PREF_KEYS.steps, DEFAULT_STEP_PREFS);
  const prefs = useMemo(() => normaliseStepPrefs(raw), [raw]);
  const patch = useCallback(
    (next: Partial<StepPrefs>) => setPref(PREF_KEYS.steps, normaliseStepPrefs({ ...readStepPrefs(), ...next })),
    [],
  );
  return [prefs, patch];
}
