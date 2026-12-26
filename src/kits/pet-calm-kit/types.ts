// Every exported type of the Calm Kit. Plain data only: nothing here imports runtime code.
import type { ReactNode } from 'react';
import type { OtterFace, OtterPose } from '@/kits/pet-otter-kit';

/** A member id from the platform session (`useMe().id`). */
export type MemberId = string;
/** Epoch milliseconds from `now()` in `@/core/sdk`. */
export type ServerTime = number;

// ---- breath -------------------------------------------------------------------------------------

export type BreathPatternId = 'even-tide' | 'long-ebb' | 'four-corners' | 'lullaby-count' | 'double-sip';
/** `hold` = a pause with full lungs, `rest` = a pause with empty lungs. */
export type BreathPhaseKind = 'in' | 'top-up' | 'hold' | 'out' | 'rest';
export type BreathBasis = 'well-studied' | 'promising' | 'traditional';
export type BreathIntent = 'settle' | 'focus' | 'sleep' | 'lift';

export interface BreathPhase {
  kind: BreathPhaseKind;
  seconds: number;
}

export interface BreathPattern {
  id: BreathPatternId;
  name: string;
  blurb: string;
  phases: BreathPhase[];
  basis: BreathBasis;
  /** Shown in the UI together with the basis label, always. */
  basisNote: string;
  intents: BreathIntent[];
  /** The pattern ends itself after this many cycles (Lullaby Count: 4). */
  maxCycles?: number;
  /** Per-pattern overrides for `PHASE_WORDS`. */
  words?: Partial<Record<BreathPhaseKind, string>>;
}

export interface PaceOpts {
  gentler?: boolean;
  skipHolds?: boolean;
}

export interface BreathFrame {
  /** From `effectivePhases` (scaled seconds). */
  phase: BreathPhase;
  /** Index into `effectivePhases`. */
  index: number;
  /** 0..1 inside the phase; 0 at its first instant. */
  progress: number;
  /** 0-based. */
  cycle: number;
  /** 0..1, for animation. */
  lungs: number;
  phaseRemainingMs: number;
  /** True once `maxCycles` (or `opts.cycles`) is used up. */
  ended: boolean;
}

/** JSON-safe description of a breath session; consumers may store or send it. */
export interface BreathPlan {
  patternId: BreathPatternId;
  seconds: number;
  gentler: boolean;
  skipHolds: boolean;
  startAt?: ServerTime;
}

export interface BreathCues {
  sound: boolean;
  haptics: boolean;
  words: boolean;
}

export interface BreathSummary {
  /** Seconds actually breathed on this phone (lead-ins and pauses excluded). */
  seconds: number;
  /** Full cycles finished on this phone. */
  cycles: number;
  completed: boolean;
  /** `seconds >= countAfterSec`. */
  counted: boolean;
  /** For `logCare`: 0 when not counted, otherwise at least 1. */
  minutes: number;
  patternId: BreathPatternId;
  gentler: boolean;
  skipHolds: boolean;
  duet: boolean;
}

export interface BreathPacerProps {
  pattern: BreathPattern;
  /** Requested length; the real length comes from `planBreath`. */
  seconds: number;
  /** Initial pace; solo users may change it in the cue sheet. */
  gentler?: boolean;
  skipHolds?: boolean;
  /** Present = live duet: shared clock, no pause, pace locked. */
  startAt?: ServerTime;
  /** One or two member ids; default `[me]`. The first is drawn left. */
  otters?: MemberId[];
  /** Subset of `otters` drawn as a soft echo. */
  echo?: MemberId[];
  /** Controlled cue channels; omit to read and persist the local prefs. */
  cues?: BreathCues;
  onCuesChange?(next: BreathCues): void;
  onPaceChange?(next: Required<PaceOpts>): void;
  /** Default `'full'`. */
  controls?: 'full' | 'minimal' | 'none';
  /** Default true. */
  keepAwake?: boolean;
  /** Default 30. */
  countAfterSec?: number;
  /** Enables leftover recovery through `takeLeftover`. */
  resumeKey?: string;
  /** At most 4 calls a second. */
  onProgress?(f: BreathFrame & { elapsedSec: number }): void;
  /** Called exactly once. */
  onDone(summary: BreathSummary): void;
  className?: string;
}

// ---- sessions -----------------------------------------------------------------------------------

/** Plain data; all times are ms from `now()`. `plannedMs` 0 = open-ended. */
export interface SessionRecord {
  startedAt: number;
  plannedMs: number;
  pausedAt: number | null;
  pausedMs: number;
  stoppedAt: number | null;
}

export interface SessionSummary {
  elapsedSec: number;
  plannedSec: number;
  completed: boolean;
  counted: boolean;
  minutes: number;
  endedBy: 'finished' | 'stopped' | 'left' | 'recovered';
  startedAt: ServerTime;
  endedAt: ServerTime;
}

export interface UseSessionOpts {
  /** 0 = open-ended (listening, stopwatch). */
  plannedSec: number;
  /** Default 30. */
  countAfterSec?: number;
  /** Default false. */
  keepAwake?: boolean;
  /** Default `'continue'`. */
  whenHidden?: 'continue' | 'pause';
  resumeKey?: string;
  /** Once per whole second while running. */
  onTick?(elapsedSec: number): void;
  /** Exactly once per `start()`. */
  onFinish(summary: SessionSummary): void;
}

