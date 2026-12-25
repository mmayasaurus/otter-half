// Together Common — public entry. Features import only from '@/kits/us-common-kit'.
// Re-exports only; see README.md for the API with examples.
export type {
  MemberId, LocalDay, BlobId, UsContext,
  Who,
  PlaceInfo, TogetherProfile, ProfilePatch, UsNumber,
  KeyDateKind, KeyDate, KeyDateInput, Occurrence, Milestone,
  UsModuleId, UsRef, Handoff, HandoffAction, HandoffDraft,
  KeepsakeKind, Keepsake, KeepInput, KeepResult, KeepsakeQuery,
  Comment,
  CareCurrent, Thanks, ThanksView, ThanksInput, ThanksQuery,
  SkyKind, HelpTag, Sky, SkyInput,
  WavePreset, WaveResult, IncomingWave,
  UsMomentKind, MomentOpts, MomentDef,
  SkyPhase, ZoneClock, TimeForBoth,
} from './types';

// 3.0 context
export { useUs } from './_pending';

// 3.1 Who
export { whoLabel, whoName } from './whoRules';
export { whoColor, WhoChips, WhoDot } from './_pending';

// 3.2 Together profile
export { useTogetherProfile, useUsNumbers, ProfileSheet } from './_pending';

// 3.3 Key dates and milestones
export { useKeyDates, saveKeyDate, removeKeyDate, restoreKeyDate } from './_pending';
export { nextOccurrence, nextOccurrence as nextKeyDate, daysTogether, milestones, nextMilestone } from './dateRules';

// 3.4 Refs and handoffs
export { refKey } from './ids';
export { openRef, RefChip, canHandoff, handoff, useHandoff } from './_pending';

// 3.5 Keepsakes
export { keep, unkeep, isKept, useIsKept, setMySide, useKeepsakes } from './_pending';
export { onThisDay } from './keepRules';

// 3.6 Threads and reactions
export { ThreadButton, ThreadSheet, useThread, useThreadCount, postComment, ReactionRow, useReactions, react } from './_pending';
export { DEFAULT_REACTIONS } from './content/copy';

// 3.7 Thanks and care currents
export { giveThanks, takeBackStamp, openThanks, useThanks, ThanksStamp, CurrentChips } from './_pending';
export { canOpenThanks } from './thanksRules';
export { CARE_CURRENTS } from './content/careCurrents';

// 3.8 Sky
export { useSky, setSky, clearSky, SkyGlyph, SkyBadge } from './_pending';
export { skyOf } from './skyRules';
export { SKY_KINDS, HELP_TAGS } from './content/sky';

// 3.9 Waves
export { sendWave, useWavesLeftToday, useIncomingWaves, WaveButton, WaveLanding } from './_pending';
export { WAVE_CAP } from './waveRules';

// 3.10 Moments
export { moment, hasMoment } from './_pending';
export { US_MOMENTS } from './momentRules';

// 3.11 Two Skies
export { TwoSkies, timeForBoth } from './_pending';
export { zoneClock, skyPhase, isQuietAt } from './zones';

// 3.12 Art
export { Sticker, StickerGrid, SyncWave } from './_pending';
export { STICKERS } from './content/stickers';
