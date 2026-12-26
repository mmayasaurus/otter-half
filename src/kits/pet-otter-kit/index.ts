// Otter Kit — the only public entry of src/kits/pet-otter-kit. See README.md for the API with examples.
export type {
  MemberId, LocalDay, ServerTime, OtterStage, CoatId, WearSlot, WearableId, KeepstoneId, TraitId, Specialty,
  OtterLook, Traits, Pronouns, OtterProfile, OtterDraft, OtterDoc, NudgeDoc, OtterPose, OtterFace, SkyIcon,
  OtterProps, OtterAvatarProps, PairScene, OtterPairProps, FloatBackdropProps, OtterCreatorProps, OtterCall,
  OtterReactionProps, StageBadgeProps, TraitBarsProps, WearableDef, OtterWriteErrorCode, DuoTitle,
} from './types';
export { STAGES, stageFor, daysToNextStage, stageIndex } from './stages';
export { TRAITS, topTrait, applyNudge, duoTitle } from './traits';
export { PRONOUN_PRESETS, pronounFill, pronounFillMany, cleanName } from './pronouns';
export { describeOtter, describePair } from './describe';
export { bibPath, bibMatch } from './bib';
export { COATS } from './palette';
export { WEARABLES } from './wearables';
export { defaultDraft, validateDraft, toMemberLook } from './profile.logic';
export {
  useOtter, useMyOtter, usePartnerOtter, useDuoTitle, createOtter, saveOtter, saveLook, equip, nudgeTraits,
  setGrowth, OtterWriteError,
} from './profile';
export { Otter } from './Otter';
export { OtterAvatar } from './OtterAvatar';
export { OtterPair, holdPlace } from './OtterPair';
export { FloatBackdrop } from './FloatBackdrop';
export { OtterCreator, loadCreator } from './OtterCreator';
export { OtterReaction } from './OtterReaction';
export { StageBadge, TraitBars } from './badges';
export { OTTER_CALLS, playOtterCall } from './calls';