export interface SessionHandle {
  state: 'idle' | 'running' | 'paused' | 'done';
  elapsedSec: number;
  /** `null` when open-ended. */
  remainingSec: number | null;
  /** `null` when open-ended. */
  progress: number | null;
  /** Paused because the page was hidden. */
  autoPaused: boolean;
  /** Set when done. */
  summary?: SessionSummary;
  /** Live read for rAF-driven visuals. */
  elapsedMs(): number;
  start(): void;
  pause(): void;
  resume(): void;
  stop(): void;
}

export interface SessionCheckpoint {
  rec: SessionRecord;
  countAfterSec: number;
  lastAliveAt: number;
}

// ---- sound --------------------------------------------------------------------------------------

export type SoundscapeId = 'swell' | 'drizzle' | 'grotto' | 'fogbell' | 'reed-wind' | 'night-glimmer';

export interface SoundscapeDef {
  id: SoundscapeId;
  name: string;
  blurb: string;
  /** One emoji. */
  icon: string;
  /** Default gains 0..1. */
  layers: { id: string; name: string; gain: number }[];
}

export type SoundStatus = 'idle' | 'starting' | 'playing' | 'fading' | 'blocked' | 'muted';

export interface SoundscapeHandle {
  status: SoundStatus;
  playing?: SoundscapeId;
  /** 0..1 */
  volume: number;
  /** The stop-after choice in force, for this sound or for the next one; `null` = play until stopped. */
  stopAfterSec: number | null;
  stopAt?: ServerTime;
  remainingSec?: number;
  /** Gains of the playing soundscape. */
  layers: Record<string, number>;
  play(id: SoundscapeId, opts?: { volume?: number; fadeSec?: number; stopAfterSec?: number | null }): void;
  setVolume(v: number): void;
  setLayer(layerId: string, gain: number): void;
  /**
   * Counts from now for a sound that is playing. `remember: false` leaves the person's saved choice alone and is
   * forgotten with the last mounted control: for a screen that needs another value for a while.
   */
  setStopAfter(sec: number | null, opts?: { remember?: boolean }): void;
  stop(fadeSec?: number): void;
}

export interface SoundscapeBarProps {
  compact?: boolean;
  only?: SoundscapeId[];
  defaultId?: SoundscapeId;
}

// ---- guided steps, safety, cues, prefs ---------------------------------------------------------

export type CalmCueKind = 'in' | 'top-up' | 'out' | 'hold' | 'done' | 'tick';

export interface StepSegment {
  label: string;
  seconds: number;
  cue?: CalmCueKind;
}

export interface StepCardProps {
  title: string;
  body: string;
  /** One timer ring; shorthand for `timeline: [{ label: '', seconds }]`. */
  seconds?: number;
  /** For example squeeze 5 s, then let go 15 s. */
  timeline?: StepSegment[];
  /** For example "Seated version". */
  alt?: { label: string; body: string };
  /** Controlled by `StepDeck`; uncontrolled otherwise. */
  altOn?: boolean;
  onAltChange?(on: boolean): void;
  onNext(): void;
  onSkip?(): void;
  onBack?(): void;
  /** From `pet-otter-kit`; default `'sit'` / `'calm'`. */
  otterPose?: OtterPose;
  otterFace?: OtterFace;
  /** Whose otter shows the step; default the person holding the phone. */
  otterMemberId?: MemberId;
  /** Progress dots and "2 of 7". */
  step?: { index: number; total: number };
  /** Default true: the ring starts 800 ms after the card appears. */
  autoStart?: boolean;
  /** Default false: call `onNext` 800 ms after the ring ends. */
  autoAdvance?: boolean;
  /** Default `'Next'`. */
  nextLabel?: string;
  /** Default: the local breath cue prefs. */
  cues?: { sound: boolean; haptics: boolean };
  /** Slot under the body (chips, a text field). */
  children?: ReactNode;
}

export interface StepDef {
  id: string;
  title: string;
  body: string;
  seconds?: number;
  timeline?: StepSegment[];
  alt?: { label: string; body: string };
  otterPose?: OtterPose;
  /** Default true. */
  skippable?: boolean;
}

export interface DeckSummary extends SessionSummary {
  stepsDone: string[];
  stepsSkipped: string[];
}

export type SafetyKind = 'breath' | 'stretch' | 'general';

export interface StepDeckProps {
  steps: StepDef[];
  /** Shows a compact `SafetyNote` above the first card. */
  safety?: SafetyKind;
  autoAdvance?: boolean;
  keepAwake?: boolean;
  countAfterSec?: number;
  resumeKey?: string;
  /** Whose otter shows the steps; default the person holding the phone. */
  otterMemberId?: MemberId;
  /** Fills the `StepCard` children slot. */
  renderExtra?(step: StepDef, index: number): ReactNode;
  /** Exactly once: last step finished, or the deck was left. */
  onDone(summary: DeckSummary): void;
  /** Shows a "Finish here" control when present. */
  onExit?(): void;
}

export interface BreathPrefs {
  patternId: BreathPatternId;
  seconds: number;
  gentler: boolean;
  skipHolds: boolean;
  cues: BreathCues;
  cueVolume: number;
}

export interface SoundPrefs {
  lastId: SoundscapeId;
  volume: number;
  stopAfterSec: number | null;
  /** soundscape id → layer id → gain */
  layers: Record<string, Record<string, number>>;
  /** The one-time "plays while the app is open" line has been shown. */
  hintSeen: boolean;
}

export interface StepPrefs {
  altOn: boolean;
}
