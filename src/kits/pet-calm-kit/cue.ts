// One-shot calm cues: a soft chime and a small buzz. Rising means in and falling means out; one buzz means
// in and two mean out, so each channel can be read alone with eyes closed. Everything goes through
// `@/core/fx`, which honours the device's sound and haptics preferences.
import { haptics, sfx } from '@/core/fx';
import { readBreathPrefs } from './prefs';
import type { CalmCueKind } from './types';

export interface CueTone {
  freq: number;
  seconds: number;
  /** Seconds after the cue starts. */
  delay: number;
  /** Multiplier on the cue volume. */
  level: number;
}

export type CueHaptic = 'tap' | 'light' | 'light-twice' | 'success';

export const G4 = 392;
export const A4 = 440;
export const C5 = 523.25;
export const E5 = 659.25;
export const A5 = 880;

/** The whole cue table (spec 4.7), as data so it can be tested and shown in the demo. */
export const CUE_TABLE: Record<CalmCueKind, { tones: CueTone[]; haptic: CueHaptic }> = {
  in: {
    tones: [
      { freq: G4, seconds: 0.18, delay: 0, level: 1 },
      { freq: C5, seconds: 0.35, delay: 0.18, level: 1 },
    ],
    haptic: 'light',
  },
  'top-up': { tones: [{ freq: E5, seconds: 0.15, delay: 0, level: 1 }], haptic: 'tap' },
  out: {
    tones: [
      { freq: C5, seconds: 0.2, delay: 0, level: 1 },
      { freq: G4, seconds: 0.5, delay: 0.2, level: 1 },
    ],
    haptic: 'light-twice',
  },
  hold: { tones: [{ freq: A4, seconds: 0.12, delay: 0, level: 0.5 }], haptic: 'tap' },
  tick: { tones: [{ freq: A5, seconds: 0.04, delay: 0, level: 0.3 }], haptic: 'tap' },
  done: {
    tones: [
      { freq: G4, seconds: 0.25, delay: 0, level: 1 },
      { freq: C5, seconds: 0.25, delay: 0.18, level: 1 },
      { freq: E5, seconds: 0.25, delay: 0.36, level: 1 },
    ],
    haptic: 'success',
  },
};

/** Gap between the two buzzes of an out-breath, in ms. */
export const OUT_BUZZ_GAP_MS = 140;

function clampVolume(v: number): number {
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 0.5;
}

/**
 * Play one calm cue. `opts.sound === false` or `opts.haptics === false` silences that channel; `volume`
 * defaults to the device's cue volume (0.5). Never throws.
 */
export function calmCue(kind: CalmCueKind, opts?: { sound?: boolean; haptics?: boolean; volume?: number }): void {
  const cue = CUE_TABLE[kind];
  if (!cue) return;
  if (opts?.sound !== false) {
    const volume = clampVolume(opts?.volume ?? readBreathPrefs().cueVolume);
    if (volume > 0) {
      for (const t of cue.tones) {
        // Soft sine with a 10 ms fade-in, so a cue never clicks.
        sfx.tone(t.freq, t.seconds, { type: 'sine', volume: volume * t.level, attack: 0.01, delay: t.delay });
      }
    }
  }
  if (opts?.haptics !== false) {
    if (cue.haptic === 'tap') haptics.tap();
    else if (cue.haptic === 'light') haptics.light();
    else if (cue.haptic === 'success') haptics.success();
    else {
      haptics.light();
      setTimeout(() => haptics.light(), OUT_BUZZ_GAP_MS);
    }
  }
}
