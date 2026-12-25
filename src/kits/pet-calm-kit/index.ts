// Calm Kit: the quiet machinery under every slow moment in the Cove.
// Public entry. Everything a feature may use is exported here; nothing else in this folder is public.
// See README.md for the API with examples.

export type {
  MemberId,
  ServerTime,
  BreathPatternId,
  BreathPhaseKind,
  BreathBasis,
  BreathIntent,
  BreathPhase,
  BreathPattern,
  PaceOpts,
  BreathFrame,
  BreathPlan,
  BreathCues,
  BreathSummary,
  BreathPacerProps,
  SessionRecord,
  SessionSummary,
  UseSessionOpts,
  SessionHandle,
  SessionCheckpoint,
  SoundscapeId,
  SoundscapeDef,
  SoundStatus,
  SoundscapeHandle,
  SoundscapeBarProps,
  CalmCueKind,
  StepSegment,
  StepCardProps,
  StepDef,
  DeckSummary,
  SafetyKind,
  StepDeckProps,
  BreathPrefs,
  SoundPrefs,
  StepPrefs,
} from './types';

// ---- breath -------------------------------------------------------------------------------------
export { PATTERNS, DEFAULT_PATTERN_ID, BREATH_LENGTHS, getPattern, patternsFor, lengthsFor } from './breath/patterns';
export { effectivePhases, cycleMs, breathClock, planBreath } from './breath/clock';
export { BASIS_LABEL, BASIS_LEGEND, PHASE_WORDS, CLOSING_LINES, closingLine } from './copy';
export { BreathPacer } from './breath/BreathPacer';
export { BasisChip } from './breath/BasisChip';

// ---- sessions -----------------------------------------------------------------------------------
export {
  startRecord,
  pauseRecord,
  resumeRecord,
  stopRecord,
  recordElapsedMs,
  summarise,
  toCare,
} from './session/math';
export { useSession } from './session/useSession';
export { takeLeftover } from './session/checkpoint';
export { useWakeLock } from './session/useWakeLock';

// ---- sound --------------------------------------------------------------------------------------
export { SOUNDSCAPES, STOP_AFTER_OPTIONS } from './sound/defs';
export { useSoundscape } from './sound/useSoundscape';
export { SoundscapeBar } from './sound/SoundscapeBar';

// ---- guided steps, safety, cues, prefs ---------------------------------------------------------
export { calmCue } from './cue';
export { StepCard } from './steps/StepCard';
export { StepDeck } from './steps/StepDeck';
export { SafetyNote } from './SafetyNote';
export { useBreathPrefs } from './prefs';

// ---- dev aid ------------------------------------------------------------------------------------
/** Lazy-loads the gallery of every component in this kit (`Demo.tsx`). */
export const loadCalmKitDemo = () => import('./Demo');
