// @/core/fx — juice: synthesized sound, haptics, celebrations, floating text, motion helpers.
// Everything honours the device preferences in @/core/prefs and is a safe no-op where a capability
// is missing. Reference: docs/api/fx.md

export { sfx, semitones, MAX_VOICES } from './sfx';
export type { SfxOptions } from './sfx';
export { SFX_NAMES } from './synth';
export type { NoiseOptions, SfxName, ToneOptions } from './synth';
export { audioContext, musicBus } from './audio';
export { music } from './music';
export type { MusicMood, MusicOptions } from './music';
export { haptics, HAPTIC_PATTERNS } from './haptics';
export type { HapticName } from './haptics';
export { celebrate, clearCelebrations } from './celebrate';
export type { CelebrateKind, CelebrateOptions, CelebrateHandle } from './celebrate';
export { floatText } from './floatText';
export type { FloatTextOptions, FloatTarget } from './floatText';
export { useReducedMotion, prefersReducedMotion, shake, pulse } from './motion';
export type { ShakeOptions, PulseOptions } from './motion';
