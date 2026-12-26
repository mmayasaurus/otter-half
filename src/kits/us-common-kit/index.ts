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
export { useUs } from './useUs';

// 3.1 Who
export { whoLabel, whoName } from './whoRules';
export { whoColor, WhoChips, WhoDot } from './ui/who';

// 3.2 Together profile
export { useTogetherProfile, useUsNumbers } from './profile';
export { ProfileSheet } from './ui/ProfileSheet';

// 3.3 Key dates and milestones
export { useKeyDates, saveKeyDate, removeKeyDate, restoreKeyDate } from './dates';
export { nextOccurrence, nextOccurrence as nextKeyDate, daysTogether, milestones, nextMilestone } from './dateRules';

// 3.4 Refs and handoffs
export { refKey } from './ids';
export { refLink } from './refLink';
export { openRef, RefChip } from './ui/refs';
export { canHandoff, handoff, useHandoff } from './handoff';

// 3.5 Keepsakes
export { keep, unkeep, isKept, useIsKept, setMySide, useKeepsakes } from './keepsakes';
export { onThisDay } from './keepRules';

// 3.6 Threads and reactions
export { ThreadButton, ThreadSheet } from './ui/Thread';
export { ReactionRow } from './ui/Reactions';
export { useThread, useThreadCount, postComment, removeComment } from './threads';
export { useReactions, react } from './reactions';
export { DEFAULT_REACTIONS } from './content/copy';

// 3.7 Thanks and care currents
export { giveThanks, takeBackThanks, takeBackStamp, openThanks, useThanks } from './thanks';
export { ThanksStamp, CurrentChips } from './ui/Thanks';
export { canOpenThanks } from './thanksRules';
export { CARE_CURRENTS } from './content/careCurrents';

// 3.8 Sky
export { useSky, setSky, clearSky } from './sky';
export { SkyGlyph } from './art/skyGlyphs';
export { SkyBadge } from './ui/Sky';
export { skyOf } from './skyRules';
export { SKY_KINDS, HELP_TAGS } from './content/sky';

// 3.9 Waves
export { sendWave, useWavesLeftToday, useIncomingWaves } from './waves';
export { WaveButton, WaveLanding } from './ui/Waves';
export { WAVE_CAP } from './waveRules';

// 3.10 Moments
export { moment, hasMoment } from './moments';
export { US_MOMENTS } from './momentRules';

// 3.11 Two Skies
export { timeForBoth } from './times';
export { TwoSkies } from './ui/TwoSkies';
export { zoneClock, skyPhase, isQuietAt } from './zones';

// 3.12 Art
export { Sticker } from './art/stickers';
export { StickerGrid } from './ui/StickerGrid';
export { SyncWave } from './art/SyncWave';
export { STICKERS } from './content/stickers';
